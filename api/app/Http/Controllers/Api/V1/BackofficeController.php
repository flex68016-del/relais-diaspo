<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Dispute;
use App\Models\IntervenantProfile;
use App\Models\Mission;
use App\Models\ModerationAlert;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Modules\Payment\PaymentStateMachine;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BackofficeController extends Controller
{
    public function __construct(private readonly PaymentStateMachine $stateMachine) {}

    public function stats(): JsonResponse
    {
        return response()->json([
            'data' => [
                'members_active' => User::query()
                    ->whereIn('role', ['client', 'intervenant'])
                    ->count(),
                'requests_published' => ServiceRequest::query()
                    ->where('status', 'published')
                    ->count(),
                'missions_open' => Mission::query()
                    ->whereNotIn('status', ['confirmed', 'cancelled'])
                    ->count(),
                'alerts_open' => ModerationAlert::query()
                    ->where('status', 'open')
                    ->count(),
            ],
        ]);
    }

    public function intervenants(Request $request): JsonResponse
    {
        $profiles = IntervenantProfile::query()
            ->with('user')
            ->latest()
            ->get()
            ->map(fn (IntervenantProfile $p) => [
                'id' => $p->id,
                'user_id' => $p->user_id,
                'pseudonym' => $p->user?->pseudonym,
                'specialty' => $p->specialty,
                'status' => $p->status,
                'review_note' => $p->review_note,
                'reviewed_at' => $p->reviewed_at?->toIso8601String(),
                'created_at' => $p->created_at?->toIso8601String(),
            ]);

        return response()->json(['data' => $profiles]);
    }

    public function reviewIntervenant(Request $request, IntervenantProfile $intervenant): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected'])],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $intervenant->update([
            'status' => $validated['status'],
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'review_note' => $validated['review_note'] ?? null,
        ]);

        AuditLog::query()->create([
            'actor_id' => $user->id,
            'action' => 'INTERVENANT_REVIEWED',
            'subject_type' => 'IntervenantProfile',
            'subject_id' => $intervenant->id,
            'metadata' => ['status' => $validated['status']],
        ]);

        return response()->json([
            'data' => [
                'id' => $intervenant->id,
                'user_id' => $intervenant->user_id,
                'status' => $intervenant->status,
                'review_note' => $intervenant->review_note,
                'reviewed_at' => $intervenant->reviewed_at?->toIso8601String(),
            ],
            'message' => 'Dossier intervenant mis à jour.',
        ]);
    }

    public function alerts(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', Rule::in(['open', 'reviewed', 'dismissed'])],
        ]);

        $query = ModerationAlert::query()->with(['user', 'message'])->latest();
        if (isset($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        $alerts = $query->get()->map(fn (ModerationAlert $a) => [
            'id' => $a->id,
            'user' => $a->user?->toPublicArray(),
            'message_id' => $a->message_id,
            'message_preview' => $a->message ? mb_substr((string) $a->message->body_filtered, 0, 120) : null,
            'category' => $a->category,
            'score' => $a->score,
            'status' => $a->status,
            'created_at' => $a->created_at?->toIso8601String(),
        ]);

        return response()->json(['data' => $alerts]);
    }

    public function reviewAlert(Request $request, ModerationAlert $alert): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'status' => ['required', Rule::in(['open', 'reviewed', 'dismissed'])],
        ]);

        $alert->update([
            'status' => $validated['status'],
            'reviewed_by' => $user->id,
        ]);

        return response()->json([
            'data' => [
                'id' => $alert->id,
                'status' => $alert->status,
            ],
            'message' => 'Alerte mise à jour.',
        ]);
    }

    public function disputes(): JsonResponse
    {
        $disputes = Dispute::query()
            ->with(['payment', 'opener'])
            ->latest()
            ->get()
            ->map(fn (Dispute $d) => [
                'id' => $d->id,
                'payment_id' => $d->payment_id,
                'amount_xof' => $d->payment?->amount_xof,
                'payment_status' => $d->payment?->status,
                'opened_by' => $d->opener?->toPublicArray(),
                'reason' => $d->reason,
                'status' => $d->status,
                'resolution_note' => $d->resolution_note,
                'created_at' => $d->created_at?->toIso8601String(),
            ]);

        return response()->json(['data' => $disputes]);
    }

    public function resolveDispute(Request $request, Dispute $dispute): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'decision' => ['required', Rule::in(['release', 'refund'])],
            'note' => ['required', 'string', 'min:5', 'max:2000'],
        ]);

        try {
            $payment = $this->stateMachine->resolveDispute(
                $dispute,
                $user,
                $validated['decision'],
                $validated['note'],
            );
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        AuditLog::query()->create([
            'actor_id' => $user->id,
            'action' => 'DISPUTE_RESOLVED',
            'subject_type' => 'Dispute',
            'subject_id' => $dispute->id,
            'metadata' => ['decision' => $validated['decision'], 'payment_id' => $payment->id],
        ]);

        return response()->json([
            'data' => [
                'dispute_id' => $dispute->id,
                'dispute_status' => $dispute->fresh()?->status,
                'payment_status' => $payment->status,
                'receipt_number' => $payment->receipt_number,
            ],
            'message' => 'Litige tranché et journalisé.',
        ]);
    }
}
