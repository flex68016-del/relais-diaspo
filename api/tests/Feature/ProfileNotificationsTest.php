<?php

use App\Models\ServiceRequest;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('un utilisateur met à jour son profil public et ses préférences', function (): void {
    $user = relaisUser(['role' => 'client']);

    $this->withToken(relaisToken($user))
        ->patchJson('/api/v1/auth/profile', [
            'headline' => 'Dizainière à Lomé',
            'bio' => 'Je coordonne des courses à distance.',
            'city' => 'Lomé',
            'country' => 'Togo',
            'skills' => ['Courses', 'Logistique'],
        ])->assertOk()
        ->assertJsonPath('user.headline', 'Dizainière à Lomé')
        ->assertJsonPath('user.skills.0', 'Courses')
        ->assertJsonPath('user.privacy.email_public', false);

    $this->withToken(relaisToken($user))
        ->patchJson('/api/v1/auth/preferences', [
            'mission_updates' => false,
            'weekly_summary' => true,
        ])->assertOk()
        ->assertJsonPath('user.preferences.mission_updates', false)
        ->assertJsonPath('user.preferences.weekly_summary', true);
});

test('les notifications sont personnelles, marquables et listées', function (): void {
    ['client' => $client, 'intervenant' => $intervenant, 'request' => $request] = relaisMission();

    // L'acceptation d'offre notifie l'intervenant (mission montée à la main : on crée une alerte manuellement)
    $n = UserNotification::query()->create([
        'user_id' => $intervenant->id,
        'type' => 'offer_accepted',
        'title' => 'Votre offre a été retenue',
        'link' => "/missions/{$request->id}",
    ]);

    $list = $this->withToken(relaisToken($intervenant))->getJson('/api/v1/notifications');
    $list->assertOk();
    expect(collect($list->json('data'))->pluck('id'))->toContain($n->id);

    // Un autre utilisateur ne voit pas la notification
    $other = $this->withToken(relaisToken($client))->getJson('/api/v1/notifications');
    expect(collect($other->json('data'))->pluck('id'))->not->toContain($n->id);

    // Marquer comme lu + tout marquer comme lu
    $this->withToken(relaisToken($intervenant))
        ->postJson("/api/v1/notifications/{$n->id}/read")
        ->assertOk()
        ->assertJsonPath('data.read', true);

    $this->withToken(relaisToken($intervenant))
        ->postJson('/api/v1/notifications/read-all')
        ->assertOk();

    // Notification d'un tiers : 403
    $foreign = UserNotification::query()->create([
        'user_id' => $client->id,
        'type' => 'test',
        'title' => 'Privée',
    ]);
    $this->withToken(relaisToken($intervenant))
        ->postJson("/api/v1/notifications/{$foreign->id}/read")
        ->assertForbidden();
});

test('une offre avec pièce jointe est visible par le client et refuse les autres', function (): void {
    Storage::fake('local');

    $client = relaisUser(['role' => 'client']);
    $intervenant = relaisIntervenant('approved');
    $other = relaisIntervenant('approved');

    $this->withToken(relaisToken($client))->postJson('/api/v1/requests', [
        'type' => 'construction',
        'title' => 'Rénovation cuisine',
        'description' => 'Refaire la plomberie.',
        'budget_max_xof' => 500000,
        'city' => 'Cotonou',
        'payload' => ['travaux' => 'plomberie'],
    ])->assertCreated();
    $requestId = ServiceRequest::query()->latest('id')->value('id');

    $upload = $this->withToken(relaisToken($intervenant))
        ->post("/api/v1/requests/{$requestId}/offers", [
            'price_xof' => 450000,
            'estimated_hours' => 48,
            'message' => 'Devis joint.',
            'attachment' => UploadedFile::fake()->create('devis.pdf', 120, 'application/pdf'),
        ]);
    $upload->assertCreated()->assertJsonPath('data.has_attachment', true);
    $offerId = $upload->json('data.id');

    // Le client (donneur d'ordre) peut télécharger le devis
    $this->withToken(relaisToken($client))
        ->get("/api/v1/offers/{$offerId}/attachment")
        ->assertOk();

    // Un autre intervenant ne peut pas y accéder
    $this->withToken(relaisToken($other))
        ->get("/api/v1/offers/{$offerId}/attachment")
        ->assertForbidden();
});

test('GET /missions liste uniquement les missions de l\'utilisateur', function (): void {
    ['client' => $client, 'intervenant' => $intervenant] = relaisMission();
    $stranger = relaisUser(['role' => 'client']);

    $mine = $this->withToken(relaisToken($client))->getJson('/api/v1/missions');
    $mine->assertOk();
    expect(collect($mine->json('data'))->pluck('id'))->toHaveCount(1);

    $theirs = $this->withToken(relaisToken($intervenant))->getJson('/api/v1/missions');
    expect(collect($theirs->json('data'))->pluck('id'))->toHaveCount(1);

    $none = $this->withToken(relaisToken($stranger))->getJson('/api/v1/missions');
    expect($none->json('data'))->toHaveCount(0);
});

test('les statistiques back-office sont réservées aux rôles staff', function (): void {
    $client = relaisUser(['role' => 'client']);
    $admin = relaisUser(['role' => 'admin']);

    $this->withToken(relaisToken($client))
        ->getJson('/api/v1/backoffice/stats')
        ->assertForbidden();

    $this->withToken(relaisToken($admin))
        ->getJson('/api/v1/backoffice/stats')
        ->assertOk()
        ->assertJsonStructure(['data' => ['members_active', 'requests_published', 'missions_open', 'alerts_open']]);
});
