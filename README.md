# Relais Diaspora

> Application web progressive (PWA) et API Laravel 13 pour commander, suivre et payer à distance des courses et des services au pays, **sans jamais échanger ses contacts personnels**.

## Fonctionnalités

- **Client** : publie des demandes (courses, services, maison, construction), compare les offres avec pièces jointes (devis/candidature), suit la mission en chronologie, valide la remise par code OTP et paie en séquestre.
- **Intervenant** : explore les demandes, propose des offres avec pièces jointes, déclare les étapes avec photo de preuve, participe aux appels audio anonymes.
- **Messagerie** : chat par mission avec masquage automatique des coordonnées (téléphone, e-mail, liens) et alertes de modération.
- **Appels audio** : LiveKit (WebRTC) avec serveur TURN intégré pour relayer le média et masquer les IP.
- **Back-office** : validation des intervenants, modération des signalements, litiges, statistiques.
- **PWA** : installable, page hors-ligne, cache des assets, notifications in-app.

## Lancement en une commande

```bash
bash scripts/lancement.sh
```

Le script copie les `.env` si absents, construit et démarre toute la stack Docker (`docker compose up --build -d`), puis exécute `migrate --seed` pour créer les comptes de démonstration.

Équivalent manuel :

```bash
cp .env.example .env && cp api/.env.example api/.env
docker compose up --build -d
docker compose exec api php artisan migrate --seed
```

La plateforme est accessible sur `http://localhost` (via le WAF ModSecurity OWASP CRS -> Nginx -> PWA React + API `/api/v1`).

> **Astuce rebuild** : le code API est compilé dans l'image (`api/`, `reverb`, `worker`). Après modification du backend :
> ```bash
> docker compose build api reverb worker && docker compose up -d
> ```
> Le service `web-builder` (`npm ci` sur le bind mount `./web`) écrase `node_modules` avec des binaires Linux — le stopper (`docker compose stop web-builder`) ou utiliser `npm run dev` en local pour itérer.

## Comptes de démonstration

| Rôle | E-mail | Mot de passe | Pseudonyme |
|---|---|---|---|
| **Client (Diaspora)** | `akouvi@diaspora.test` | `Password123!` | `Akouvi-MTL` |
| **Intervenant (Validé)** | `koffi@intervenant.test` | `Password123!` | `Koffi-Lome` |
| **Intervenant (En attente)** | `ama@intervenant.test` | `Password123!` | `Ama-Services` |
| **Responsable** | `afi@relais.test` | `Password123!` | `Responsable-Afi` |
| **Administrateur** | `admin@relais.test` | `Password123!` | `Admin-Komi` |

> **Code OTP simulé en développement :** `123456`

## Développement front

```bash
cd web
npm ci
npm run dev   # http://localhost:5173, proxy /api + /app (Reverb) vers http://localhost
```

## Ports exposés

| Port | Service |
|---|---|
| 80 | WAF ModSecurity -> Nginx (app + API) |
| 7880 / 7881 | LiveKit signalisation / RTC TCP |
| 3478 (TCP+UDP) | LiveKit TURN (serveur intégré) |
| 30000-30100/udp | Plage de relais TURN |
| 50000-50100/udp | Plage média RTC LiveKit |

## Architecture & Documentation

- [Dossier de conception (MCD/MLD, Personas, User Stories)](docs/conception/01-dossier-conception.md)
- [Diagrammes d'états et de séquence](docs/conception/02-diagrammes-comportement.md)
- [Architecture système, STRIDE & Loi 2019-014](docs/conception/03-architecture-securite.md)
- [Décisions d'architecture (ADR)](docs/adr/README.md)
- [Contrat OpenAPI 3.1](docs/api/openapi.yaml) & [Collection Bruno (23 requêtes)](docs/api/bruno/bruno.json) — [mode d'emploi](docs/api/README.md)
- [Guide utilisateur & script démo](docs/guide-utilisateur.md)

## Tests & Qualité

```bash
# Back-end (Pint, Larastan, Pest)
cd api && ./vendor/bin/pint --test && ./vendor/bin/phpstan analyse && ./vendor/bin/pest

# Front-end (ESLint, TypeScript, Vitest, Build PWA)
cd web && npm run lint && npm run typecheck && npm run test && npm run build

# E2E Playwright (necessite le stack Docker + `npm run dev` dans web/)
cd web && npx playwright test
```

> Les tests Pest tournent en CI (GitHub Actions, PHP 8.4 + Postgres + Redis) — voir `.github/workflows/ci.yml`.
