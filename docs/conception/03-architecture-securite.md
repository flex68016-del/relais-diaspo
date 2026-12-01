# Architecture Système, Sécurité & Conformité · Relais Diaspora

## 1. Architecture Réseau Cloisonnée (Docker Compose)

> Source Mermaid : [`docs/diagrams/06-architecture-reseau.mmd`](../diagrams/06-architecture-reseau.mmd)

```mermaid
flowchart TB
    Client["PWA React 19 (HTTPS / Offline)"] --> WAF
    subgraph Edge["Réseau EDGE (ports publiés uniquement ici)"]
        WAF["WAF ModSecurity + OWASP CRS 4.25.2-nginx-lts"]
        LK["LiveKit Server (WebRTC / TURN, hors WAF)"]
    end
    WAF --> Nginx["Nginx Reverse Proxy"]
    subgraph App["Réseau APP (privé)"]
        Nginx --> API["API Laravel 13 (PHP 8.4)"]
        Nginx --> Reverb["Laravel Reverb (WebSocket)"]
        API --> Worker["Queue Worker (Redis)"]
        API --> PSP["Simulateur PSP"]
    end
    subgraph Data["Réseau DATA (internal: true, aucun port publié)"]
        API --> PG["PostgreSQL 18"]
        API --> Redis["Redis 7"]
        Worker --> PG
        Worker --> Redis
    end
```

## 2. Analyse des Menaces (STRIDE)

| Menace | Cible | Scénario d'attaque | Parade implémentée |
|---|---|---|---|
| **S**poofing | Auth / Webhooks | Usurpation d'un webhook PSP ou d'un jeton d'appel | Signature HMAC-SHA256 + timestamp ($\le 5$ min) sur `/webhooks/psp` ; JWT LiveKit signé côté serveur (TTL 10 min). |
| **T**ampering | Paiement / Chat | Modification du montant ou rejeu d'un webhook | Montants entiers FCFA calculés côté serveur ; clé `Idempotency-Key` ; journal `payment_ledger_entries` append-only. |
| **R**epudiation | Remise / Litige | L'intervenant nie avoir reçu les fonds ou le client nie la livraison | Code de remise à usage unique haché + OTP de confirmation intervenant + journal d'audit horodaté. |
| **I**nformation Disclosure | Contacts / Photos | Fuite du numéro/e-mail ou accès direct aux photos | DTO stricts sans `email`/`phone` ; détection serveur avant diffusion ; disque privé Laravel servi via route signée/contrôlée ; suppression EXIF. |
| **D**enial of Service | Login / Chat / OTP | Brute-force OTP ou flood de messages | Rate limiting Redis (`throttle:auth`, `throttle:chat`, `throttle:payment`) + WAF OWASP CRS devant Nginx. |
| **E**levation of Privilege | API / Back-office | Un client tente de valider un intervenant ou une autre mission | Laravel Policies par rôle et par objet (`MissionPolicy`, `PaymentPolicy`, `BackofficePolicy`) testées par Pest. |

## 3. Conformité Loi Togolaise n° 2019-014 (Protection des données personnelles)

- **Consentement explicite** : Case à cocher horodatée lors de l'inscription et bannière d'avertissement avant le premier message dans le chat.
- **Finalité limitée** : Les coordonnées (`email`, `phone`, pièce d'identité fictive) servent uniquement à l'authentification, la vérification par le responsable et les notifications système.
- **Minimisation & Masquage** : Seul le `pseudonym` est affiché aux autres utilisateurs ; les métadonnées EXIF des photos uploadées sont purgées.
- **Durée de conservation & Suppression** : Données de mission archivées ; endpoint `DELETE /api/v1/auth/me` permettant l'anonymisation/suppression des données personnelles sur demande.

## 4. Liste de Contrôle Sécurité

- [x] Mots de passe hachés (`bcrypt`/`argon2id`), jetons Sanctum révocables.
- [x] Validation serveur stricte (FormRequests) + en-têtes sécurité (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP).
- [x] Limitation de débit sur auth, OTP, chat et paiement.
- [x] WAF ModSecurity OWASP CRS 4.25 en frontal (`DetectionOnly` J2 -> `On` paranoia level 1 J7).
- [x] Analyse statique Larastan + Pint + ESLint + gitleaks + Trivy dans GitHub Actions.
