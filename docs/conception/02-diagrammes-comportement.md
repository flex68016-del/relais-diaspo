# Diagrammes de Comportement · Relais Diaspora

> Sources Mermaid autonomes (exportables via mermaid-cli) :
> [`02-cycle-vie-mission.mmd`](../diagrams/02-cycle-vie-mission.mmd) ·
> [`03-paiement-sequestre.mmd`](../diagrams/03-paiement-sequestre.mmd) ·
> [`04-sequence-paiement-webhook.mmd`](../diagrams/04-sequence-paiement-webhook.mmd) ·
> [`05-sequence-appel-livekit.mmd`](../diagrams/05-sequence-appel-livekit.mmd)

## 1. Diagramme d'États — Cycle de vie d'une Mission

```mermaid
stateDiagram-v2
    [*] --> published : Client publie demande
    published --> assigned : Client accepte une offre + paiement séquestré
    published --> cancelled : Client annule
    assigned --> in_progress : Intervenant démarre
    in_progress --> proof_submitted : Intervenant dépose preuve / reçu
    proof_submitted --> on_the_way : En route (course / livraison)
    on_the_way --> delivered : Remise sur place
    proof_submitted --> delivered : Service / maison / chantier terminé
    delivered --> confirmed : Code de remise à usage unique validé
    assigned --> cancelled : Annulation / remboursement
```

## 2. Diagramme d'États — Paiement Séquestre à Double Confirmation

```mermaid
stateDiagram-v2
    [*] --> INITIE : Client lance le paiement
    INITIE --> ATTENTE_FONDS : Appel PSP simulé
    ATTENTE_FONDS --> SEQUESTRE : Webhook HMAC signé (succès)
    SEQUESTRE --> VERSEMENT_ENVOYE : Client valide la remise (code OTP)
    VERSEMENT_ENVOYE --> ATTENTE_CONFIRMATION : Notification intervenant
    ATTENTE_CONFIRMATION --> CLOTURE : Intervenant confirme réception (OTP simulé)
    SEQUESTRE --> LITIGE : Contestation client / intervenant
    ATTENTE_CONFIRMATION --> LITIGE : Non reçu ou délai 72h dépassé
    LITIGE --> CLOTURE : Responsable tranche en faveur de l'intervenant
    LITIGE --> REMBOURSE : Responsable tranche en faveur du client
```

## 3. Diagramme de Séquence — Paiement & Webhook Idempotent

```mermaid
sequenceDiagram
    actor C as Client (PWA)
    participant API as Laravel API (/api/v1)
    participant PSP as Simulateur PSP
    actor I as Intervenant (PWA)
    participant L as Journal (Ledger Append-Only)

    C->>API: POST /payments (Idempotency-Key)
    API->>API: Vérifie état mission & clé d'idempotence
    API->>L: Enregistre INITIE -> ATTENTE_FONDS
    API->>PSP: Demande blocage fonds (montant XOF entier)
    PSP-->>API: POST /webhooks/psp (X-PSP-Signature HMAC + Timestamp)
    API->>API: Vérifie signature HMAC & anti-rejeu
    API->>L: Transition ATTENTE_FONDS -> SEQUESTRE
    Note over C,I: La mission s'exécute avec preuves datées
    C->>API: POST /missions/{id}/deliver (delivery_code)
    API->>L: Transition SEQUESTRE -> VERSEMENT_ENVOYE -> ATTENTE_CONFIRMATION
    I->>API: POST /payments/{id}/confirm (otp_code)
    API->>L: Transition ATTENTE_CONFIRMATION -> CLOTURE + Reçu généré
```

## 4. Diagramme de Séquence — Appel Audio Anonyme (LiveKit)

```mermaid
sequenceDiagram
    actor C as Client (PWA)
    participant API as Laravel API
    participant LK as Serveur LiveKit (WebRTC + TURN)
    actor I as Intervenant (PWA)

    C->>API: POST /missions/{id}/call-token
    API->>API: Vérifie que C participe à la mission (Policy)
    API-->>C: Jeton JWT LiveKit (TTL 10 min, identité = pseudonyme)
    C->>LK: Connexion salle mission-{id} via WebRTC/TURN
    I->>API: POST /missions/{id}/call-token
    API-->>I: Jeton JWT LiveKit (TTL 10 min, identité = pseudonyme)
    I->>LK: Rejoint salle mission-{id}
    Note over C,I: Flux audio chiffré, IP masquées par TURN, aucun enregistrement
```
