# Fiche de veille · J2 — PWA installable / offline et WebRTC LiveKit (TURN, HTTPS)

**Sujet** : Rendre la PWA installable et utilisable hors connexion, et sécuriser les appels audio anonymes via LiveKit auto-hébergé.
**Date** : 1er décembre 2026.
**Sources** : web.dev (« PWA », « Workbox », « Install criteria »), MDN (Service Worker, WebRTC), documentation LiveKit (self-hosting, TURN, `livekit.yaml`).

## Points clés

- **Critères d'installabilité** : manifest valide (`name`, `short_name`, `icons` 192 px et 512 px, `display: standalone` ou `fullscreen`, `start_url`), service worker avec stratégie de cache, et **HTTPS obligatoire** (ou `localhost`). Sans HTTPS, ni installation, ni microphone.
- **Service worker / Workbox** : `vite-plugin-pwa` génère le SW au build. Deux niveaux de cache : (1) *precaching* des assets statiques (`globPatterns` js/css/html/icônes) avec `navigateFallback: /index.html` pour le routing SPA ; (2) *runtime caching* `NetworkFirst` sur les endpoints métier — le réseau prime, le cache répond si timeout (`networkTimeoutSeconds: 4`) ou hors ligne, avec expiration (60 entrées / 7 jours).
- **Offline applicatif** : au-delà du SW, les données métier déjà consultées sont persistées en IndexedDB (`idb`) — stores `requests` et `missions` — pour une lecture hors ligne réelle, pas seulement du shell applicatif.
- **WebRTC et contexte sécurisé** : `getUserMedia` (micro) exige un contexte sécurisé (HTTPS ou localhost) ; d'où l'obligation de servir la PWA derrière le WAF/Nginx en TLS en production.
- **LiveKit self-hosted** : serveur unique avec signaling HTTP (port 7880), TCP fallback (7881) et plage UDP média (ex. 50000-50100). La config `rtc` expose `tcp_port` et `port_range_*` ; `use_external_ip: false` en dev local.
- **TURN pour masquer les IP** : en peer-to-peer pur, les pairs échangent leurs IP publiques. LiveKit intègre un relais TURN (RFC 8656) : le trafic audio transite par le serveur, les IP des participants restent cachées. TURN consomme de la bande passante serveur — à réserver aux réseaux à NAT symétrique.
- **Jetons éphémères** : l'API signe un JWT LiveKit (HS256, `iss` = API key, `sub`/`name` = pseudonyme, `exp` = now + 600 s, claims `video.roomJoin`, `canPublish`, `canSubscribe`, `canPublishData: false`). Aucun numéro, e-mail ni identité réelle dans les claims ; la salle est `mission-{id}` et l'accès est vérifié côté API avant émission du jeton.

## Application au projet

- Manifest + Workbox : `web/vite.config.ts` (`VitePWA`, manifest `standalone`, `lang: fr`, runtime caching NetworkFirst `/api/v1/requests` + `/api/v1/missions`).
- Cache IndexedDB : `web/src/offline/db.ts` (stores `requests`, `missions`).
- Jeton LiveKit : `api/app/Modules/Calls/LiveKitTokenService.php` (HS256, TTL 600 s, pseudonyme).
- Serveur LiveKit : `docker/livekit/livekit.yaml` (7880/7881, UDP 50000-50100) + service `livekit` dans `compose.yaml` (réseau `edge`, hors WAF).
- Permissions : `Permissions-Policy microphone=(self), camera=()` dans `docker/nginx/default.conf` — micro autorisé pour la PWA, caméra interdite.
- Reste à prouver : configuration TURN explicite dans `livekit.yaml` (actuellement aucun bloc `turn:` → masquage IP non démontré) et test réel d'appel dans le navigateur.
