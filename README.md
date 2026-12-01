# Relais Diaspora

> Application web progressive (PWA) et API Laravel 13 pour commander, suivre et payer à distance des courses et des services au pays, **sans jamais échanger ses contacts personnels**.

## Lancement en une commande

```bash
cp .env.example .env && cp api/.env.example api/.env && docker compose up --build -d
```

Puis initialiser la base et les comptes de démonstration :

```bash
docker compose exec api php artisan migrate --seed
```

La plateforme est accessible sur `http://localhost` (via le WAF ModSecurity OWASP CRS -> Nginx -> PWA React + API `/api/v1`).

## Comptes de démonstration

| Rôle | E-mail | Mot de passe | Pseudonyme |
|---|---|---|---|
| **Client (Diaspora)** | `akouvi@diaspora.test` | `Password123!` | `Akouvi-MTL` |
| **Intervenant (Validé)** | `koffi@intervenant.test` | `Password123!` | `Koffi-Lome` |
| **Intervenant (En attente)** | `ama@intervenant.test` | `Password123!` | `Ama-Services` |
| **Responsable** | `afi@relais.test` | `Password123!` | `Responsable-Afi` |
| **Administrateur** | `admin@relais.test` | `Password123!` | `Admin-Komi` |

> **Code OTP simulé en développement :** `123456`

## Architecture & Documentation

- [Dossier de conception (MCD/MLD, Personas, User Stories)](docs/conception/01-dossier-conception.md)
- [Diagrammes d'états et de séquence](docs/conception/02-diagrammes-comportement.md)
- [Architecture système, STRIDE & Loi 2019-014](docs/conception/03-architecture-securite.md)
- [Décisions d'architecture (ADR)](docs/adr/README.md)
- [Contrat OpenAPI 3.1](docs/api/openapi.yaml) & [Collection Bruno](docs/api/bruno/bruno.json)
- [Guide utilisateur & script démo](docs/guide-utilisateur.md)

## Tests & Qualité

```bash
# Back-end (Pint, Larastan, Pest)
cd api && ./vendor/bin/pint --test && ./vendor/bin/phpstan analyse && ./vendor/bin/pest

# Front-end (ESLint, TypeScript, Vitest, Build PWA)
cd web && npm run lint && npm run typecheck && npm run test && npm run build
```
