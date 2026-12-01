# ADR-0003: Paiement séquestre par machine à états, journal append-only et webhooks HMAC

**Date**: 2026-11-30
**Status**: accepted
**Deciders**: Binôme Relais Diaspora

## Context
Les paiements en FCFA (XOF) doivent rester bloqués en séquestre jusqu'à la remise validée par le client puis confirmée par l'intervenant (double confirmation), avec gestion des litiges et sans aucun double effet lors de doubles clics ou de rejeux de webhooks.

## Decision
Nous implémentons une machine à états stricte côté serveur (`INITIE` -> `ATTENTE_FONDS` -> `SEQUESTRE` -> `VERSEMENT_ENVOYE` -> `ATTENTE_CONFIRMATION` -> `CLOTURE`, plus `LITIGE` et `REMBOURSE`), des montants entiers en FCFA, une clé `Idempotency-Key` unique, des webhooks signés HMAC-SHA256 avec fenêtre d'horodatage, et un journal comptable `payment_ledger_entries` en ajout seul (append-only).

## Alternatives Considered
### Alternative 1: Simple booléen `is_paid` sur la mission
- **Pros**: Très simple.
- **Cons**: Impossible de tracer le séquestre, les rejets, l'attente de confirmation ou les litiges.
- **Why not**: Ne respecte pas la machine à états imposée.

## Consequences
### Positive
- Traçabilité financière complète et idempotence prouvée par tests Pest.
### Negative
- Plus de transitions à tester unitairement.
### Risks
- Désynchronisation si un webhook arrive en retard : mitigé par vérification d'état courant avant transition.
