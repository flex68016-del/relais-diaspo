<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Payment;
use App\Modules\Payment\PaymentStateMachine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Webhook PSP public : la signature HMAC-SHA256 et le timestamp sont
 * vérifiés avant tout traitement. Le traitement est idempotent.
 */
class PspWebhookController extends Controller
{
    public function __construct(private readonly PaymentStateMachine $stateMachine) {}

    public function store(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $signature = (string) $request->header('X-PSP-Signature', '');
        $timestamp = (string) $request->header('X-PSP-Timestamp', '');

        if (! $this->stateMachine->verifyWebhookSignature($rawBody, $signature, $timestamp)) {
            Log::warning('Webhook PSP rejeté : signature invalide ou expirée.');

            return response()->json(['message' => 'Signature invalide.'], 403);
        }

        /** @var array<string, mixed>|null $payload */
        $payload = $request->json()->all();
        $pspReference = $payload['psp_reference'] ?? null;
        $status = $payload['status'] ?? $payload['event'] ?? null;

        if (! is_string($pspReference) || ! is_string($status) || $pspReference === '' || $status === '') {
            return response()->json(['message' => 'Charge utile invalide.'], 422);
        }

        $payment = Payment::query()->where('psp_reference', $pspReference)->first();
        if ($payment === null) {
            return response()->json(['message' => 'Paiement inconnu.'], 404);
        }

        // Idempotent : un événement déjà appliqué ne produit aucun effet de bord
        $beforeStatus = $payment->status;
        $payment = $this->stateMachine->handlePspWebhook($payment, $this->normalizeStatus($status));

        AuditLog::query()->create([
            'actor_id' => null,
            'action' => 'PSP_WEBHOOK_RECEIVED',
            'subject_type' => 'Payment',
            'subject_id' => $payment->id,
            'metadata' => [
                'event' => $status,
                'status_before' => $beforeStatus,
                'status_after' => $payment->status,
            ],
        ]);

        return response()->json([
            'message' => 'Webhook traité.',
            'payment_status' => $payment->status,
        ]);
    }

    private function normalizeStatus(string $status): string
    {
        return match ($status) {
            'payment.succeeded', 'succeeded', 'success' => 'succeeded',
            'payment.failed', 'failed', 'failure' => 'failed',
            default => $status,
        };
    }
}
