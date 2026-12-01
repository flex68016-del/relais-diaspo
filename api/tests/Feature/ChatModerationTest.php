<?php

use App\Models\ModerationAlert;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('un message avec numéro de téléphone est bloqué et crée une alerte', function (): void {
    $ctx = relaisMission();

    $response = $this->withToken(relaisToken($ctx['client']))
        ->postJson("/api/v1/missions/{$ctx['mission']->id}/messages", [
            'body' => 'Mon numéro c\'est 90 12 34 56, appelle-moi.',
        ]);

    $response->assertCreated()
        ->assertJsonPath('data.is_blocked', true);

    expect(ModerationAlert::query()->where('user_id', $ctx['client']->id)->count())->toBe(1);
});

test('un message légitime passe sans blocage ni alerte', function (): void {
    $ctx = relaisMission();

    $this->withToken(relaisToken($ctx['client']))
        ->postJson("/api/v1/missions/{$ctx['mission']->id}/messages", [
            'body' => 'Bonjour, je confirme la mission de demain à 10h. Le devis est de 12000 FCFA.',
        ])->assertCreated()->assertJsonPath('data.is_blocked', false);

    expect(ModerationAlert::query()->count())->toBe(0);
});

test('trois récidives en 7 jours restreignent la messagerie', function (): void {
    $ctx = relaisMission();
    $token = relaisToken($ctx['client']);
    $uri = "/api/v1/missions/{$ctx['mission']->id}/messages";

    foreach (range(1, 3) as $i) {
        $this->withToken($token)->postJson($uri, [
            'body' => "Contacter le {$i} : 91 22 33 44 {$i}5",
        ])->assertCreated();
    }

    expect($ctx['client']->fresh()->isRestricted())->toBeTrue();

    // Le message suivant est refusé
    $this->withToken($token)->postJson($uri, [
        'body' => 'Message après restriction.',
    ])->assertForbidden();
});
