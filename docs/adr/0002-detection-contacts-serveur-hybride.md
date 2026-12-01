# ADR-0002: Détection des contacts côté serveur par normalisation et scoring hybride

**Date**: 2026-11-30
**Status**: accepted
**Deciders**: Binôme Relais Diaspora

## Context
Les utilisateurs ne doivent jamais échanger leurs coordonnées personnelles (numéros déguisés en lettres ou avec séparateurs, e-mails obfusqués, pseudos WhatsApp/Telegram, demandes de contact du responsable, ou contournement multi-messages). Le WAF n'inspecte pas le contenu WebSocket et le CDC interdit tout service externe de détection.

## Decision
Tous les messages de chat et textes libres passent par l'API Laravel avant diffusion Reverb. Un moteur PHP dédié (`ContactDetectorService`) exécute : (1) normalisation Unicode/homoglyphes/mots-nombres FR-EN, (2) règles regex & dictionnaire d'indices, (3) calcul de score pondéré et contexte multi-messages (fenêtre glissante par mission), (4) masquage/blocage, avertissement utilisateur, création d'alerte responsable et restriction automatique après 3 détections en 7 jours.

## Alternatives Considered
### Alternative 1: Regex simples côté client
- **Pros**: Rapide à écrire.
- **Cons**: Facilement contourné (`neuf zéro...`, `9O.l2`, API directe).
- **Why not**: Ne garantit ni la sécurité ni le rappel $\ge 90\%$ / précision $\ge 85\%$.

### Alternative 2: API LLM externe
- **Pros**: Forte compréhension sémantique.
- **Cons**: Interdit par le CDC, latence et dépendance réseau.
- **Why not**: Non conforme au cahier des charges.

## Consequences
### Positive
- Déterministe, rapide (< 5 ms), 100 % testable sur le corpus de 60 messages.
### Negative
- Nécessite une calibration fine pour laisser passer prix (ex. `15000 FCFA`), quantités, dates et numéros de commande.
### Risks
- Faux positifs sur les montants : mitigé par des règles d'exclusion explicites (`FCFA`, `XOF`, unités, dates).
