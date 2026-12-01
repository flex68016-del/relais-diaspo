# ADR-0001: Monolithe modulaire Laravel 13 avec moteur unifié de demandes

**Date**: 2026-11-30
**Status**: accepted
**Deciders**: Binôme Relais Diaspora

## Context
Le projet doit être livré en 8 jours avec 4 types de demandes (`course`, `service`, `maison`, `construction`), du temps réel (Reverb), des files (Redis), des paiements et une modération stricte, tout en respectant une séparation claire des couches (Présentation, Cas d'usage, Domaine, Infrastructure).

## Decision
Nous adoptons un **monolithe modulaire** dans Laravel 13 (`app/Modules/{Identity,Requests,Messaging,Moderation,Calls,Payment}`) et un **moteur unifié de demandes** (`service_requests` avec un champ `type` et un champ JSONB `payload` validé par type).

## Alternatives Considered
### Alternative 1: Microservices séparés
- **Pros**: Isolation forte par service.
- **Cons**: Complexité réseau, duplication des migrations et lenteur de livraison en 8 jours.
- **Why not**: Hors périmètre et risqué pour un sprint de 8 jours.

### Alternative 2: 4 tables distinctes pour les demandes
- **Pros**: Colonnes SQL typées par métier.
- **Cons**: Duplication des contrôleurs, des offres, du suivi et des paiements.
- **Why not**: Le CDC recommande explicitement un seul moteur de demandes pour tenir le délai.

## Consequences
### Positive
- Un seul pipeline pour offres, missions, étapes, chat, appels et paiements.
- Frontières de modules claires et testables indépendamment avec Pest.
### Negative
- Les règles spécifiques à chaque type doivent être validées dans des FormRequests/ValueObjects dédiés.
### Risks
- Couplage involontaire entre modules : mitigé par des interfaces de service et Larastan.
