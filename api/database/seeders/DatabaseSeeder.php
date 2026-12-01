<?php

namespace Database\Seeders;

use App\Models\IntervenantProfile;
use App\Models\Mission;
use App\Models\Offer;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Comptes de démonstration (mot de passe : Password123!, OTP simulé : 123456).
     */
    public function run(): void
    {
        $password = 'Password123!';
        $otpHash = Hash::make('123456');

        $client = User::query()->create([
            'pseudonym' => 'Akouvi-MTL',
            'name' => 'Akouvi Mensah',
            'email' => 'akouvi@diaspora.test',
            'phone' => '+228 90 00 00 01',
            'password' => $password,
            'role' => 'client',
            'otp_code_hash' => $otpHash,
            'otp_verified_at' => now(),
            'consent_accepted_at' => now(),
        ]);

        $intervenantApproved = User::query()->create([
            'pseudonym' => 'Koffi-Lome',
            'name' => 'Koffi Adzo',
            'email' => 'koffi@intervenant.test',
            'phone' => '+228 90 00 00 02',
            'password' => $password,
            'role' => 'intervenant',
            'otp_code_hash' => $otpHash,
            'otp_verified_at' => now(),
            'consent_accepted_at' => now(),
        ]);
        IntervenantProfile::query()->create([
            'user_id' => $intervenantApproved->id,
            'specialty' => 'Courses & courses à domicile',
            'status' => 'approved',
            'reviewed_at' => now(),
        ]);

        $intervenantPending = User::query()->create([
            'pseudonym' => 'Ama-Services',
            'name' => 'Ama Koffi',
            'email' => 'ama@intervenant.test',
            'phone' => '+228 90 00 00 03',
            'password' => $password,
            'role' => 'intervenant',
            'otp_code_hash' => $otpHash,
            'otp_verified_at' => now(),
            'consent_accepted_at' => now(),
        ]);
        IntervenantProfile::query()->create([
            'user_id' => $intervenantPending->id,
            'specialty' => 'Déménagement & petits travaux',
            'status' => 'pending',
        ]);

        User::query()->create([
            'pseudonym' => 'Responsable-Afi',
            'name' => 'Afi Responsabilité',
            'email' => 'afi@relais.test',
            'phone' => '+228 90 00 00 04',
            'password' => $password,
            'role' => 'responsable',
            'otp_code_hash' => $otpHash,
            'otp_verified_at' => now(),
            'consent_accepted_at' => now(),
        ]);

        User::query()->create([
            'pseudonym' => 'Admin-Komi',
            'name' => 'Komi Administration',
            'email' => 'admin@relais.test',
            'phone' => '+228 90 00 00 05',
            'password' => $password,
            'role' => 'admin',
            'otp_code_hash' => $otpHash,
            'otp_verified_at' => now(),
            'consent_accepted_at' => now(),
        ]);

        $this->seedDemoMission($client, $intervenantApproved);
    }

    /**
     * Jeu de données minimal : une demande publiée avec une offre en attente
     * et une mission complète (offre acceptée, code de remise) pour la démo.
     */
    private function seedDemoMission(User $client, User $intervenant): void
    {
        $openRequest = ServiceRequest::query()->create([
            'client_id' => $client->id,
            'type' => 'course',
            'title' => 'Courses au marché de Bè',
            'description' => 'Faire les courses de la semaine au marché de Bè et livrer à domicile.',
            'budget_max_xof' => 15000,
            'city' => 'Lomé',
            'address_private' => 'Quartier Bè, rue des manguiers',
            'payload' => ['items' => 'riz, huile, savon, fruits'],
            'status' => 'published',
        ]);

        Offer::query()->create([
            'request_id' => $openRequest->id,
            'intervenant_id' => $intervenant->id,
            'price_xof' => 12000,
            'estimated_hours' => 3,
            'message' => 'Je connais bien le marché de Bè, je peux passer demain matin.',
            'status' => 'pending',
        ]);

        $assignedRequest = ServiceRequest::query()->create([
            'client_id' => $client->id,
            'type' => 'service',
            'title' => 'Garde d\'enfants samedi',
            'description' => 'Garder deux enfants de 10h à 17h, activités calmes à la maison.',
            'budget_max_xof' => 20000,
            'city' => 'Lomé',
            'address_private' => 'Quartier Bè, rue des manguiers',
            'payload' => ['children' => 2, 'day' => 'samedi'],
            'status' => 'assigned',
        ]);

        $offer = Offer::query()->create([
            'request_id' => $assignedRequest->id,
            'intervenant_id' => $intervenant->id,
            'price_xof' => 18000,
            'estimated_hours' => 7,
            'message' => 'Disponible samedi, expérience garde d\'enfants certifiée.',
            'status' => 'accepted',
        ]);

        Mission::query()->create([
            'request_id' => $assignedRequest->id,
            'offer_id' => $offer->id,
            'client_id' => $client->id,
            'intervenant_id' => $intervenant->id,
            'status' => 'assigned',
            'delivery_code_hash' => Hash::make('482910'),
            'delivery_code_hint' => '482910',
        ]);
    }
}
