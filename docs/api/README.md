# Contrat API & collection Bruno

## OpenAPI

`openapi.yaml` — contrat OpenAPI 3.1 complet de l'API v1 (tous les endpoints publics et authentifiés).

- Visualiser : [Swagger Editor](https://editor.swagger.io/) → importer le fichier, ou `npx @redocly/cli preview-docs openapi.yaml`.
- Base URL : `http://localhost/api/v1` (via Nginx/WAF) ou `http://localhost:8000/api/v1` (API directe).

## Collection Bruno

`bruno/` — collection Bruno couvrant les 23 endpoints principaux, exécutable dans l'ordre (`seq`).

### Utilisation

1. Installer [Bruno](https://www.usebruno.com/) puis **Open Collection** → sélectionner le dossier `docs/api/bruno`.
2. Sélectionner l'environnement **`local`** (`environments/local.bru` : `baseUrl=http://localhost`).
3. Exécuter **01-login** : la variable `token` est capturée automatiquement (`vars:post-response`) et injectée dans `Authorization: Bearer {{token}}` des requêtes suivantes.
4. Exécuter la suite dans l'ordre. **23-logout** en dernier (révoque le jeton).

### Comptes de test

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Client | `akouvi@diaspora.test` | `Password123!` |
| Intervenant validé | `koffi@intervenant.test` | `Password123!` |
| Intervenant en attente | `ama@intervenant.test` | `Password123!` |
| Responsable | `afi@relais.test` | `Password123!` |
| Admin | `admin@relais.test` | `Password123!` |

OTP simulé : `123456`.

### Endpoints non couverts par la collection

- `POST /missions/{id}/steps` + `GET .../proof` : upload multipart de preuves photo (à tester via l'interface ou curl).
- `POST /webhooks/psp` : nécessite une signature HMAC-SHA256 valide (simulateur PSP uniquement).
- `DELETE /auth/me` : destructif (anonymisation du compte) — volontairement exclu.
- Back-office complet (intervenants, alertes, litiges) : voir `openapi.yaml`.
