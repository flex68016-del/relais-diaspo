<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $mission_id
 * @property int $actor_id
 * @property string $step_type
 * @property string $note
 * @property string|null $proof_path
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class MissionStep extends Model
{
    protected $fillable = [
        'mission_id',
        'actor_id',
        'step_type',
        'note',
        'proof_path',
    ];

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
