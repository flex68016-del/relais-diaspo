# ADR-0004: Appels audio anonymes via LiveKit auto-hébergé et jetons pseudonymisés

**Date**: 2026-11-30
**Status**: accepted
**Deciders**: Binôme Relais Diaspora

## Context
Les participants d'une mission doivent pouvoir s'appeler en audio depuis la PWA sans connaître leurs numéros de téléphone, sans exposer leur identité réelle ni leurs adresses IP, et sans enregistrement.

## Decision
Un conteneur LiveKit auto-hébergé (dans le réseau `edge`, hors WAF) gère les salles audio `mission-{id}`. L'API Laravel délivre un jeton JWT éphémère (TTL 10 min) aux seuls participants vérifiés par `MissionPolicy`, avec `identity = user.pseudonym` et un relais TURN configuré pour masquer les IP.

## Alternatives Considered
### Alternative 1: WebRTC peer-to-peer pur avec serveur STUN uniquement
- **Pros**: Moins de conteneurs.
- **Cons**: Expose les adresses IP publiques des deux pairs et échoue derrière des NAT symétriques.
- **Why not**: Le CDC impose LiveKit et le masquage des adresses IP via TURN.

## Consequences
### Positive
- Anonymat complet (pseudonyme + TURN), aucun enregistrement, intégration propre avec le SDK JS LiveKit.
### Negative
- Nécessite HTTPS ou `localhost` pour l'accès microphone dans le navigateur.
### Risks
- Port WebRTC bloqué sur certains réseaux : mitigé par fallback TURN TCP/TLS.
