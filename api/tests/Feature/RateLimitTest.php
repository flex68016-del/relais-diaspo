<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('login est limité à 5 tentatives par minute', function (): void {
    relaisUser(['email' => 'brute@test.local', 'password' => 'Password123!']);

    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'brute@test.local',
            'password' => 'mauvais-mot-de-passe',
        ])->assertStatus(401);
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'brute@test.local',
        'password' => 'mauvais-mot-de-passe',
    ])->assertStatus(429);
});

test('verify-otp est limité à 5 tentatives par minute', function (): void {
    $user = relaisUser();
    $token = relaisToken($user);

    for ($i = 0; $i < 5; $i++) {
        $response = $this->withToken($token)->postJson('/api/v1/auth/verify-otp', ['code' => '000000']);
        expect($response->status())->not->toBe(429);
    }

    $this->withToken($token)->postJson('/api/v1/auth/verify-otp', ['code' => '000000'])
        ->assertStatus(429);
});

test('les messages sont limités à 30 par minute', function (): void {
    ['mission' => $mission, 'client' => $client] = relaisMission();
    $token = relaisToken($client);

    for ($i = 0; $i < 30; $i++) {
        $response = $this->withToken($token)->postJson("/api/v1/missions/{$mission->id}/messages", [
            'body' => "Message de test {$i}",
        ]);
        expect($response->status())->not->toBe(429);
    }

    $this->withToken($token)->postJson("/api/v1/missions/{$mission->id}/messages", [
        'body' => 'Message de trop',
    ])->assertStatus(429);
});
