# Journal de bord · Relais Diaspora

> Projet de fin d'études Simplon — PWA + API Laravel 13, binôme, 8 jours (30 nov. → 8 déc. 2026).
> Format : **Date · Jour · Fait / Bloqué / Compris / Prochaine étape**.

---

## J1 — 30 novembre 2026

**Fait**
- Cadrage du projet : personas (client diaspora, intervenant local, responsable, admin), user stories priorisées MoSCoW (US-01 à US-10) dans `docs/conception/01-dossier-conception.md`.
- Modélisation MCD/MLD complète (12 tables : users, intervenant_profiles, service_requests, offers, missions, mission_steps, messages, moderation_alerts, payments, payment_ledger_entries, disputes, audit_logs) — voir le schéma Mermaid du dossier de conception.
- Diagrammes de comportement : cycle de vie mission, machine à états paiement séquestre, séquences paiement/webhook HMAC et appel LiveKit (`docs/conception/02-diagrammes-comportement.md`).
- Architecture réseau cloisonnée en 3 réseaux Docker (`edge`, `app` interne, `data` interne) + analyse STRIDE + checklist conformité loi 2019-014 (`docs/conception/03-architecture-securite.md`).
- 4 ADR rédigées et acceptées : monolithe modulaire Laravel 13 + moteur unifié de demandes, détection de contacts serveur hybride, paiement séquestre double confirmation, LiveKit TURN anonymisé (`docs/adr/`).
- Contrat OpenAPI 3.1 rédigé (`docs/api/openapi.yaml`) + collection Bruno de démarrage (`docs/api/bruno/`).

**Bloqué**
- Aucune donnée mobile réelle sur la connectivité Togo : on part sur des hypothèses (réseau instable → offline-first) à valider.

**Compris**
- Le cœur du CDC n'est pas « une marketplace » mais la **confiance** : jamais de contact direct, argent bloqué jusqu'à double confirmation, traçabilité horodatée.
- La détection de contacts doit être côté serveur et déterministe (pas de LLM externe, interdit par le CDC).

**Prochaine étape (J2)**
- Poser le socle technique : `compose.yaml` (WAF ModSecurity CRS + Nginx + API PHP-FPM + Reverb + worker + PostgreSQL + Redis + LiveKit), CI GitHub Actions, migrations et début des contrôleurs API / PWA.

---

## J2 — 1er décembre 2026

**Fait**
- `compose.yaml` finalisé : 3 réseaux (`edge`, `app` et `data` marqués `internal: true`), seuls WAF (ports 80/443) et LiveKit (7880-7882) publient des ports ; healthchecks sur Nginx, API, Postgres et Redis.
- WAF ModSecurity OWASP CRS `4.25.2-nginx-lts` en frontal (`MODSEC_RULE_ENGINE=On`, paranoia 1) + exclusions ciblées justifiées pour le chat français dans `docker/waf/custom-rules.conf`.
- CI GitHub Actions (`.github/workflows/ci.yml`) : scan gitleaks, backend QA (Pint + Larastan + Pest sur PHP 8.4 / Postgres 18 / Redis 7), frontend QA (ESLint + typecheck + Vitest + build PWA), build image Docker + scan Trivy (CRITICAL/HIGH).
- API Laravel 13 : migrations du socle (`users` étendu : pseudonym, role, otp, consentement, restriction ; 11 tables métier), modèles Eloquent, contrôleurs `Auth`, `Request`, `Mission`, `Chat`, modules `Payment` (machine à états + HMAC webhook) et `Moderation` (`ContactDetectorService` : normalisation, scoring, multi-messages), `Calls` (`LiveKitTokenService` JWT HS256 pseudonymisé).
- PWA React 19 + Vite : manifest installable (icônes 192/512, `display: standalone`, `lang: fr`), Workbox via `vite-plugin-pwa` (NetworkFirst sur `/api/v1/requests` et `/api/v1/missions`, cache 7 jours), cache IndexedDB (`web/src/offline/db.ts`) pour le hors-connexion.
- Nginx : en-têtes sécurité (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy microphone=(self)`), proxy `/api` vers PHP-FPM et `/app` vers Reverb (WebSocket).
- README racine : lancement `docker compose up --build`, comptes de démo, liens docs.

**Bloqué**
- Le routage `/api/v1` n'est pas encore enregistré dans `bootstrap/app.php` : les contrôleurs existent mais ne répondent pas encore — à faire en J3.
- Le front est encore un squelette (types + client API + offline) : pages et écrans à construire.

**Compris**
- Le WAF ne voit pas le contenu WebSocket : toute la modération doit passer par l'API avant diffusion Reverb (confirmé ADR-0002).
- `networkTimeoutSeconds: 4` de Workbox doit rester court pour ne pas bloquer l'utilisateur sur une connexion lente.

**Prochaine étape (J3)**
- Enregistrer les routes API v1 (auth + OTP, requests/offers, missions/steps/deliver, messages, call-token, payments, webhooks, backoffice), câbler Sanctum + policies, puis écrire les tests Pest des transitions critiques.

---

## J3 — 2 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J4 — 3 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J5 — 4 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J6 — 5 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J7 — 6 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J8 — 7 décembre 2026

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :

## J9 — 8 décembre 2026 (livraison)

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :
