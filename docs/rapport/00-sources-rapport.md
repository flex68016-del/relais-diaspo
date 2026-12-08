# Plan du rapport final · Relais Diaspora

> Document source pour la génération du support de soutenance (PowerPoint → PDF).
> Chaque slide : titre, points clés à l'écran, et schéma/diagramme à insérer (référence aux fichiers `docs/` existants).
> Public : jury Simplon + encadrants. Durée cible : ~15 min de présentation.

---

## Slide 1 — Titre

- **Titre** : Relais Diaspora — Commander, suivre et payer à distance, sans jamais échanger ses contacts.
- **Sous-titre** : Projet de fin d'études · Simplon · PWA React + API Laravel 13 · 8 jours, binôme.
- **Visuel** : capture d'écran de la PWA (à produire en J8).

## Slide 2 — Contexte & problématique

- **Points clés** :
  - La diaspora togolaise finance des services au pays (courses, gardiennage, travaux) via des proches, sans garantie ni historique.
  - **Chiffres** : transferts de fonds vers le Togo ≈ **405,8 Md FCFA en 2024** (BCEAO) — un flux massif qui contourne les plateformes formelles.
  - Problèmes : dépendance aux proches, absence de séquestre, exposition des numéros personnels, litiges sans arbitre.
- **Schéma** : aucun — données chiffrées + citation de la problématique (rédiger les sources BCEAO en note de bas de page).

## Slide 3 — Solution : une plateforme de confiance

- **Points clés** :
  - Un moteur unifié de demandes : `course`, `service`, `maison`, `construction`.
  - Promesse n°1 : **jamais d'échange de contacts** — pseudonymes + détection/modération côté serveur.
  - Promesse n°2 : **paiement en séquestre à double confirmation** — l'argent ne part qu'après remise validée puis confirmée.
  - Promesse n°3 : suivi horodaté avec preuves, chat filtré, appel audio anonyme, usage hors connexion.
  - Vitrine publique (landing, à propos) + espace membre : profil public, préférences, notifications, conversations.
- **Schéma** : schéma « avant / après » (flux informel vs plateforme) — à dessiner (source de conception : `docs/conception/01-dossier-conception.md` §2).

## Slide 4 — Personas & parcours clés

- **Points clés** : 4 personas (Akouvi/client diaspora, Koffi/intervenant, Afi/responsable, Komi/admin) ; user stories MoSCoW US-01→US-10 ; parcours démo : publier en <3 min → offre → mission → remise par code → paiement séquestre.
- **Schéma** : tableau personas (reproduire `docs/conception/01-dossier-conception.md` §1) ou captures d'écran des écrans clés.

## Slide 5 — Architecture système

- **Points clés** : PWA React 19 + Vite (Workbox) → WAF ModSecurity OWASP CRS 4.25 → Nginx → API Laravel 13 (PHP 8.4-FPM) + Reverb (WebSocket) + worker Redis ; LiveKit sur le réseau edge ; PostgreSQL 18 + Redis 7 sur réseau `data` **interne sans port publié**.
- **Schéma** : **insérer le flowchart `docs/diagrams/06-architecture-reseau.mmd`** (architecture réseau cloisonnée) — l'exporter en image PNG/SVG pour le PPT.

## Slide 6 — Modélisation MCD / MLD

- **Points clés** : 12 tables ; moteur unifié `service_requests` (type + payload JSON) ; `missions` 1:1 avec `requests` ; `payments` + `payment_ledger_entries` append-only ; `moderation_alerts` ; `audit_logs`.
- **Schéma** : **insérer le MCD `docs/diagrams/01-mcd-donnees.mmd`** (export PNG). Mentionner l'alternative « 4 tables distinctes » écartée (ADR-0001).

## Slide 7 — Sécurité : STRIDE & analyse des menaces

- **Points clés** : tableau STRIDE complet (Spoofing→HMAC/JWT, Tampering→idempotence, Repudiation→code de remise+OTP, Disclosure→DTO sans contacts, DoS→WAF+rate limit, EoP→policies) ; secrets hors code, gitleaks + Trivy en CI.
- **Schéma** : **reproduire le tableau STRIDE de `docs/conception/03-architecture-securite.md` §2** (version condensée, 6 lignes).

