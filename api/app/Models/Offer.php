<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $request_id
 * @property int $intervenant_id
 * @property int $price_xof
 * @property int $estimated_hours
 * @property string $message
 * @property string|null $attachment_path
 * @property string|null $attachment_name
 * @property string $status
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Offer extends Model
{
    protected $fillable = [
        'request_id',
        'intervenant_id',
        'price_xof',
        'estimated_hours',
        'message',
        'attachment_path',
        'attachment_name',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'price_xof' => 'integer',
            'estimated_hours' => 'integer',
        ];
    }

    /** @return BelongsTo<ServiceRequest, $this> */
    public function request(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'request_id');
    }

    /** @return BelongsTo<User, $this> */
    public function intervenant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'intervenant_id');
    }
}
