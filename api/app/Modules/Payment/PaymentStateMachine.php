<?php

namespace App\Modules\Payment;

use App\Models\Dispute;
use App\Models\Payment;
use App\Models\PaymentLedgerEntry;
use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Machine à états stricte du paiement séquestre à double confirmation.
 */
class PaymentStateMachine
{
    public const string INITIE = 'INITIE';

    public const string ATTENTE_FONDS = 'ATTENTE_FONDS';

    public const string SEQUESTRE = 'SEQUESTRE';

    public const string VERSEMENT_ENVOYE = 'VERSEMENT_ENVOYE';

    public const string ATTENTE_CONFIRMATION = 'ATTENTE_CONFIRMATION';

    public const string CLOTURE = 'CLOTURE';

    public const string LITIGE = 'LITIGE';

    public const string REMBOURSE = 'REMBOURSE';

    /** @var array<string, array<int, string>> */
    private const array TRANSITIONS = [
        self::INITIE => [self::ATTENTE_FONDS],
        self::ATTENTE_FONDS => [self::SEQUESTRE],
        self::SEQUESTRE => [self::VERSEMENT_ENVOYE, self::LITIGE],
        self::VERSEMENT_ENVOYE => [self::ATTENTE_CONFIRMATION],
        self::ATTENTE_CONFIRMATION => [self::CLOTURE, self::LITIGE],
        self::LITIGE => [self::CLOTURE, self::REMBOURSE],
        self::CLOTURE => [],
        self::REMBOURSE => [],
    ];

    public function canTransition(string $from, string $to): bool
    {
        return in_array($to, self::TRANSITIONS[$from] ?? [], true);
    }

    public function transition(Payment $payment, string $to, string $entryType, array $metadata = []): Payment
    {
        if (! $this->canTransition($payment->status, $to)) {
            throw new DomainException("Transition de paiement interdite : {$payment->status} -> {$to}");
        }

        return DB::transaction(function () use ($payment, $to, $entryType, $metadata): Payment {
            $locked = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (! $this->canTransition($locked->status, $to)) {
                throw new DomainException("Transition de paiement interdite : {$locked->status} -> {$to}");
            }

            $locked->status = $to;
            if ($to === self::VERSEMENT_ENVOYE) {
                $locked->payout_sent_at = now();
            }
            if ($to === self::CLOTURE) {
                $locked->closed_at = now();
                $locked->receipt_number = $locked->receipt_number ?? 'REC-'.str_pad((string) $locked->id, 6, '0', STR_PAD_LEFT);
            }
            $locked->save();

            PaymentLedgerEntry::query()->create([
                'payment_id' => $locked->id,
                'entry_type' => $entryType,
                'amount_xof' => $locked->amount_xof,
                'reference' => $locked->psp_reference,
                'metadata' => $metadata,
            ]);

            return $locked->fresh() ?? $locked;
        });
    }

    /**
     * Traite un webhook PSP de façon idempotente.
     */
    public function handlePspWebhook(Payment $payment, string $eventStatus): Payment
    {
        if ($eventStatus === 'succeeded') {
            if ($payment->status === self::SEQUESTRE) {
                return $payment; // Idempotent : déjà séquestré
            }
            if ($payment->status === self::INITIE) {
                $payment = $this->transition($payment, self::ATTENTE_FONDS, 'PSP_REQUESTED');
            }

            return $this->transition($payment, self::SEQUESTRE, 'FUNDS_ESCROWED');
        }

        return $payment;
    }

    public function verifyWebhookSignature(string $rawBody, string $signature, string $timestamp): bool
    {
        $secret = (string) config('services.psp.webhook_secret', 'relais_psp_hmac_secret_dev');
        if ($signature === '' || $timestamp === '') {
            return false;
        }
        if (abs(time() - (int) $timestamp) > 300) {
            return false;
        }
        $expected = hash_hmac('sha256', "{$timestamp}.{$rawBody}", $secret);

        return hash_equals($expected, $signature);
    }

    public function confirmByIntervenant(Payment $payment, string $otpCode): Payment
    {
        if ($payment->status !== self::ATTENTE_CONFIRMATION) {
            throw new DomainException("Le paiement doit être en attente de confirmation (état actuel : {$payment->status}).");
        }
        if ($payment->confirmation_otp_hash && ! Hash::check($otpCode, $payment->confirmation_otp_hash)) {
            throw new DomainException('Code OTP de confirmation invalide.');
        }

        return $this->transition($payment, self::CLOTURE, 'INTERVENANT_CONFIRMED');
    }

    public function openDispute(Payment $payment, User $actor, string $reason): Dispute
    {
        if (! in_array($payment->status, [self::SEQUESTRE, self::ATTENTE_CONFIRMATION], true)) {
            throw new DomainException("Impossible d'ouvrir un litige depuis l'état {$payment->status}.");
        }

        return DB::transaction(function () use ($payment, $actor, $reason): Dispute {
            $this->transition($payment, self::LITIGE, 'DISPUTE_OPENED', ['opened_by' => $actor->id]);

            return Dispute::query()->create([
                'payment_id' => $payment->id,
                'opened_by' => $actor->id,
                'reason' => $reason,
                'status' => 'open',
            ]);
        });
    }

    public function resolveDispute(Dispute $dispute, User $responsable, string $decision, string $note): Payment
    {
        $payment = $dispute->payment;
        $targetStatus = $decision === 'release' ? self::CLOTURE : self::REMBOURSE;
        $entryType = $decision === 'release' ? 'DISPUTE_RELEASED' : 'DISPUTE_REFUNDED';

        return DB::transaction(function () use ($dispute, $payment, $responsable, $decision, $note, $targetStatus, $entryType): Payment {
            $updated = $this->transition($payment, $targetStatus, $entryType, [
                'resolved_by' => $responsable->id,
                'note' => $note,
            ]);

            $dispute->update([
                'status' => $decision === 'release' ? 'resolved_release' : 'resolved_refund',
                'resolved_by' => $responsable->id,
                'resolution_note' => $note,
            ]);

            return $updated;
        });
    }
}
