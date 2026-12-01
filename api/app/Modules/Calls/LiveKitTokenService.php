<?php

namespace App\Modules\Calls;

/**
 * Génère un jeton JWT LiveKit éphémère (HS256) avec identité pseudonymisée.
 * Aucun numéro de téléphone ni e-mail n'est inclus dans les claims.
 */
class LiveKitTokenService
{
    public function generateToken(string $roomName, string $pseudonym, int $ttlSeconds = 600): string
    {
        $apiKey = (string) (config('services.livekit.api_key') ?: 'devkey');
        $apiSecret = (string) (config('services.livekit.api_secret') ?: 'secret_relais_diaspora_livekit_dev_key_32chars');

        $now = time();
        $header = $this->base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'], JSON_THROW_ON_ERROR));

        $payload = $this->base64UrlEncode(json_encode([
            'iss' => $apiKey,
            'sub' => $pseudonym,
            'name' => $pseudonym,
            'nbf' => $now,
            'exp' => $now + $ttlSeconds,
            'video' => [
                'roomJoin' => true,
                'room' => $roomName,
                'canPublish' => true,
                'canSubscribe' => true,
                'canPublishData' => false,
            ],
        ], JSON_THROW_ON_ERROR));

        $signature = hash_hmac('sha256', "{$header}.{$payload}", $apiSecret, true);

        return "{$header}.{$payload}.".$this->base64UrlEncode($signature);
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
