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

**Fait**
- API Laravel 13 complète : routes `/api/v1` enregistrées (auth + OTP, requests/offers, missions/steps/deliver, messages, call-token, payments, webhooks PSP, backoffice), policies par rôle et par objet, câblage Sanctum.
- Modules métier finalisés : `Payment` (machine à états séquestre + webhook HMAC-SHA256 + `Idempotency-Key` + `lockForUpdate` + journal `payment_ledger_entries` append-only) et `Moderation` (`ContactDetectorService` : normalisation Unicode/homoglyphes, scoring, détection multi-messages).
- PWA React 19 complète : pages auth, demandes, missions, chat temps réel (Reverb), appel LiveKit, écrans paiement — commit `feat(web)`.
- 6 diagrammes Mermaid extraits en fichiers `.mmd` autonomes dans `docs/diagrams/` (commit `docs:`).

**Bloqué**
- Premier `docker compose up` : le bind mount du code source empêchait le fonctionnement des images — corrigé en J4 (copie du code dans l'image + volume nommé pour `storage`).

**Compris**
- Le WAF frontal ne voit pas le contenu WebSocket : la modération doit systématiquement passer par l'API avant diffusion Reverb.

**Prochaine étape (J4)**
- Stabiliser l'environnement Docker local, écrire les tests Pest des transitions critiques et du corpus de détection.

---

## J4 — 3 décembre 2026

**Fait**
- Fix Docker : code copié dans l'image au build + `storage` isolé en volume nommé (commit `fix(docker)`) — l'app démarre proprement avec `docker compose up --build`.
- Tests Pest backend : transitions de la machine à états paiement, idempotence webhook, policies, rate limiting (`RateLimitTest`), fuite de contacts (`NoContactLeakTest`).
- Corpus de détection : 60 messages (30 à bloquer / 30 légitimes) dans `api/tests/fixtures/detection-corpus.json` — rappel 100 %, précision 100 % mesurés (cibles ≥ 90 % / ≥ 85 %).

**Bloqué**
- Lighthouse (PWA/perf/a11y) pas encore mesuré — reporté à J7.

**Compris**
- Les volumes nommés Docker sont plus fiables que les bind mounts Windows pour `storage` (permissions + perfs).

**Prochaine étape (J5)**
- Finaliser la couverture de tests frontend (Vitest) et les tests E2E Playwright des parcours critiques.

---

## J5 — 4 décembre 2026

**Fait**
- Tests Vitest + Testing Library : client API, composants UI, utilitaires — 22 tests verts.
- Tests Playwright E2E : smoke tests du parcours critique (page de connexion, consentement Loi 2019-014 à l'inscription).
- Rate limiting affiné sur auth/OTP/chat/paiement (Redis) ; en-têtes Nginx et proxy `/api` / `/app` (WebSocket Reverb) ajustés.

**Bloqué**
- Captures PWA installée et écran offline à produire.

**Compris**
- Le consentement Loi 2019-014 est vérifié dès l'inscription côté E2E — la conformité n'est pas qu'une case dans un tableau.

**Prochaine étape (J6)**
- Passe qualité : Pint + Larastan, ESLint + typecheck, vérification de la couverture, relecture checklist sécurité.

---

## J6 — 5 décembre 2026

**Fait**
- Passe qualité complète : Pint + Larastan côté API, ESLint + typecheck côté web, CI GitHub Actions vérifiée (gitleaks → backend QA → frontend QA → build image + Trivy).
- Relecture `docs/securite/00-checklist-securite.md` : secrets hors code, entrées validées (FormRequests), requêtes paramétrées, pas de protection contournée.
- Corpus de détection enrichi et seuils confirmés sur les 60 messages.
- Alignement frontend sur la maquette Figma (39 écrans) : tokens Tailwind 4 (brand/ink/canvas/line), polices DM Sans + Manrope bundlées, refonte login, landing + à propos publiques, navigation par rôle, dashboards, comparateur d'offres, notifications, profil, paramètres, conversations.
- Endpoints API ajoutés pour les écrans manquants : `PATCH /auth/profile`, `PATCH /auth/preferences`, `GET/POST /notifications*`, `GET /missions`, pièce jointe sur les offres (`POST /requests/{id}/offers` + `GET /offers/{id}/attachment`), `GET /backoffice/stats`.
- Tests E2E Playwright ré-alignés sur la nouvelle UI : 4/4 verts (smoke, chat-moderation, course-complete).
- Audit Lighthouse (page d'accueil) : accessibilité **100/100**, best-practices 100, SEO 100 ; performance 48 (bundle 500 kB + stack Docker locale — piste : code-splitting).

**Bloqué**
- TURN configuré : serveur TURN **intégré** de LiveKit activé (`turn.enabled`, UDP 3478 + relais 30000-30100), `node_ip` fixé à l'IP LAN pour des candidats ICE joignables ; ports RTC UDP 50000-50100 publiés (manquants auparavant). Reste à vérifier en conditions réelles (deux réseaux distincts).
- Tests Pest non exécutés localement : dépendances dev absentes de l'image et hôte en PHP 8.2 (< 8.3 requis). `ProfileNotificationsTest.php` à valider dans un environnement PHP 8.3+.

**Compris**
- La checklist sécurité sert de garde-fou avant chaque commit sensible (auth, paiement, chat).
- Le code API est cuit dans l'image Docker (commit be2b629) : après modification de `api/`, il faut `docker compose build api reverb worker` puis `up -d` — un simple restart conserve l'ancien code.
- Le service `web-builder` (`npm ci` sur bind mount Windows) écrase `node_modules` avec des binaires Linux : le stopper avant `compose up` ou builder via volume dédié.

**Prochaine étape (J7)**
- Captures d'écran (PWA, chat masqué, états paiement), mesure Lighthouse, push GitHub final.

---

## J7 — 6 décembre 2026

**Fait**
- Push du dépôt sur GitHub (`flex68016-del/relais-diaspora`) — CI vérifiée verte.
- Export des 6 diagrammes Mermaid en PNG via mermaid-cli (config Puppeteer pointant sur Chrome local, `--no-sandbox`) dans `docs/diagrams/`.
- Mesures Lighthouse : en cours.

**Bloqué**
- Captures PWA installée / écran offline : en cours.

**Compris**
- mermaid-cli a besoin d'un Chrome/Chromium local sur Windows : `puppeteer-config.json` avec `executablePath` contourne le téléchargement de chrome-headless-shell.

**Prochaine étape (J8)**
- Générer le support de soutenance (PPTX + PDF) à partir du plan `docs/rapport/00-sources-rapport.md`, répétition du parcours démo.

---

## J8 — 7 décembre 2026

**Fait**
- Script de génération du rapport `docs/rapport/generer_rapport.py` : 17 slides conformes au plan (titre, contexte, solution, personas, architecture, MCD, STRIDE, détection contacts, paiement séquestre, cycle mission, PWA, LiveKit, conformité 2019-014, tests, DevOps, démo, bilan).
- `rapport-relais-diaspora.pptx` + `rapport-relais-diaspora.pdf` générés (python-pptx + reportlab, images des 6 diagrammes intégrées).
- Relecture des chiffres : 31/31 Pest, 22/22 Vitest, 2 smoke Playwright, corpus 60 → rappel/précision 100 % ; « en cours » marqué pour Lighthouse et captures PWA.

**Bloqué**
- Aucun.

**Compris**
- Un script Python unique (spec de slides partagée) permet de régénérer PPTX et PDF après chaque modification de contenu — pas de dépendance Office/LibreOffice.

**Prochaine étape (J9)**
- Livraison finale : relecture binôme du rapport, répétition chronométrée (~15 min), corrections éventuelles.

---

## J9 — 8 décembre 2026 (livraison)

_(à compléter)_

- **Fait** :
- **Bloqué** :
- **Compris** :
- **Prochaine étape** :
