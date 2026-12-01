<?php

use App\Models\Mission;
use App\Models\Payment;
use App\Models\PaymentLedgerEntry;
use App\Modules\Payment\PaymentStateMachine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

function relaisPayment(?Mission $mission = null, array $attributes = []): Payment
{
    if ($mission === null) {
        $mission = relaisMission()['mission'];
    }

    return Payment::query()->create(array_merge([
        'mission_id' => $mission->id,
        'amount_xof' => 12000,
        'status' => PaymentStateMachine::INITIE,
        'psp_reference' => 'PSP-'.strtoupper(bin2hex(random_bytes(8))),
        'idempotency_key' => 'key-'.bin2hex(random_bytes(6)),
    ], $attributes));
}

test('les transitions valides de la machine à états fonctionnent', function (): void {
    $sm = app(PaymentStateMachine::class);
    $payment = relaisPayment();

    $payment = $sm->transition($payment, PaymentStateMachine::ATTENTE_FONDS, 'PAYMENT_INITIATED');
    expect($payment->status)->toBe(PaymentStateMachine::ATTENTE_FONDS);

    $payment = $sm->transition($payment, PaymentStateMachine::SEQUESTRE, 'FUNDS_ESCROWED');
    expect($payment->status)->toBe(PaymentStateMachine::SEQUESTRE);

    $payment = $sm->transition($payment, PaymentStateMachine::VERSEMENT_ENVOYE, 'DELIVERY_VALIDATED');
    expect($payment->status)->toBe(PaymentStateMachine::VERSEMENT_ENVOYE)
        ->and($payment->payout_sent_at)->not->toBeNull();

    $payment = $sm->transition($payment, PaymentStateMachine::ATTENTE_CONFIRMATION, 'AWAITING_INTERVENANT_CONFIRMATION');
    $payment = $sm->transition($payment, PaymentStateMachine::CLOTURE, 'INTERVENANT_CONFIRMED');

    expect($payment->status)->toBe(PaymentStateMachine::CLOTURE)
        ->and($payment->closed_at)->not->toBeNull()
        ->and($payment->receipt_number)->not->toBeNull();
});

test('les transitions interdites lèvent une DomainException', function (string $from, string $to): void {
    $sm = app(PaymentStateMachine::class);
    $payment = relaisPayment(null, ['status' => $from]);

    $sm->transition($payment, $to, 'TEST');
})->with([
    [PaymentStateMachine::INITIE, PaymentStateMachine::CLOTURE],
    [PaymentStateMachine::ATTENTE_FONDS, PaymentStateMachine::CLOTURE],
    [PaymentStateMachine::SEQUESTRE, PaymentStateMachine::CLOTURE],
    [PaymentStateMachine::CLOTURE, PaymentStateMachine::LITIGE],
    [PaymentStateMachine::REMBOURSE, PaymentStateMachine::SEQUESTRE],
])->throws(DomainException::class);

test('le webhook PSP est idempotent : un replay ne produit qu\'un seul effet', function (): void {
    config(['services.psp.webhook_secret' => 'test-secret']);
    $sm = app(PaymentStateMachine::class);
    $payment = relaisPayment(null, ['status' => PaymentStateMachine::ATTENTE_FONDS]);

    $payment = $sm->handlePspWebhook($payment, 'succeeded');
    expect($payment->status)->toBe(PaymentStateMachine::SEQUESTRE);

    // Replay du même événement
    $payment = $sm->handlePspWebhook($payment->fresh() ?? $payment, 'succeeded');
    expect($payment->status)->toBe(PaymentStateMachine::SEQUESTRE);

    // Une seule entrée FUNDS_ESCROWED au journal
    $entries = PaymentLedgerEntry::query()
        ->where('payment_id', $payment->id)
        ->where('entry_type', 'FUNDS_ESCROWED')
        ->count();
    expect($entries)->toBe(1);
});

test('la signature HMAC du webhook est vérifiée (ok, ko, timestamp expiré)', function (): void {
    config(['services.psp.webhook_secret' => 'test-secret']);
    $sm = app(PaymentStateMachine::class);
    $rawBody = '{"psp_reference":"PSP-ABC","status":"succeeded"}';

    $goodTs = (string) time();
    $goodSig = hash_hmac('sha256', "{$goodTs}.{$rawBody}", 'test-secret');

    expect($sm->verifyWebhookSignature($rawBody, $goodSig, $goodTs))->toBeTrue()
        ->and($sm->verifyWebhookSignature($rawBody, 'mauvaise-signature', $goodTs))->toBeFalse()
        ->and($sm->verifyWebhookSignature($rawBody, $goodSig, ''))->toBeFalse();

    // Timestamp expiré (> 5 min)
    $oldTs = (string) (time() - 600);
    $oldSig = hash_hmac('sha256', "{$oldTs}.{$rawBody}", 'test-secret');
    expect($sm->verifyWebhookSignature($rawBody, $oldSig, $oldTs))->toBeFalse();
});

test('un litige peut être résolu en release (CLOTURE) ou refund (REMBOURSE)', function (string $decision, string $expected): void {
    $sm = app(PaymentStateMachine::class);
    $ctx = relaisMission();
    $payment = relaisPayment($ctx['mission'], ['status' => PaymentStateMachine::SEQUESTRE]);

    $dispute = $sm->openDispute($payment, $ctx['client'], 'Prestation non conforme.');
    expect($dispute->status)->toBe('open')
        ->and($payment->fresh()->status)->toBe(PaymentStateMachine::LITIGE);

    $resolved = $sm->resolveDispute($dispute, $ctx['intervenant'], $decision, 'Décision du responsable.');

    expect($resolved->status)->toBe($expected)
        ->and($dispute->fresh()->status)->toBe($decision === 'release' ? 'resolved_release' : 'resolved_refund');
})->with([
    ['release', PaymentStateMachine::CLOTURE],
    ['refund', PaymentStateMachine::REMBOURSE],
]);

test('ouvrir un litige depuis un état invalide est refusé', function (): void {
    $sm = app(PaymentStateMachine::class);
    $ctx = relaisMission();
    $payment = relaisPayment($ctx['mission'], ['status' => PaymentStateMachine::INITIE]);

    $sm->openDispute($payment, $ctx['client'], 'Tentative de litige trop tôt.');
})->throws(DomainException::class);

test('confirmByIntervenant exige le bon OTP et clôture le paiement', function (): void {
    $sm = app(PaymentStateMachine::class);
    $ctx = relaisMission();
    $payment = relaisPayment($ctx['mission'], [
        'status' => PaymentStateMachine::ATTENTE_CONFIRMATION,
        'confirmation_otp_hash' => Hash::make('123456'),
    ]);

    expect(fn () => $sm->confirmByIntervenant($payment, '000000'))->toThrow(DomainException::class);

    $closed = $sm->confirmByIntervenant($payment->fresh() ?? $payment, '123456');
    expect($closed->status)->toBe(PaymentStateMachine::CLOTURE);
});
