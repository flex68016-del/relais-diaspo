<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $mission_id
 * @property int $amount_xof
 * @property string $status
 * @property string $psp_reference
 * @property string $idempotency_key
 * @property string|null $receipt_number
 * @property Carbon|null $payout_sent_at
 * @property Carbon|null $closed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Payment extends Model
{
    protected $fillable = [
        'mission_id',
        'amount_xof',
        'status',
        'psp_reference',
        'idempotency_key',
        'confirmation_otp_hash',
        'receipt_number',
        'payout_sent_at',
        'closed_at',
    ];

    protected $hidden = [
        'confirmation_otp_hash',
    ];

    protected function casts(): array
    {
        return [
            'amount_xof' => 'integer',
            'payout_sent_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return HasMany<PaymentLedgerEntry, $this> */
    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(PaymentLedgerEntry::class)->orderBy('id');
    }
}
