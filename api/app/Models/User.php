<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property int $id
 * @property string $pseudonym
 * @property string $name
 * @property string $email
 * @property string|null $phone
 * @property string $role
 * @property Carbon|null $otp_verified_at
 * @property Carbon|null $consent_accepted_at
 * @property Carbon|null $restricted_until
 * @property string|null $headline
 * @property string|null $bio
 * @property string|null $city
 * @property string|null $country
 * @property array<int, string>|null $skills
 * @property array<string, bool>|null $preferences
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'pseudonym',
        'name',
        'email',
        'phone',
        'password',
        'role',
        'otp_code_hash',
        'otp_verified_at',
        'consent_accepted_at',
        'restricted_until',
        'headline',
        'bio',
        'city',
        'country',
        'skills',
        'preferences',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'email',
        'phone',
        'otp_code_hash',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'otp_verified_at' => 'datetime',
            'consent_accepted_at' => 'datetime',
            'restricted_until' => 'datetime',
            'skills' => 'array',
            'preferences' => 'array',
            'password' => 'hashed',
        ];
    }

    /** @return HasOne<IntervenantProfile, $this> */
    public function intervenantProfile(): HasOne
    {
        return $this->hasOne(IntervenantProfile::class);
    }

    public function isRestricted(): bool
    {
        return $this->restricted_until !== null && $this->restricted_until->isFuture();
    }

    public function isApprovedIntervenant(): bool
    {
        return $this->role === 'intervenant'
            && $this->intervenantProfile?->status === 'approved';
    }

    /**
     * Représentation publique strictement sans coordonnées (aucun email/téléphone).
     *
     * @return array<string, mixed>
     */
    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'pseudonym' => $this->pseudonym,
            'role' => $this->role,
            'is_restricted' => $this->isRestricted(),
            // Profil public : uniquement les champs explicitement destinés
            // à être visibles par les membres (jamais email/téléphone/adresse).
            'headline' => $this->headline,
            'city' => $this->city,
            'country' => $this->country,
            'skills' => $this->skills ?? [],
        ];
    }
}
