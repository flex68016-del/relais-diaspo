import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { getToken } from '../api/client';

// Le connecteur Pusher de laravel-echo instancie le client global `Pusher`
// (pas d'import direct dans le bundle) : il doit être exposé sur window.
const w = window as unknown as { Pusher?: unknown };
if (typeof window !== 'undefined' && !w.Pusher) {
  w.Pusher = Pusher;
}

/**
 * Nom de l'événement broadcasté par App\Events\MessageSent
 * (broadcastAs non défini → nom = FQCN de la classe).
 */
export const MESSAGE_SENT_EVENT = 'App\\Events\\MessageSent';

interface BroadcastAuthResponse {
  auth: string;
  channel_data?: string;
}

interface ChannelLike {
  name: string;
}

let echoInstance: Echo<'reverb'> | null = null;
let initAttempted = false;

/**
 * Singleton Echo branché sur Laravel Reverb (auto-hébergé, protocole Pusher).
 * Si la connexion ou la souscription échoue, l'appelant doit conserver le
 * polling de secours (voir ChatPage).
 *
 * Par défaut, la connexion WebSocket passe par la même origine que l'app
 * (nginx proxifie /app vers Reverb). En dev local sans nginx, définir
 * VITE_REVERB_HOST=localhost et VITE_REVERB_PORT=8080 pour taper Reverb
 * directement (php artisan reverb:start).
 */
export function getEcho(): Echo<'reverb'> | null {
  if (echoInstance) return echoInstance;
  if (initAttempted) return null;
  initAttempted = true;

  // La clé publique Reverb n'est pas un secret (équivalent de la clé Pusher
  // côté client). Le défaut correspond à api/.env.example pour le dev local.
  const appKey =
    (import.meta.env.VITE_REVERB_APP_KEY as string | undefined)?.trim() ||
    'relais-key';

  const isHttps = window.location.protocol === 'https:';
  const host =
    (import.meta.env.VITE_REVERB_HOST as string | undefined)?.trim() ||
    window.location.hostname;
  const port =
    Number(import.meta.env.VITE_REVERB_PORT) ||
    Number(window.location.port) ||
    (isHttps ? 443 : 80);

  echoInstance = new Echo<'reverb'>({
    broadcaster: 'reverb',
    key: appKey,
    wsHost: host,
    wsPort: port,
    wssPort: port,
    forceTLS: isHttps,
    enabledTransports: ['ws', 'wss'],
    authEndpoint: '/api/v1/broadcasting/auth',
    authorizer: (channel: ChannelLike) => ({
      authorize: (
        socketId: string,
        callback: (error: Error | null, data: BroadcastAuthResponse | null) => void,
      ) => {
        const token = getToken();
        if (!token) {
          callback(new Error('Session expirée : reconnexion requise.'), null);
          return;
        }
        fetch('/api/v1/broadcasting/auth', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            socket_id: socketId,
            channel_name: channel.name,
          }),
        })
          .then(async (res) => {
            if (!res.ok) {
              throw new Error(`Autorisation refusée (HTTP ${res.status})`);
            }
            callback(null, (await res.json()) as BroadcastAuthResponse);
          })
          .catch((err: unknown) => {
            callback(
              err instanceof Error ? err : new Error('Autorisation du canal impossible.'),
              null,
            );
          });
      },
    }),
  });

  return echoInstance;
}
