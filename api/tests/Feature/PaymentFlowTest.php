<?php

use App\Models\Payment;
use App\Modules\Payment\PaymentStateMachine;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/**
 * Construit une requête webhook PSP signée HMAC (mêmes en-têtes que PspSimulator).
 *
 * @param  array<string, mixed>  $payload
 * @return array{raw: string, server: array<string, string>}
 */
function relaisSignedWebhook(array $payload, string $secret = 'test-secret', ?int $timestamp = null): array
{
    config(['services.psp.webhook_secret' => $secret]);
    $ts = (string) ($timestamp ?? time());
    $raw = json_encode($payload);
    $sig = hash_hmac('sha256', "{$ts}.{$raw}", $secret);

    return [
        'raw' => $raw,
        'server' => [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PSP_SIGNATURE' => $sig,
            'HTTP_X_PSP_TIMESTAMP' => $ts,
        ],
    ];
}

test('l\'initiation de paiement est idempotente par clé', function (): void {
    $ctx = relaisMission();
    $token = relaisToken($ctx['client']);
    $uri = '/api/v1/payments';
    $body = ['mission_id' => $ctx['mission']->id];

    $first = $this->withToken($token)
        ->withHeader('Idempotency-Key', 'mission-'.$ctx['mission']->id.'-seq1')
        ->postJson($uri, $body);

    $first->assertCreated()->assertJsonPath('data.status', PaymentStateMachine::ATTENTE_FONDS);

    $second = $this->withToken($token)
        ->withHeader('Idempotency-Key', 'mission-'.$ctx['mission']->id.'-seq1')
        ->postJson($uri, $body);

    $second->assertOk();

    expect($second->json('data.id'))->toBe($first->json('data.id'))
        ->and(Payment::query()->count())->toBe(1);
});

test('le webhook PSP exige une signature HMAC valide', function (): void {
    $ctx = relaisMission();
    $payment = Payment::query()->create([
        'mission_id' => $ctx['mission']->id,
        'amount_xof' => 12000,
        'status' => PaymentStateMachine::ATTENTE_FONDS,
        'psp_reference' => 'PSP-WEBHOOK-TEST',
        'idempotency_key' => 'key-webhook-1',
    ]);

    config(['services.psp.webhook_secret' => 'test-secret']);
    $payload = ['psp_reference' => 'PSP-WEBHOOK-TEST', 'status' => 'succeeded'];
    $raw = json_encode($payload);

    // Mauvaise signature => 403
    $this->call('POST', '/api/v1/webhooks/psp', [], [], [], [
        'CONTENT_TYPE' => 'application/json',
        'HTTP_X_PSP_SIGNATURE' => 'signature-fausse',
        'HTTP_X_PSP_TIMESTAMP' => (string) time(),
    ], $raw)->assertForbidden();

    expect($payment->fresh()->status)->toBe(PaymentStateMachine::ATTENTE_FONDS);

    // Bonne signature => SEQUESTRE
    $webhook = relaisSignedWebhook($payload);
    $this->call('POST', '/api/v1/webhooks/psp', [], [], [], $webhook['server'], $webhook['raw'])
        ->assertOk();
    expect($payment->fresh()->status)->toBe(PaymentStateMachine::SEQUESTRE);

    // Replay => toujours 200, toujours SEQUESTRE, pas de doublon d'effet
    $this->call('POST', '/api/v1/webhooks/psp', [], [], [], $webhook['server'], $webhook['raw'])
        ->assertOk();
    expect($payment->fresh()->status)->toBe(PaymentStateMachine::SEQUESTRE);
});

test('cycle complet jusqu\'à CLOTURE et double confirmation refusée', function (): void {
    $ctx = relaisMission();

    // 1. Le client initie le paiement
    $paymentResponse = $this->withToken(relaisToken($ctx['client']))
        ->withHeader('Idempotency-Key', 'cycle-complet-1')
        ->postJson('/api/v1/payments', ['mission_id' => $ctx['mission']->id]);
    $paymentResponse->assertCreated();
    $paymentId = $paymentResponse->json('data.id');
    $pspRef = $paymentResponse->json('data.psp_reference');
    $otp = $paymentResponse->json('data.confirmation_otp');

    // 2. Le PSP confirme les fonds (webhook signé)
    $webhook = relaisSignedWebhook(['psp_reference' => $pspRef, 'status' => 'succeeded']);
    $this->call('POST', '/api/v1/webhooks/psp', [], [], [], $webhook['server'], $webhook['raw'])
        ->assertOk();

    // 3. Le client valide la remise avec le code 482910
    $this->withToken(relaisToken($ctx['client']))
        ->postJson("/api/v1/missions/{$ctx['mission']->id}/deliver", ['delivery_code' => '482910'])
        ->assertOk()->assertJsonPath('payment_status', PaymentStateMachine::ATTENTE_CONFIRMATION);

    // 4. L'intervenant confirme avec l'OTP => CLOTURE
    $this->withToken(relaisToken($ctx['intervenant']))
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => $otp])
        ->assertOk()->assertJsonPath('data.status', PaymentStateMachine::CLOTURE);

    // 5. Double confirmation => refus
    $this->withToken(relaisToken($ctx['intervenant']))
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => $otp])
        ->assertStatus(422);
});

test('seuls les participants peuvent initier ou contester un paiement', function (): void {
    $ctx = relaisMission();
    $stranger = relaisUser(['role' => 'client']);

    $this->withToken(relaisToken($stranger))
        ->withHeader('Idempotency-Key', 'hack-1')
        ->postJson('/api/v1/payments', ['mission_id' => $ctx['mission']->id])
        ->assertForbidden();

    // Litige par le client après mise en séquestre
    $payment = Payment::query()->create([
        'mission_id' => $ctx['mission']->id,
        'amount_xof' => 12000,
        'status' => PaymentStateMachine::SEQUESTRE,
        'psp_reference' => 'PSP-DISPUTE-1',
        'idempotency_key' => 'key-dispute-1',
    ]);

    $this->withToken(relaisToken($ctx['client']))
        ->postJson("/api/v1/payments/{$payment->id}/dispute", ['reason' => 'La prestation n\'a pas été réalisée correctement.'])
        ->assertCreated()->assertJsonPath('data.status', 'open');

    expect($payment->fresh()->status)->toBe(PaymentStateMachine::LITIGE);
});
