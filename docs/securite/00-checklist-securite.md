# Checklist Sécurité · Relais Diaspora

> Reprise de la section « Liste de contrôle sécurité » du cahier des charges, confrontée au code réel du dépôt.
> Statuts : **Fait** = implémenté et localisable dans le repo · **En cours** = partiellement implémenté · **À prouver** = conçu/documenté mais non encore vérifiable dans le code.

## 1. Accès & authentification

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| Mots de passe hachés (bcrypt/argon2id) | `api/app/Models/User.php` (cast `password => hashed`), `api/.env.example` (`BCRYPT_ROUNDS=12`) | Fait |
| Jetons d'API révocables | Laravel Sanctum (`HasApiTokens` dans `User.php`, `logout()` supprime `currentAccessToken`) ; `createToken('pwa')` dans `AuthController` | Fait |
| OTP à 6 chiffres haché, jamais stocké en clair | `api/app/Http/Controllers/Api/V1/AuthController.php` (`otp_code_hash`, `verifyOtp`) ; code simulé `123456` en env local/testing | Fait |
| Pseudonymat : jamais d'email/téléphone exposés | `User::toPublicArray()` (`api/app/Models/User.php`) ; `$hidden` inclut `email`, `phone` ; DTO stricts dans `RequestController::formatRequest` | Fait |
| Autorisation par rôle et par objet | Vérifications inline (`canAccess` dans `ChatController`/`MissionController`, `client_id` checks dans `RequestController`) ; pas encore de classes Policy dédiées | En cours |
| Consentement Loi 2019-014 à l'inscription | `consent_accepted` requis dans `AuthController::register`, `consent_accepted_at` en base | Fait |

