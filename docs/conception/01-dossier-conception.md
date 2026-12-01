# Dossier de Conception · Relais Diaspora

## 1. Personas

| Persona | Rôle | Contexte & Besoins | Frustrations actuelles |
|---|---|---|---|
| **Akouvi** (Client diaspora) | `client` | Vit à Montréal, soutient sa mère à Lomé, entretient une maison familiale et suit la reprise d'un mur. Veut commander en < 3 min, suivre avec preuves datées et payer sans se faire tromper. | Dépendance aux proches, nouvelles dispersées, aucun historique ni arbitre, peur d'envoyer de l'argent avant le travail. |
| **Koffi** (Intervenant local) | `intervenant` | Livreur / prestataire / gardien à Lomé. Cherche des missions régulières et un paiement garanti sans contestation injustifiée. | Clients qui contestent après livraison, numéros personnels exposés, harcèlement hors plateforme. |
| **Afi** (Responsable plateforme) | `responsable` | Valide les pièces des intervenants, surveille les alertes de contournement de contact et arbitre les litiges de paiement. | Pas de traçabilité des décisions ni de détection automatique des fraudes. |
| **Komi** (Administrateur) | `admin` | Gère les rôles, les paramètres métier (seuils de récidive, délai litige 72 h) et la santé technique. | Configuration dispersée. |

## 2. User Stories Priorisées (MoSCoW)

- **US-01 (M) · Comptes & OTP** : En tant qu'utilisateur, je m'inscris et me connecte avec un code OTP simulé sans exposer mon téléphone ni mon e-mail aux autres utilisateurs.
- **US-02 (M) · Validation intervenant** : En tant que responsable, je valide ou refuse la pièce fictive d'un intervenant avant qu'il puisse soumettre des offres.
- **US-03 (M) · Moteur unifié de demandes (4 types)** : En tant que client, je publie une demande (`course`, `service`, `maison`, `construction`) en moins de 3 minutes.
- **US-04 (M) · Offres & Attribution** : En tant qu'intervenant validé, je propose un prix (en FCFA entiers) et un délai ; le client choisit l'offre.
- **US-05 (M) · Suivi horodaté & Remise OTP** : En tant qu'intervenant, je déclare les étapes (`en_cours`, `preuve_deposee`, `en_route`, `livree`) avec photo/reçu, puis le client fournit un code à usage unique pour valider la remise.
- **US-06 (M) · Chat filtré & Détection** : En tant que participant, je discute en temps réel ; tout numéro, e-mail, lien ou tentative de contournement est bloqué/masqué côté serveur et journalisé.
- **US-07 (M) · Appel audio anonyme** : En tant que participant, j'appelle l'autre partie via LiveKit avec un pseudonyme et un jeton éphémère, sans numéro ni enregistrement.
- **US-08 (M) · Paiement séquestre & Double confirmation** : En tant que client, je bloque les fonds chez le PSP simulé ; l'intervenant confirme la réception du versement pour clôturer. En cas de litige (> 72 h ou contestation), le responsable tranche.
- **US-09 (M) · PWA hors connexion** : En tant qu'utilisateur mobile, j'installe l'app et consulte mes missions déjà chargées même sans réseau.
- **US-10 (S) · Avis & Jalons** : Notation après clôture et jalons pour la construction.

## 3. Dictionnaire de Données & Modèle Conceptuel (MCD / MLD)

> Source Mermaid : [`docs/diagrams/01-mcd-donnees.mmd`](../diagrams/01-mcd-donnees.mmd)

```mermaid
erDiagram
    USERS ||--o{ SERVICE_REQUESTS : "publie (client_id)"
    USERS ||--o{ OFFERS : "propose (intervenant_id)"
    USERS ||--o{ INTERVENANT_PROFILES : "possède"
    SERVICE_REQUESTS ||--o{ OFFERS : "reçoit"
    SERVICE_REQUESTS ||--o| MISSIONS : "devient"
    MISSIONS ||--o{ MISSION_STEPS : "contient"
    MISSIONS ||--o{ MESSAGES : "héberge"
    MISSIONS ||--o{ PAYMENTS : "est payée par"
    MESSAGES ||--o{ MODERATION_ALERTS : "déclenche"
    PAYMENTS ||--o{ PAYMENT_LEDGER_ENTRIES : "enregistre"
    PAYMENTS ||--o{ DISPUTES : "peut ouvrir"
    USERS ||--o{ AUDIT_LOGS : "trace"

    USERS {
        bigint id PK
        string pseudonym UK
        string name
        string email UK
        string phone UK
        string password
        enum role "client|intervenant|responsable|admin"
        timestamp restricted_until
    }
    INTERVENANT_PROFILES {
        bigint id PK
        bigint user_id FK
        string specialty
        string id_document_path
        enum status "pending|approved|rejected"
        bigint reviewed_by FK
    }
    SERVICE_REQUESTS {
        bigint id PK
        bigint client_id FK
        enum type "course|service|maison|construction"
        string title
        text description
        integer budget_max_xof
        string city
        string address_private
        jsonb payload
        enum status "published|assigned|cancelled"
    }
    OFFERS {
        bigint id PK
        bigint request_id FK
        bigint intervenant_id FK
        integer price_xof
        integer estimated_hours
        text message
        enum status "pending|accepted|rejected"
    }
    MISSIONS {
        bigint id PK
        bigint request_id FK
        bigint offer_id FK
        bigint client_id FK
        bigint intervenant_id FK
        enum status "assigned|in_progress|proof_submitted|on_the_way|delivered|confirmed|cancelled"
        string delivery_code_hash
        timestamp confirmed_at
    }
    MISSION_STEPS {
        bigint id PK
        bigint mission_id FK
        bigint actor_id FK
        string step_type
        text note
        string proof_path
        timestamp created_at
    }
    MESSAGES {
        bigint id PK
        bigint mission_id FK
        bigint sender_id FK
        text body_filtered
        boolean is_blocked
        integer moderation_score
        jsonb matched_rules
    }
    MODERATION_ALERTS {
        bigint id PK
        bigint user_id FK
        bigint message_id FK
        string category
        integer score
        enum status "open|reviewed|dismissed"
        bigint reviewed_by FK
    }
    PAYMENTS {
        bigint id PK
        bigint mission_id FK
        integer amount_xof
        enum status "INITIE|ATTENTE_FONDS|SEQUESTRE|VERSEMENT_ENVOYE|ATTENTE_CONFIRMATION|CLOTURE|LITIGE|REMBOURSE"
        string psp_reference UK
        string idempotency_key UK
        string confirmation_otp_hash
    }
    PAYMENT_LEDGER_ENTRIES {
        bigint id PK
        bigint payment_id FK
        string entry_type
        integer amount_xof
        string reference
        jsonb metadata
        timestamp created_at
    }
```

> [!IMPORTANT]
> Les champs sensibles (`users.email`, `users.phone`, `service_requests.address_private`) ne sont **jamais** exposés dans les DTO publics des autres utilisateurs. L'adresse privée d'une maison vide n'est révélée qu'à l'intervenant dont l'offre est acceptée (`status = accepted`).
