<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $mission_id
 * @property int $sender_id
 * @property string $body_original
 * @property string $body_filtered
 * @property bool $is_blocked
 * @property int $moderation_score
 * @property array<int, string>|null $matched_rules
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Message extends Model
{
    protected $fillable = [
        'mission_id',
        'sender_id',
        'body_original',
        'body_filtered',
        'is_blocked',
        'moderation_score',
        'matched_rules',
    ];

    protected $hidden = [
        'body_original',
    ];

    protected function casts(): array
    {
        return [
            'is_blocked' => 'boolean',
            'moderation_score' => 'integer',
            'matched_rules' => 'array',
        ];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<User, $this> */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
