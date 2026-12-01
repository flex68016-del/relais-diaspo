# Fiche de veille · J1 — Paiement séquestre : double confirmation, idempotence, HMAC

**Sujet** : Fiabiliser un flux de paiement « séquestre » côté serveur sans PSP réel.
**Date** : 30 novembre 2026.
**Sources** : documentation Laravel (Sanctum, Eloquent, DB transactions), OWASP Cheat Sheet « REST Security » / bonnes pratiques webhooks, Stripe « Webhook best practices » (référence de fait pour la signature HMAC + timestamp + anti-rejeu).

## Points clés

- **Machine à états explicite** : un booléen `is_paid` ne peut pas représenter `SEQUESTRE`, `ATTENTE_CONFIRMATION`, `LITIGE`, `REMBOURSE`. Chaque transition est une transition autorisée dans une table (`TRANSITIONS`), jamais un `update` libre. Une transition interdite lève une `DomainException`.
- **Verrou pessimiste + transaction** : `Payment::lockForUpdate()` dans `DB::transaction()` garantit qu'un double clic ou deux webhooks simultanés ne créent pas de double transition ni de double écriture comptable.
- **Idempotence par clé unique** : la `Idempotency-Key` du client est stockée avec contrainte `UNIQUE` ; un retry réseau renvoie le résultat existant au lieu de recréer un paiement. Côté webhook, `handlePspWebhook()` est idempotent : un événement `succeeded` reçu alors que le paiement est déjà `SEQUESTRE` est ignoré.
- **Signature HMAC-SHA256 + timestamp** : le webhook PSP est vérifié par `hash_hmac('sha256', "{timestamp}.{body}", $secret)` comparé avec `hash_equals` (temps constant, pas de fuite par timing) et rejeté si `|now - timestamp| > 300 s` (anti-rejeu). Jamais de comparaison `==` sur des secrets.
- **Journal append-only** : `payment_ledger_entries` n'est jamais mis à jour ni supprimé ; chaque transition ajoute une ligne (`PSP_REQUESTED`, `FUNDS_ESCROWED`, `INTERVENANT_CONFIRMED`, `DISPUTE_*`). C'est la preuve comptable en cas de litige.
- **Montants entiers** : XOF n'a pas de centimes → `integer` partout, calculs côté serveur uniquement, jamais le montant envoyé par le client.
- **Double confirmation** : le client valide la remise (code à usage unique haché `delivery_code_hash`), puis l'intervenant confirme la réception par OTP (`confirmation_otp_hash`) — deux acteurs, deux preuves, zéro repudiation.

## Application au projet

- Implémenté dans `api/app/Modules/Payment/PaymentStateMachine.php` (transitions, `lockForUpdate`, `verifyWebhookSignature`, `handlePspWebhook`, `confirmByIntervenant`, `openDispute`, `resolveDispute`).
- Persistance : `api/app/Models/Payment.php` (`idempotency_key`, `psp_reference`, `confirmation_otp_hash` masqué) et migration `2026_11_30_000002_create_relais_core_tables.php` (`payment_ledger_entries`, `disputes`).
- Déclenchement du versement : `api/app/Http/Controllers/Api/V1/MissionController.php::deliver()`.
- Décision tracée : `docs/adr/0003-paiement-sequestre-double-confirmation.md`.
- Reste à prouver : tests Pest des transitions et de l'idempotence webhook (prévu J3+).
