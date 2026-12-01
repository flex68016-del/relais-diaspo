<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Mission;
use App\Models\User;
use App\Modules\Calls\LiveKitTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CallController extends Controller
{
    public function __construct(private readonly LiveKitTokenService $liveKit) {}

    /**
     * Génère un jeton LiveKit éphémère pour un appel vocal anonymisé.
     * Seuls les pseudonymes des participants sont exposés (jamais d'email/téléphone).
     */
    public function callToken(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->canAccess($mission, $user)) {
            return response()->json(['message' => 'Accès refusé à cette mission.'], 403);
        }

        $mission->loadMissing(['client', 'intervenant']);

        $room = "mission-{$mission->id}";
        $token = $this->liveKit->generateToken($room, (string) $user->pseudonym);

        return response()->json([
            'data' => [
                'token' => $token,
                'livekit_url' => (string) config('services.livekit.url'),
                'room' => $room,
                'identity' => $user->pseudonym,
                'participants' => [
                    'client' => $mission->client?->toPublicArray(),
                    'intervenant' => $mission->intervenant?->toPublicArray(),
                ],
                'expires_in' => 600,
            ],
        ]);
    }

    private function canAccess(Mission $mission, User $user): bool
    {
        return $mission->client_id === $user->id
            || $mission->intervenant_id === $user->id
            || in_array($user->role, ['responsable', 'admin'], true);
    }
}
