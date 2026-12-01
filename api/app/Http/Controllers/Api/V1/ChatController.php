<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Models\Mission;
use App\Models\ModerationAlert;
use App\Models\User;
use App\Modules\Moderation\ContactDetectorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    public function __construct(private readonly ContactDetectorService $detector) {}

    public function index(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->canAccess($mission, $user)) {
            return response()->json(['message' => 'Accès refusé.'], 403);
        }

        $messages = $mission->messages()->with('sender')->get()->map(fn (Message $m) => [
            'id' => $m->id,
            'mission_id' => $m->mission_id,
            'body_filtered' => $m->body_filtered,
            'is_blocked' => $m->is_blocked,
            'moderation_score' => $m->moderation_score,
            'sender' => $m->sender->toPublicArray(),
            'created_at' => $m->created_at?->toIso8601String(),
        ]);

        return response()->json(['data' => $messages]);
    }

    public function store(Request $request, Mission $mission): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->canAccess($mission, $user)) {
            return response()->json(['message' => 'Accès refusé.'], 403);
        }

        if ($user->isRestricted()) {
            return response()->json(['message' => 'Votre messagerie est temporairement restreinte suite à des récidives. Un responsable examine votre dossier.'], 403);
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $recentMessages = Message::query()
            ->where('mission_id', $mission->id)
            ->where('sender_id', $user->id)
            ->latest()
            ->limit(2)
            ->pluck('body_original')
            ->reverse()
            ->values()
            ->all();

        $result = $this->detector->analyze($validated['body'], $recentMessages);

        $message = Message::query()->create([
            'mission_id' => $mission->id,
            'sender_id' => $user->id,
            'body_original' => $validated['body'],
            'body_filtered' => $result->filteredText,
            'is_blocked' => $result->isBlocked,
            'moderation_score' => $result->score,
            'matched_rules' => $result->matchedRules,
        ]);

        if ($result->isBlocked) {
            ModerationAlert::query()->create([
                'user_id' => $user->id,
                'message_id' => $message->id,
                'category' => $result->category,
                'score' => $result->score,
                'status' => 'open',
            ]);

            $recentAlertsCount = ModerationAlert::query()
                ->where('user_id', $user->id)
                ->where('created_at', '>=', now()->subDays(7))
                ->count();

            if ($recentAlertsCount >= 3) {
                $user->forceFill(['restricted_until' => now()->addDays(7)])->save();
            }
        }

        // Diffusion temps réel sur le canal privé mission.{id} (Reverb)
        event(new MessageSent($message->loadMissing('sender')));

        return response()->json([
            'data' => [
                'id' => $message->id,
                'mission_id' => $message->mission_id,
                'body_filtered' => $message->body_filtered,
                'is_blocked' => $message->is_blocked,
                'moderation_score' => $message->moderation_score,
                'warning' => $result->warning,
                'sender' => $user->toPublicArray(),
                'created_at' => $message->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    private function canAccess(Mission $mission, User $user): bool
    {
        return $mission->client_id === $user->id
            || $mission->intervenant_id === $user->id
            || in_array($user->role, ['responsable', 'admin'], true);
    }
}
