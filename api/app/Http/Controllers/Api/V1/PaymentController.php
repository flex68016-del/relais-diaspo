<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Mission;
use App\Models\Payment;
use App\Models\User;
use App\Modules\Payment\PaymentStateMachine;
use App\Support\PlatformNotifier;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class PaymentController extends Controller
{
    public function __construct(private readonly PaymentStateMachine $stateMachine) {}

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'mission_id' => ['required', 'integer'],
            'idempotency_key' => ['nullable', 'string', 'max:120'],
        ]);

        $idempotencyKey = $request->header('Idempotency-Key') ?? $validated['idempotency_key'] ?? null;
        if (! is_string($idempotencyKey) || $idempotencyKey === '') {
            return response()->json(['message' => 'La clé d\'idempotence est obligatoire (en-tête Idempotency-Key ou champ idempotency_key).'], 422);
        }

        // Idempotence : même clé => même paiement, jamais de doublon
        $existing = Payment::query()->where('idempotency_key', $idempotencyKey)->first();
        if ($existing !== null) {
            return response()->json(['data' => $this->formatPayment($existing)], 200);
        }

        $mission = Mission::query()->with('offer')->find($validated['mission_id']);
        if ($mission === null || $mission->client_id !== $user->id) {
            return response()->json(['message' => 'Mission introuvable ou accès refusé.'], 403);
        }
        if ($mission->status !== 'assigned' && $mission->status !== 'in_progress') {
            return response()->json(['message' => 'La mission doit être assignée pour initier le paiement séquestre.'], 422);
        }
        if ($mission->payment !== null) {
            return response()->json(['message' => 'Un paiement existe déjà pour cette mission.'], 409);
        }
        if ($mission->offer === null) {
            return response()->json(['message' => 'Aucune offre associée à cette mission.'], 422);
        }

        $amount = $mission->offer->price_xof;
        $otp = app()->environment('local', 'testing') ? '123456' : (string) random_int(100000, 999999);

        try {
            $payment = Payment::query()->create([
                'mission_id' => $mission->id,
                'amount_xof' => $amount,
                'status' => PaymentStateMachine::INITIE,
                'psp_reference' => 'PSP-'.strtoupper(bin2hex(random_bytes(8))),
                'idempotency_key' => $idempotencyKey,
                'confirmation_otp_hash' => Hash::make($otp),
            ]);

            $payment = $this->stateMachine->transition($payment, PaymentStateMachine::ATTENTE_FONDS, 'PAYMENT_INITIATED', [
                'initiated_by' => $user->id,
            ]);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        AuditLog::query()->create([
            'actor_id' => $user->id,
            'action' => 'PAYMENT_INITIATED',
            'subject_type' => 'Payment',
            'subject_id' => $payment->id,
            'metadata' => ['mission_id' => $mission->id, 'amount_xof' => $amount],
        ]);

        return response()->json([
            'data' => [
                ...$this->formatPayment($payment),
                'confirmation_otp' => app()->environment('local', 'testing') ? $otp : null,
            ],
            'message' => 'Paiement séquestre initié. En attente de la confirmation des fonds par le PSP.',
        ], 201);
    }

    public function confirm(Request $request, Payment $payment): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $mission = $payment->mission;
        if ($mission === null || $mission->intervenant_id !== $user->id) {
            return response()->json(['message' => 'Seul l\'intervenant assigné peut confirmer la réception.'], 403);
        }

        $validated = $request->validate([
            'otp' => ['required', 'string', 'size:6'],
        ]);

        try {
            $payment = $this->stateMachine->confirmByIntervenant($payment, $validated['otp']);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        AuditLog::query()->create([
            'actor_id' => $user->id,
            'action' => 'PAYMENT_CONFIRMED',
            'subject_type' => 'Payment',
            'subject_id' => $payment->id,
        ]);

        $mission = $payment->mission;
        if ($mission !== null) {
            PlatformNotifier::send(
                $mission->client,
                'payment_closed',
                'Paiement clôturé',
                $payment->receipt_number !== null
                    ? "Reçu {$payment->receipt_number} généré pour « {$mission->request?->title} »."
                    : 'Le paiement de la mission a été clôturé.',
                "/missions/{$mission->id}",
            );
        }

        return response()->json([
            'data' => $this->formatPayment($payment),
            'message' => 'Réception confirmée. Le paiement est clôturé et le reçu a été généré.',
        ]);
    }

    public function dispute(Request $request, Payment $payment): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $mission = $payment->mission;
        $isParticipant = $mission !== null
            && ($mission->client_id === $user->id || $mission->intervenant_id === $user->id);

        if (! $isParticipant) {
            return response()->json(['message' => 'Accès refusé à ce paiement.'], 403);
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        try {
            $dispute = $this->stateMachine->openDispute($payment, $user, $validated['reason']);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'data' => [
                'id' => $dispute->id,
                'payment_id' => $dispute->payment_id,
                'reason' => $dispute->reason,
                'status' => $dispute->status,
                'created_at' => $dispute->created_at?->toIso8601String(),
            ],
            'message' => 'Litige ouvert. Un responsable va examiner votre dossier.',
        ], 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPayment(Payment $payment): array
    {
        return [
            'id' => $payment->id,
            'mission_id' => $payment->mission_id,
            'amount_xof' => $payment->amount_xof,
            'status' => $payment->status,
            'psp_reference' => $payment->psp_reference,
            'receipt_number' => $payment->receipt_number,
            'closed_at' => $payment->closed_at?->toIso8601String(),
            'created_at' => $payment->created_at?->toIso8601String(),
        ];
    }
}