## Slide 8 — Détection des contacts : comment on garantit « zéro échange »

- **Points clés** : chaîne normalisation Unicode/homoglyphes/mots-nombres FR-EN → règles regex + dictionnaire pondéré → score → masquage/blocage (seuil 60) → alerte responsable → restriction auto après 3 récidives/7 j ; détection multi-messages (`split_phone_bypass`) ; métriques cible **rappel ≥ 90 % / précision ≥ 85 %** sur corpus de 60 messages ; tout passe par l'API avant diffusion Reverb (le WAF ne voit pas le WS).
- **Schéma** : **schéma de la chaîne de détection** à dessiner (source : `docs/adr/0002-detection-contacts-serveur-hybride.md`) + capture d'un message masqué `[numéro masqué]` + résultat des tests métriques (rappel/précision mesurés — J6+).

## Slide 9 — Paiement séquestre à double confirmation

- **Points clés** : machine à états `INITIE → ATTENTE_FONDS → SEQUESTRE → VERSEMENT_ENVOYE → ATTENTE_CONFIRMATION → CLOTURE` (+ `LITIGE`, `REMBOURSE`) ; webhook PSP signé HMAC-SHA256 + timestamp 300 s + `hash_equals` ; `Idempotency-Key` unique ; `lockForUpdate` ; journal `payment_ledger_entries` append-only ; litiges tranchés par le responsable (délai 72 h) ; montants entiers FCFA.
- **Schéma** : **insérer les 2 diagrammes `docs/diagrams/03-paiement-sequestre.mmd` (stateDiagram paiement) et `04-sequence-paiement-webhook.mmd` (sequenceDiagram webhook)** + photo du reçu `REC-XXXXXX`.

## Slide 10 — Cycle de vie d'une mission

- **Points clés** : états `assigned → in_progress → proof_submitted → on_the_way → delivered → confirmed` ; le client valide la remise par **code à usage unique haché** ; étapes horodatées avec preuves photo/reçu sur disque privé.
- **Schéma** : **insérer le cycle de vie mission `docs/diagrams/02-cycle-vie-mission.mmd`**.

## Slide 11 — PWA : installable, offline, accessible

- **Points clés** : manifest `standalone` + icônes 192/512 + `lang: fr` ; Workbox precache + runtime `NetworkFirst` (timeout 4 s, cache 7 j) sur `/api/v1/requests` et `/missions` ; IndexedDB (`idb`) pour lecture offline réelle ; React Query pour la synchro ; installable « Ajouter à l'écran d'accueil » ; pages publiques (landing, à propos) et espace membre (tableau de bord, profil, paramètres, notifications, conversations) ; offres avec pièce jointe ; statistiques back-office.
- **Schéma** : captures PWA installée + écran offline (« données en cache ») ; éventuellement schéma Workbox (precaching vs runtime caching) à dessiner.

## Slide 12 — Appels audio anonymes (LiveKit / WebRTC)
- **Points clés** : salle `mission-{id}` ; jeton JWT HS256 TTL 10 min, `identity = pseudonyme`, `canPublishData: false` ; vérification `MissionPolicy` avant émission ; **TURN intégré activé** (`livekit.yaml` + ports RTC publiés) ; aucun enregistrement ; HTTPS requis pour le micro ; `Permissions-Policy microphone=(self)`.
- **Schéma** : **insérer le sequenceDiagram appel `docs/diagrams/05-sequence-appel-livekit.mmd`** + config `docker/livekit/livekit.yaml` en encadré.

## Slide 13 — Conformité loi togolaise n° 2019-014

- **Points clés** : consentement horodaté à l'inscription ; minimisation (pseudonyme seul visible) ; finalité limitée ; droit à l'anonymisation (`DELETE /auth/me` → `USER_DATA_ANONYMIZED`) ; honnêteté : purge EXIF et politique de conservation = points restants à documenter.
- **Schéma** : tableau exigence → implémentation (reproduire `docs/conception/03-architecture-securite.md` §3).

