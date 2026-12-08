#!/usr/bin/env bash
# Relais Diaspora — lancement en une commande.
# Usage :  bash scripts/lancement.sh
# Résultat : stack Docker up + base migrée + comptes de démo seedés.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then cp .env.example .env; echo "→ .env créé depuis .env.example"; fi
if [ ! -f api/.env ]; then cp api/.env.example api/.env; echo "→ api/.env créé depuis .env.example"; fi

echo "→ Construction et démarrage des services (api, web, base, livekit, reverb, worker)…"
docker compose up --build -d

echo "→ Migration et seed des comptes de démonstration…"
docker compose exec api php artisan migrate --seed

cat <<'EOF'

✔ Relais Diaspora est lancé.

  Application (PWA)  : http://localhost
  API (via Nginx/WAF) : http://localhost/api/v1
  API (direct)        : http://localhost:8000/api/v1

  Comptes de démonstration (mot de passe : Password123!, OTP : 123456)
    Client        akouvi@diaspora.test
    Intervenant   koffi@intervenant.test  (validé)
    Intervenant   ama@intervenant.test    (en attente)
    Responsable   afi@relais.test
    Admin         admin@relais.test

  Astuce : pour itérer sur le frontend en local, utiliser
  « npm run dev » dans web/ (le service web-builder écrase
  node_modules avec des binaires Linux — le stopper avec
  « docker compose stop web-builder » si besoin).
EOF
