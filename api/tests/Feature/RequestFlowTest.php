<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('un client publie une demande, un intervenant non validé est refusé, puis offre et acceptation créent la mission', function (): void {
    $client = relaisUser(['role' => 'client']);

    $pending = relaisIntervenant('pending');
    $approved = relaisIntervenant('approved');

    // 1. Publication de la demande
    $create = $this->withToken(relaisToken($client))->postJson('/api/v1/requests', [
        'type' => 'course',
        'title' => 'Courses au marché',
        'description' => 'Faire les courses de la semaine.',
        'budget_max_xof' => 15000,
        'city' => 'Lomé',
        'address_private' => 'Rue secrète 12',
        'payload' => ['items' => 'riz'],
    ]);
    $create->assertCreated()->assertJsonPath('data.status', 'published');
    $requestId = $create->json('data.id');

    // 2. Intervenant en attente => 403
    $this->withToken(relaisToken($pending))
        ->postJson("/api/v1/requests/{$requestId}/offers", [
            'price_xof' => 10000,
            'estimated_hours' => 2,
            'message' => 'Je peux m\'en occuper.',
        ])->assertForbidden();

    // 3. Intervenant validé => offre créée
    $offerResponse = $this->withToken(relaisToken($approved))
        ->postJson("/api/v1/requests/{$requestId}/offers", [
            'price_xof' => 12000,
            'estimated_hours' => 3,
            'message' => 'Disponible dès demain.',
        ]);
    $offerResponse->assertCreated()->assertJsonPath('data.status', 'pending');
    $offerId = $offerResponse->json('data.id');

    // 4. Acceptation => mission + code de remise
    $accept = $this->withToken(relaisToken($client))
        ->postJson("/api/v1/offers/{$offerId}/accept");
    $accept->assertOk()
        ->assertJsonStructure(['mission_id', 'delivery_code']);

    expect($accept->json('delivery_code'))->toBe('482910');
});

test('un client ne voit que ses propres demandes et l\'adresse privée est masquée', function (): void {
    $owner = relaisUser(['role' => 'client', 'email' => 'owner@test.local']);
    $other = relaisUser(['role' => 'client', 'email' => 'other@test.local']);
    $intervenant = relaisIntervenant('approved');

    // Demande du owner avec adresse privée
    $this->withToken(relaisToken($owner))->postJson('/api/v1/requests', [
        'type' => 'service',
        'title' => 'Demande privée',
        'description' => 'Description de test.',
        'budget_max_xof' => 10000,
        'city' => 'Lomé',
        'address_private' => 'ADRESSE-SECRETE-123',
        'payload' => ['note' => 'test'],
    ])->assertCreated();

    // Le client "other" ne voit pas la demande du owner
    $list = $this->withToken(relaisToken($other))->getJson('/api/v1/requests');
    $list->assertOk();
    expect(collect($list->json('data'))->pluck('title'))->not->toContain('Demande privée');

    // L'intervenant voit la demande publiée mais PAS l'adresse privée
    $interList = $this->withToken(relaisToken($intervenant))->getJson('/api/v1/requests');
    $item = collect($interList->json('data'))->firstWhere('title', 'Demande privée');
    expect($item)->not->toBeNull()
        ->and($item['address_private'])->toBeNull();

    // ... et jamais l'email/téléphone du client
    expect(json_encode($interList->json()))->not->toContain('owner@test.local');
});
