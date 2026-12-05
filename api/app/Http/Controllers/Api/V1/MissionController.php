<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Mission;
use App\Models\MissionStep;
use App\Models\User;
use App\Modules\Payment\PaymentStateMachine;
use App\Support\PlatformNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MissionController extends Controller
{
    public function __construct(private readonly PaymentStateMachine $payments) {}

    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $missions = Mission::query()
            ->with(['request', 'client', 'intervenant', 'payment', 'offer'])
            ->where(function ($q) use ($user): void {
                $q->where('client_id', $user->id)
                    ->orWhere('intervenant_id', $user->id);
            })
            ->latest()
            ->get()
            ->map(fn (Mission $m) => $this->formatSummary($m));

        return response()->json(['data' => $missions]);
    }

    public function show(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->canAccess($mission, $user)) {
            return response()->json(['message' => 'Accès refusé à cette mission.'], 403);
        }

        $mission->load(['request', 'client', 'intervenant', 'steps.actor', 'payment']);

        return response()->json([
            'data' => [
                'id' => $mission->id,
                'request_id' => $mission->request_id,
                'status' => $mission->status,
                'delivery_code_hint' => $mission->client_id === $user->id ? $mission->delivery_code_hint : null,
                'request' => $mission->request ? [
                    'id' => $mission->request->id,
                    'type' => $mission->request->type,
                    'title' => $mission->request->title,
                    'description' => $mission->request->description,
                    'budget_max_xof' => $mission->request->budget_max_xof,
                    'city' => $mission->request->city,
                    'address_private' => $mission->request->address_private,
                    'payload' => $mission->request->payload,
                ] : null,
                'client' => $mission->client->toPublicArray(),
                'intervenant' => $mission->intervenant->toPublicArray(),
                'steps' => $mission->steps->map(fn (MissionStep $s) => [
                    'id' => $s->id,
                    'step_type' => $s->step_type,
                    'note' => $s->note,
                    'proof_url' => $s->proof_path ? "/api/v1/missions/{$mission->id}/steps/{$s->id}/proof" : null,
                    'actor' => $s->actor->toPublicArray(),
                    'created_at' => $s->created_at?->toIso8601String(),
                ]),
                'payment' => $mission->payment ? [
                    'id' => $mission->payment->id,
                    'mission_id' => $mission->payment->mission_id,
                    'amount_xof' => $mission->payment->amount_xof,
                    'status' => $mission->payment->status,
                    'psp_reference' => $mission->payment->psp_reference,
                    'receipt_number' => $mission->payment->receipt_number,
                ] : null,
                'created_at' => $mission->created_at?->toIso8601String(),
            ],
        ]);
    }

    public function addStep(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($mission->intervenant_id !== $user->id) {
            return response()->json(['message' => 'Seul l\'intervenant assigné peut déclarer une étape.'], 403);
        }

        $validated = $request->validate([
            'step_type' => ['required', Rule::in(['in_progress', 'proof_submitted', 'on_the_way', 'delivered'])],
            'note' => ['required', 'string', 'max:1000'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $proofPath = null;
        if ($request->hasFile('proof')) {
            $proofPath = $request->file('proof')->store("missions/{$mission->id}", 'local');
        }

        $step = MissionStep::query()->create([
            'mission_id' => $mission->id,
            'actor_id' => $user->id,
            'step_type' => $validated['step_type'],
            'note' => $validated['note'],
            'proof_path' => $proofPath,
        ]);

        $mission->update(['status' => $validated['step_type']]);

        $stepLabels = [
            'in_progress' => 'Mission démarrée',
            'proof_submitted' => 'Preuve déposée',
            'on_the_way' => 'Intervenant en route',
            'delivered' => 'Mission livrée',
        ];
        PlatformNotifier::send(
            $mission->client,
            'mission_step',
            $stepLabels[$validated['step_type']] ?? 'Mise à jour de mission',
            "{$user->pseudonym} a déclaré une nouvelle étape sur « {$mission->request?->title} ».",
            "/missions/{$mission->id}",
        );

        return response()->json([
            'data' => [
                'id' => $step->id,
                'step_type' => $step->step_type,
                'note' => $step->note,
                'proof_url' => $proofPath ? "/api/v1/missions/{$mission->id}/steps/{$step->id}/proof" : null,
                'actor' => $user->toPublicArray(),
                'created_at' => $step->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    public function proofFile(Request $request, Mission $mission, MissionStep $step): StreamedResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->canAccess($mission, $user) || $step->mission_id !== $mission->id || ! $step->proof_path) {
            return response()->json(['message' => 'Preuve introuvable ou accès refusé.'], 403);
        }

        return Storage::disk('local')->response($step->proof_path);
    }

    public function deliver(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($mission->client_id !== $user->id) {
            return response()->json(['message' => 'Seul le client peut valider le code de remise.'], 403);
        }

        $validated = $request->validate([
            'delivery_code' => ['required', 'string', 'size:6'],
        ]);

        if (! Hash::check($validated['delivery_code'], $mission->delivery_code_hash)) {
            return response()->json(['message' => 'Code de remise invalide.'], 422);
        }

        $mission->update([
            'status' => 'confirmed',
            'confirmed_at' => now(),
        ]);

        $payment = $mission->payment;
        if ($payment && $payment->status === PaymentStateMachine::SEQUESTRE) {
            $payment = $this->payments->transition($payment, PaymentStateMachine::VERSEMENT_ENVOYE, 'DELIVERY_VALIDATED');
            $payment = $this->payments->transition($payment, PaymentStateMachine::ATTENTE_CONFIRMATION, 'AWAITING_INTERVENANT_CONFIRMATION');
        }

        PlatformNotifier::send(
            $mission->intervenant,
            'delivery_validated',
            'Remise validée par le client',
            "Le client a confirmé la remise de « {$mission->request?->title} ».",
            "/missions/{$mission->id}",
        );

        return response()->json([
            'message' => 'Remise validée. En attente de confirmation de réception par l\'intervenant.',
            'mission_status' => $mission->status,
            'payment_status' => $payment?->status,
        ]);
    }

    /**
     * Résumé d'une mission pour les listes (tableau de bord, messagerie).
     *
     * @return array<string, mixed>
     */
    private function formatSummary(Mission $mission): array
    {
        $mission->loadMissing(['request', 'client', 'intervenant', 'payment', 'offer']);

        return [
            'id' => $mission->id,
            'status' => $mission->status,
            'request' => $mission->request ? [
                'id' => $mission->request->id,
                'type' => $mission->request->type,
                'title' => $mission->request->title,
                'city' => $mission->request->city,
            ] : null,
            'client' => $mission->client?->toPublicArray(),
            'intervenant' => $mission->intervenant?->toPublicArray(),
            'offer' => $mission->offer ? [
                'id' => $mission->offer->id,
                'price_xof' => $mission->offer->price_xof,
                'estimated_hours' => $mission->offer->estimated_hours,
            ] : null,
            'payment' => $mission->payment ? [
                'id' => $mission->payment->id,
                'amount_xof' => $mission->payment->amount_xof,
                'status' => $mission->payment->status,
                'receipt_number' => $mission->payment->receipt_number,
            ] : null,
            'created_at' => $mission->created_at?->toIso8601String(),
        ];
    }

    private function canAccess(Mission $mission, User $user): bool
    {
        return $mission->client_id === $user->id
            || $mission->intervenant_id === $user->id
            || in_array($user->role, ['responsable', 'admin'], true);
    }
}
