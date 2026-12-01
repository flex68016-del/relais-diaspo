<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $client_id
 * @property string $type
 * @property string $title
 * @property string $description
 * @property int $budget_max_xof
 * @property string $city
 * @property string|null $address_private
 * @property array<string, mixed>|null $payload
 * @property string $status
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class ServiceRequest extends Model
{
    protected $fillable = [
        'client_id',
        'type',
        'title',
        'description',
        'budget_max_xof',
        'city',
        'address_private',
        'payload',
        'status',
    ];

    protected $hidden = [
        'address_private',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'budget_max_xof' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    /** @return HasMany<Offer, $this> */
    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class, 'request_id');
    }

    /** @return HasOne<Mission, $this> */
    public function mission(): HasOne
    {
        return $this->hasOne(Mission::class, 'request_id');
    }
}
