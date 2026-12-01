<?php

namespace App\Events;

use App\Models\Message;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Diffuse un message de chat sur le canal privé mission.{id} (Reverb).
 * Le payload ne contient que la version filtrée du message.
 */
class MessageSent implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Message $message) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("mission.{$this->message->mission_id}")];
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        $message = $this->message->loadMissing('sender');

        return [
            'id' => $message->id,
            'mission_id' => $message->mission_id,
            'body_filtered' => $message->body_filtered,
            'is_blocked' => $message->is_blocked,
            'moderation_score' => $message->moderation_score,
            'sender' => $message->sender?->toPublicArray(),
            'created_at' => $message->created_at?->toIso8601String(),
        ];
    }
}
