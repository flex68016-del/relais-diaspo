<?php

use App\Models\IntervenantProfile;
use App\Models\Mission;
use App\Models\Offer;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

uses(TestCase::class)->in('Feature', 'Unit');

/**
 * Crée un utilisateur de test avec les champs minimaux requis.
 *
 * @param  array<string, mixed>  $attributes
 */
function relaisUser(array $attributes = []): User
{
    static $seq = 0;
    $seq++;

    return User::query()->create(array_merge([
        'pseudonym' => "User-{$seq}-".random_int(100, 999),
        'name' => 'Utilisateur Test',
        'email' => "user{$seq}@test.local",
        'phone' => "+228 99 {$seq} ".random_int(10, 99).random_int(10, 99),
        'password' => 'Password123!',
        'role' => 'client',
        'consent_accepted_at' => now(),
        'otp_verified_at' => now(),
    ], $attributes));
}

/**
 * Crée un intervenant avec son profil (approved par défaut).
 */
function relaisIntervenant(string $status = 'approved'): User
{
    $user = relaisUser([
        'role' => 'intervenant',
        'pseudonym' => 'Intervenant-'.random_int(100, 999),
    ]);

    IntervenantProfile::query()->create([
        'user_id' => $user->id,
        'specialty' => 'Polyvalent',
        'status' => $status,
    ]);

    return $user->fresh() ?? $user;
}

function relaisToken(User $user): string
{
    // Le guard Sanctum (RequestGuard) mémoïse l'utilisateur entre requêtes
    // d'un même test : on le réinitialise à chaque changement de jeton.
    auth()->forgetGuards();

    return $user->createToken('test')->plainTextToken;
}

function relaisResetAuth(): void
{
    auth()->forgetGuards();
}

/**
 * Monte une mission complète : client + intervenant validé + demande
 * assignée + offre acceptée + mission (code de remise : 482910).
 *
 * @return array{client: User, intervenant: User, request: ServiceRequest, offer: Offer, mission: Mission}
 */
function relaisMission(): array
{
    $client = relaisUser(['role' => 'client']);
    $intervenant = relaisIntervenant('approved');

    $request = ServiceRequest::query()->create([
        'client_id' => $client->id,
        'type' => 'service',
        'title' => 'Course au marché',
        'description' => 'Faire les courses et livrer à domicile.',
        'budget_max_xof' => 15000,
        'city' => 'Lomé',
        'address_private' => 'Rue des Manguiers, Bè',
        'payload' => ['items' => 'courses'],
        'status' => 'assigned',
    ]);

    $offer = Offer::query()->create([
        'request_id' => $request->id,
        'intervenant_id' => $intervenant->id,
        'price_xof' => 12000,
        'estimated_hours' => 3,
        'message' => 'Je m\'en occupe.',
        'status' => 'accepted',
    ]);

    $mission = Mission::query()->create([
        'request_id' => $request->id,
        'offer_id' => $offer->id,
        'client_id' => $client->id,
        'intervenant_id' => $intervenant->id,
        'status' => 'assigned',
        'delivery_code_hash' => Hash::make('482910'),
        'delivery_code_hint' => '482910',
    ]);

    return compact('client', 'intervenant', 'request', 'offer', 'mission');
}
