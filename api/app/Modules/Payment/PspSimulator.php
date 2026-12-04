<?php

namespace App\Modules\Payment;

use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Simulateur PSP de développement : émet des webhooks signés HMAC-SHA256
 * vers POST /api/v1/webhooks/psp, avec la même vérification qu'un vrai PSP.
 */
class PspSimulator
{
    /**
     * Construit la charge utile et la signature d'un événement PSP.
     *
     * @return array{payload: array<string, mixed>, signature: string, timestamp: int}
     */
    public function buildWebhook(Payment $payment, string $status, ?string $eventId = null): array
    {
        $timestamp = time();
        $payload = [
            'event_id' => $eventId ?? 'evt-'.bin2hex(random_bytes(8)),
            'psp_reference' => $payment->psp_reference,
            'status' => $status,
            'amount_xof' => $payment->amount_xof,
            'timestamp' => $timestamp,
        ];

        $rawBody = json_encode($payload, JSON_THROW_ON_ERROR);
        $secret = (string) config('services.psp.webhook_secret');

        if ($secret === '') {
            throw new RuntimeException('PSP_WEBHOOK_SECRET non configuré.');
        }

        $signature = hash_hmac('sha256', "{$timestamp}.{$rawBody}", $secret);

        return [
            'payload' => $payload,
            'signature' => $signature,
            'timestamp' => $timestamp,
        ];
    }

    /**
     * Envoie le webhook signé au endpoint de l'API.
     *
     * @return array<string, mixed>
     */
    public function dispatch(Payment $payment, string $status): array
    {
        $webhook = $this->buildWebhook($payment, $status);
        $baseUrl = config('services.psp.webhook_url') ?: config('app.url');
        $url = rtrim((string) $baseUrl, '/').'/api/v1/webhooks/psp';

        $response = Http::withHeaders([
            'X-PSP-Signature' => $webhook['signature'],
            'X-PSP-Timestamp' => (string) $webhook['timestamp'],
            'Content-Type' => 'application/json',
        ])->timeout(10)->post($url, $webhook['payload']);

        return [
            'status_code' => $response->status(),
            'body' => $response->json() ?? $response->body(),
        ];
    }
}
