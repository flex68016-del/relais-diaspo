<?php

namespace App\Console\Commands;

use App\Models\Payment;
use App\Modules\Payment\PspSimulator;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

/**
 * Simule les notifications du PSP (FedaPay/Flutterwave simulés) en émettant
 * des webhooks HMAC-SHA256 signés vers POST /api/v1/webhooks/psp.
 *
 * Usage :
 *   php artisan relais:psp-simulate {payment_id} --mode=success
 *
 * Modes :
 *   success : fonds séquestrés (ATTENTE_FONDS -> SEQUESTRE)
 *   failure : échec de paiement (aucune transition, journalisé)
 *   delay   : notification "pending" (fonds pas encore arrivés)
 *   replay  : renvoie le même événement deux fois pour prouver l'idempotence
 */
class SimulatePspWebhook extends Command
{
    protected $signature = 'relais:psp-simulate
                            {payment_id : ID du paiement à simuler}
                            {--mode=success : success|failure|delay|replay}
                            {--status= : Force le statut PSP envoyé (succeeded|failed|pending)}';

    protected $description = 'Simule une notification PSP signée (HMAC) pour un paiement séquestre.';

    public function handle(PspSimulator $simulator): int
    {
        $payment = Payment::query()->find((int) $this->argument('payment_id'));
        if ($payment === null) {
            $this->error('Paiement introuvable.');

            return self::FAILURE;
        }

        $mode = (string) $this->option('mode');
        $status = $this->mapStatus($mode);

        if ($mode === 'replay') {
            $webhook = $simulator->buildWebhook($payment, $status, 'evt-replay-demo');
            $this->sendRaw($webhook, 'replay #1');
            $this->sendRaw($webhook, 'replay #2 (doit être idempotent)');

            return self::SUCCESS;
        }

        $result = $simulator->dispatch($payment, $status);
        $this->line("Réponse PSP -> HTTP {$result['status_code']} : ".json_encode($result['body'], JSON_UNESCAPED_UNICODE));

        return $result['status_code'] === 200 ? self::SUCCESS : self::FAILURE;
    }

    private function mapStatus(string $mode): string
    {
        $forced = $this->option('status');
        if (is_string($forced) && $forced !== '') {
            return $forced;
        }

        return match ($mode) {
            'success' => 'succeeded',
            'failure' => 'failed',
            'delay' => 'pending',
            'replay' => 'succeeded',
            default => 'succeeded',
        };
    }

    /**
     * @param  array{payload: array<string, mixed>, signature: string, timestamp: int}  $webhook
     */
    private function sendRaw(array $webhook, string $label): void
    {
        $url = rtrim((string) config('app.url'), '/').'/api/v1/webhooks/psp';
        $response = Http::withHeaders([
            'X-PSP-Signature' => $webhook['signature'],
            'X-PSP-Timestamp' => (string) $webhook['timestamp'],
            'Content-Type' => 'application/json',
        ])->timeout(10)->post($url, $webhook['payload']);

        $this->line("{$label} -> HTTP {$response->status()} : ".$response->body());
    }
}
