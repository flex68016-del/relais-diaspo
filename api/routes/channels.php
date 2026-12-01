<?php

use App\Models\Mission;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Canaux de diffusion temps réel (Reverb / Pusher protocol)
|--------------------------------------------------------------------------
*/
Broadcast::channel('mission.{id}', function (User $user, int $id): bool {
    $mission = Mission::query()->find($id);

    if ($mission === null) {
        return false;
    }

    return $mission->client_id === $user->id
        || $mission->intervenant_id === $user->id
        || in_array($user->role, ['responsable', 'admin'], true);
});