## 2. Entrées & validation

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| Validation stricte de toutes les entrées | `Request::validate()` dans les 4 contrôleurs (`AuthController`, `RequestController`, `MissionController`, `ChatController`) ; types, bornes min/max, `Rule::in` sur enums | Fait |
| Upload de fichiers contrôlé (type + taille) | `MissionController::addStep` : `mimes:jpg,jpeg,png,pdf`, `max:5120`, stockage disque `local` privé | Fait |
| Requêtes SQL paramétrées (pas d'injection) | Eloquent/Query Builder partout ; aucun `DB::raw` ni concaténation d'entrées | Fait |
| Échappement XSS | Réponses JSON ; `body_filtered` produit côté serveur ; pas de HTML rendu côté API | Fait |
| En-têtes sécurité HTTP | `docker/nginx/default.conf` : `X-Frame-Options DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` | Fait |
| CSP | `docker/nginx/default.conf` : `default-src 'self'`, `script-src 'self'` (aucun script inline : SW enregistré via `virtual:pwa-register` dans `web/src/main.tsx`), `style-src 'self' 'unsafe-inline'` (styles inline React), `img-src 'self' data: blob:`, `connect-src 'self' ws: wss: http: https:` (Reverb WebSocket + LiveKit), `object-src 'none'`, `frame-ancestors 'none'` | Fait |

## 3. Détection de contacts & abus

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| Détection serveur des coordonnées (numéros, e-mails, liens, obfuscation) | `api/app/Modules/Moderation/ContactDetectorService.php` : normalisation Unicode/homoglyphes/mots-nombres, dictionnaire pondéré, masquage, blocage score ≥ 60, détection multi-messages (`split_phone_bypass`) | Fait |
| Journalisation des alertes + restriction automatique | `ChatController::store` crée `ModerationAlert` ; `restricted_until` = +7 j après 3 alertes/7 j ; `User::isRestricted()` | Fait |
| Anti-rejeu webhooks PSP | `PaymentStateMachine::verifyWebhookSignature` : HMAC-SHA256 + fenêtre timestamp 300 s + `hash_equals` | Fait |
| Idempotence paiements | `payments.idempotency_key` (unique), `handlePspWebhook` idempotent, `lockForUpdate` en transaction | Fait |
| Rate limiting (auth, OTP, chat, paiement) | Middleware `throttle` dans `api/routes/api.php` : register/login/verify-otp `throttle:5,1`, messages `throttle:30,1`, paiements `throttle:10,1` ; test 429 dans `api/tests/Feature/RateLimitTest.php` | Fait |
| Détection avant diffusion temps réel | `ChatController` filtre avant `Message::create` ; le WAF ne voit pas le WebSocket (ADR-0002) | Fait |

## 4. WAF & périmètre réseau

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| WAF ModSecurity OWASP CRS en frontal | `compose.yaml` service `waf` (`owasp/modsecurity-crs:4.25.2-nginx-lts`, ports 80/443, `PARANOIA=1`) | Fait |
| Exclusions WAF ciblées et justifiées | `docker/waf/custom-rules.conf` : désactive 2 règles CRS uniquement sur `/api/v1/missions/*` (apostrophes FR) | Fait |
| Réseaux cloisonnés, DB sans port public | `compose.yaml` : `app` et `data` en `internal: true` ; Postgres/Redis n'exposent aucun port | Fait |
| LiveKit hors WAF mais authentifié par jeton | Service `livekit` sur réseau `edge` ; jetons JWT éphémères `LiveKitTokenService` | Fait |
| Mode WAF `DetectionOnly` J2 → `On` J7 | `MODSEC_RULE_ENGINE=On` dès maintenant ; plan de bascule non encore rejoué | En cours |

## 5. Fichiers, secrets & journalisation

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| Aucun secret en clair dans le code | Secrets via `.env` (`PSP_WEBHOOK_SECRET`, `LIVEKIT_API_SECRET`) ; valeurs par défaut `dev`/`secret` documentées comme dev uniquement | Fait (dev) / À prouver (prod) |
| Scan de secrets en CI | `.github/workflows/ci.yml` job `secrets-scan` (gitleaks) | Fait |
| Scan vulnérabilités conteneurs | Job `container-security` : build image + Trivy CRITICAL/HIGH (`exit-code: 1`) | Fait |
| Preuves/ fichiers privés | Disque `local` Laravel (`storage/app/private`), volume `api_storage`, `Storage::disk('local')->response()` dans `MissionController::proofFile` | Fait |
| Journal d'audit horodaté | `audit_logs` (`AuditLog`), ex. `USER_DATA_ANONYMIZED` dans `AuthController::deleteMe` | Fait |
| Journal comptable append-only | `payment_ledger_entries` : insert-only dans `PaymentStateMachine::transition` | Fait |

## 6. STRIDE (résumé — détail dans `docs/conception/03-architecture-securite.md`)

| Menace | Parade | Statut |
|---|---|---|
| Spoofing (webhooks, appels) | HMAC-SHA256 + timestamp ; JWT LiveKit signé serveur TTL 10 min | Fait |
| Tampering (montants, rejeu) | Montants calculés serveur ; `Idempotency-Key` ; ledger append-only | Fait |
| Repudiation (remise/fonds) | Code de remise haché + OTP intervenant + audit log | Fait |
| Information disclosure | DTO sans coordonnées ; masquage serveur ; disque privé | Fait |
| Denial of service | WAF CRS + rate limiting `throttle` sur auth/OTP/chat/paiements (`api/routes/api.php`) | Fait |
| Elevation of privilege | Checks de rôle inline ; Policies Pest **à prouver** | En cours |

## 7. Données personnelles — Loi togolaise n° 2019-014

| Exigence | Où c'est implémenté | Statut |
|---|---|---|
| Consentement explicite horodaté | `consent_accepted` + `consent_accepted_at` (`AuthController::register`, migration users) | Fait |
| Minimisation & pseudonymat | `pseudonym` unique visible ; `email`/`phone` jamais dans `toPublicArray()` | Fait |
| Finalité limitée | Coordonnées utilisées uniquement auth/vérification/notification (conception §3) | Fait |
| Suppression / anonymisation sur demande | `AuthController::deleteMe` : anonymise email/phone/password + audit log `USER_DATA_ANONYMIZED` | Fait |
| Purge EXIF des photos | Mentionné dans la conception ; pas de code de purge EXIF localisé | À prouver |
| Conservation limitée | Mentionné dans la conception ; pas de politique d'archivage automatisée | À prouver |

## Synthèse

- **Fait** : socle solide (hachage, Sanctum, pseudonymat, validation, modération, WAF, HMAC, idempotence, anonymisation, rate limiting, CSP).
- **En cours** : policies dédiées, bascule WAF `DetectionOnly`→`On` à rejouer.
- **À prouver** : purge EXIF, conservation, TURN LiveKit (aucun bloc `turn:` dans `docker/livekit/livekit.yaml`), secrets de production.
