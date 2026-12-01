<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $payment_id
 * @property string $entry_type
 * @property int $amount_xof
 * @property string $reference
 * @property array<string, mixed>|null $metadata
 * @property Carbon|null $created_at
 */
class PaymentLedgerEntry extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'payment_id',
        'entry_type',
        'amount_xof',
        'reference',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'amount_xof' => 'integer',
            'metadata' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Payment, $this> */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }
}
