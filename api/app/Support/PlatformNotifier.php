<?php

namespace App\Support;

use App\Models\User;
use App\Models\UserNotification;

/**
 * Notifications internes (cloche de l'application). Volontairement léger :
 * une ligne en base par événement métier, lue via GET /api/v1/notifications.
 */
class PlatformNotifier
{
    public static function send(User $to, string $type, string $title, ?string $body = null, ?string $link = null): UserNotification
    {
        return UserNotification::query()->create([
            'user_id' => $to->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'link' => $link,
        ]);
    }
}