## Slide 14 — Tests & qualité

- **Points clés** : Pest **39/39** (220 assertions : transitions paiement, idempotence webhook, détection contacts corpus 60, policies, profil/notifications/offres) ; Vitest **23/23** ; Playwright **4/4** (2 parcours CDC : course complète, message avec contact bloqué) ; ESLint + tsc + Pint + PHPStan **0 erreur** ; Lighthouse accessibilité **100** ; corpus détection : rappel/précision **100 %**.
- **Schéma** : tableau « outil → ce qui est vérifié » + captures Lighthouse + résumé Pest/Vitest/Playwright (chiffres réels ci-dessus).

## Slide 15 — DevOps : Docker, CI/CD, WAF

- **Points clés** : `compose.yaml` 8 services, 3 réseaux cloisonnés (`edge`/`app`/`data` internal) ; seuls WAF (80/443) et LiveKit publient des ports ; healthchecks ; **lancement en une commande** `scripts/lancement.sh` ; contrat OpenAPI + collection Bruno 23 requêtes ; CI GitHub Actions : gitleaks → backend QA (Pint/Larastan/Pest sur services Postgres+Redis) → frontend QA (ESLint/tsc/Vitest/build) → build image + **Trivy** (CRITICAL/HIGH bloquants) ; WAF ModSecurity CRS 4.25 paranoia 1 avec exclusions justifiées ; rate limiting + CSP.
- **Schéma** : **insérer le flowchart `docs/conception/03-architecture-securite.md` §1** (si non déjà en slide 5, ici montrer le pipeline CI en schéma) + capture GitHub Actions verte.

## Slide 16 — Démonstration live (optionnel, 3 min)

- **Points clés** : parcours scripted : login `akouvi@diaspora.test` → publier demande → login `koffi@intervenant.test` → offre → acceptation → étapes → code de remise → séquestre → confirmation → reçu ; + tentative d'envoi d'un numéro dans le chat (masqué en direct).
- **Schéma** : plan de démo (étapes numérotées) — source : `docs/guide-utilisateur.md`.

## Slide 17 — Bilan, limites & perspectives

- **Points clés — limites assumées** : PSP simulé (pas de paiement réel) ; OTP simulé ; TURN LiveKit en mode dev (credentials de production à fournir) ; purge EXIF et politique de conservation à finaliser ; pas d'application mobile native ; corpus de détection à enrichir.
- **Points clés — perspectives** : app mobile native (React Native/Flutter ou TWA), intégration PSP réelle (FedaPay/Flutterwave), TURN production, push notifications, multilingue.
- **Schéma** : roadmap (J8 → post-projet) en timeline simple.

---

### Notes de production pour le PPT

1. **Exports Mermaid** : les 6 diagrammes sont disponibles en fichiers autonomes dans `docs/diagrams/*.mmd` (sources canoniques) et inline dans `docs/conception/` ; les exporter en PNG/SVG via mermaid-cli (`mmdc -i docs/diagrams/01-mcd-donnees.mmd -o docs/diagrams/01-mcd-donnees.png`) ou capture du rendu GitHub.
2. **Données chiffrées** : vérifier la source exacte des 405,8 Md FCFA (rapport BCEAO sur les transferts de fonds 2024) avant impression — citer la page.
3. **Métriques réelles** : remplacer les cibles (rappel ≥ 90 %, précision ≥ 85 %) par les valeurs mesurées sur le corpus de 60 messages ; idem pour les scores Lighthouse et la couverture Pest.
4. **Captures à produire en J7-J8** : PWA installée, chat masqué, états paiement, appel LiveKit, CI verte, rapport Lighthouse.
5. **Cohérence** : les noms de comptes de démo (`akouvi@`, `koffi@`, `ama@`, `afi@`, `admin@` + `Password123!`, OTP `123456`) sont ceux du README racine — ne pas les modifier.
