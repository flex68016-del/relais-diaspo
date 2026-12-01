<?php

use App\Models\IntervenantProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('register retourne un token, le profil et l\'OTP de test', function (): void {
    $response = $this->postJson('/api/v1/auth/register', [
        'name' => 'Akouvi Test',
        'email' => 'akouvi@test.local',
        'phone' => '+228 90 11 22 33',
        'password' => 'Password123!',
        'role' => 'client',
        'consent_accepted' => true,
    ]);

    $response->assertCreated()
        ->assertJsonStructure(['token', 'user', 'otp_hint'])
        ->assertJsonPath('otp_hint', '123456')
        ->assertJsonPath('user.role', 'client');
});

test('register intervenant crée un profil en attente', function (): void {
    $this->postJson('/api/v1/auth/register', [
        'name' => 'Koffi Test',
        'email' => 'koffi@test.local',
        'phone' => '+228 90 11 22 34',
        'password' => 'Password123!',
        'role' => 'intervenant',
        'specialty' => 'Électricité',
        'consent_accepted' => true,
    ])->assertCreated()->assertJsonPath('user.intervenant_status', 'pending');

    expect(IntervenantProfile::query()->whereHas('user', fn ($q) => $q->where('email', 'koffi@test.local'))->value('status'))
        ->toBe('pending');
});

test('login retourne un token et refuse les mauvais identifiants', function (): void {
    $user = relaisUser(['email' => 'login@test.local', 'password' => 'Password123!']);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'login@test.local',
        'password' => 'Password123!',
    ])->assertOk()->assertJsonStructure(['token', 'user']);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'login@test.local',
        'password' => 'mauvais-mot-de-passe',
    ])->assertUnauthorized();
});

test('verify-otp, me, logout et deleteMe fonctionnent', function (): void {
    $user = relaisUser();
    $token = relaisToken($user);

    $this->withToken($token)->postJson('/api/v1/auth/verify-otp', ['code' => '123456'])
        ->assertOk()->assertJsonPath('user.otp_verified', true);

    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('user.id', $user->id);

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

    // Le jeton est révoqué
    relaisResetAuth();
    $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
});

test('deleteMe anonymise le compte', function (): void {
    $user = relaisUser(['name' => 'À Anonymiser', 'email' => 'anonyme@test.local']);
    $token = relaisToken($user);

    $this->withToken($token)->deleteJson('/api/v1/auth/me')->assertOk();

    $user->refresh();
    expect($user->email)->toStartWith('deleted-')
        ->and($user->phone)->toBeNull()
        ->and($user->name)->toBe('Compte supprimé');
});

test('les routes protégées refusent les anonymes et les mauvais rôles', function (): void {
    $this->getJson('/api/v1/requests')->assertUnauthorized();

    $client = relaisUser(['role' => 'client']);
    $this->withToken(relaisToken($client))->getJson('/api/v1/backoffice/alerts')->assertForbidden();

    $admin = relaisUser(['role' => 'admin']);
    $this->withToken(relaisToken($admin))->getJson('/api/v1/backoffice/alerts')->assertOk();
});
