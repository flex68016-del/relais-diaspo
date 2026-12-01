<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('aucune réponse API n\'expose l\'email ni le téléphone d\'un autre utilisateur', function (): void {
    $ctx = relaisMission();
    $other = relaisUser(['role' => 'client', 'email' => 'fuite@test.local', 'phone' => '+228 77 66 55 44']);

    $responses = [
        $this->withToken(relaisToken($ctx['intervenant']))->getJson('/api/v1/requests'),
        $this->withToken(relaisToken($ctx['intervenant']))->getJson("/api/v1/requests/{$ctx['request']->id}"),
        $this->withToken(relaisToken($ctx['intervenant']))->getJson("/api/v1/missions/{$ctx['mission']->id}"),
        $this->withToken(relaisToken($ctx['intervenant']))->getJson("/api/v1/missions/{$ctx['mission']->id}/messages"),
        $this->withToken(relaisToken($ctx['intervenant']))->postJson("/api/v1/missions/{$ctx['mission']->id}/call-token"),
        $this->withToken(relaisToken($ctx['intervenant']))->getJson('/api/v1/auth/me'),
    ];

    // Coordonnées du client et de l'intervenant : jamais dans les réponses
    $secrets = [
        $ctx['client']->email,
        $ctx['client']->phone,
        $ctx['intervenant']->email,
        $ctx['intervenant']->phone,
        $other->email,
        $other->phone,
    ];

    foreach ($responses as $response) {
        $content = (string) $response->getContent();
        foreach ($secrets as $secret) {
            if ($secret !== null && $secret !== '') {
                expect($content)->not->toContain($secret);
            }
        }
    }
});
