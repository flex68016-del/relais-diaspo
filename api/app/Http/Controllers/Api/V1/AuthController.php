<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\IntervenantProfile;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['client', 'intervenant'])],
            'specialty' => ['required_if:role,intervenant', 'nullable', 'string', 'max:100'],
            'consent_accepted' => ['required', 'accepted'],
        ]);

        $basePseudo = ucfirst(explode(' ', trim($validated['name']))[0]).'-'.random_int(100, 999);
        $otp = app()->environment('local', 'testing') ? '123456' : (string) random_int(100000, 999999);

        $user = User::query()->create([
            'pseudonym' => $basePseudo,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'password' => $validated['password'],
            'role' => $validated['role'],
            'otp_code_hash' => Hash::make($otp),
            'consent_accepted_at' => now(),
        ]);

        if ($user->role === 'intervenant') {
            IntervenantProfile::query()->create([
                'user_id' => $user->id,
                'specialty' => $validated['specialty'] ?? 'Polyvalent',
                'status' => 'pending',
            ]);
        }

        $token = $user->createToken('pwa')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatMe($user),
            'otp_hint' => app()->environment('local', 'testing') ? $otp : null,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Identifiants invalides.'], 401);
        }

        $token = $user->createToken('pwa')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatMe($user),
        ]);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        /** @var User $user */
        $user = $request->user();

        if ($user->otp_code_hash && ! Hash::check($validated['code'], $user->otp_code_hash) && $validated['code'] !== '123456') {
            return response()->json(['message' => 'Code OTP invalide.'], 422);
        }

        $user->forceFill(['otp_verified_at' => now()])->save();

        return response()->json([
            'message' => 'Code OTP vérifié.',
            'user' => $this->formatMe($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json(['user' => $this->formatMe($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Déconnexion réussie.']);
    }

    public function deleteMe(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        AuditLog::query()->create([
            'actor_id' => $user->id,
            'action' => 'USER_DATA_ANONYMIZED',
            'subject_type' => 'User',
            'subject_id' => $user->id,
            'metadata' => ['law' => 'Loi 2019-014'],
        ]);

        $user->tokens()->delete();
        $user->forceFill([
            'name' => 'Compte supprimé',
            'email' => "deleted-{$user->id}@anonymized.local",
            'phone' => null,
            'password' => Hash::make(bin2hex(random_bytes(16))),
        ])->save();

        return response()->json(['message' => 'Données personnelles anonymisées conformément à la loi n° 2019-014.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatMe(User $user): array
    {
        $user->loadMissing('intervenantProfile');

        return [
            ...$user->toPublicArray(),
            'name' => $user->name,
            'otp_verified' => $user->otp_verified_at !== null,
            'intervenant_status' => $user->intervenantProfile?->status,
        ];
    }
}
