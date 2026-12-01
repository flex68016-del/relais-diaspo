# Guide Utilisateur · Relais Diaspora

> Plateforme PWA pour commander, suivre et payer des courses et services au Togo **sans jamais échanger vos coordonnées**. Les numéros, e-mails et liens sont automatiquement masqués par la modération.

## Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Client diaspora (Akouvi) | `akouvi@diaspora.test` | `Password123!` |
| Intervenant validé (Koffi) | `koffi@intervenant.test` | `Password123!` |
| Intervenant en attente (Ama) | `ama@intervenant.test` | `Password123!` |
| Responsable (Afi) | `afi@relais.test` | `Password123!` |
| Administrateur | `admin@relais.test` | `Password123!` |

**Code OTP simulé (dev) : `123456`** — à la place d'un SMS ou d'un e-mail réel.

## Parcours clés

**Publier une demande en < 3 min (client).** Connectez-vous, choisissez « Nouvelle demande », sélectionnez le type (`course`, `service`, `maison`, `construction`), décrivez le besoin, fixez le budget max en FCFA et la ville. Publiez : les intervenants validés reçoivent la demande.

**Devenir intervenant.** Inscrivez-vous avec le rôle *intervenant* et votre spécialité, puis attendez la validation du responsable (pièce d'identité fictive). Tant que le statut est *en attente*, vous ne pouvez pas proposer d'offre.

**Proposer et accepter une offre.** L'intervenant validé saisit un prix en FCFA entiers, un délai estimé et un message. Le client compare les offres et accepte celle de son choix : une mission est créée et un **code de remise à 6 chiffres** est affiché au client uniquement.

**Suivre les étapes.** L'intervenant déclare les étapes horodatées : `en cours`, `preuve déposée` (photo/reçu), `en route`, `livrée`. Le client suit tout depuis son tableau de bord, même hors connexion pour les missions déjà chargées.

**Discuter sans contacts.** Le chat intégré n'affiche que des pseudonymes. Tout numéro, e-mail, lien ou demande de contournement est masqué côté serveur et une alerte est créée. Après 3 récidives en 7 jours, la messagerie est restreinte 7 jours.

**Appeler en audio.** Depuis une mission, lancez un appel : vous rejoignez une salle LiveKit avec un jeton éphème (10 min) sous votre pseudonyme, sans numéro ni enregistrement. Le relais TURN masque votre adresse IP.

**Payer en séquestre + double confirmation.** Le client bloque les fonds (`INITIE → SEQUESTRE`). À la remise, il saisit le code de remise → `VERSEMENT_ENVOYE → ATTENTE_CONFIRMATION`. L'intervenant confirme la réception par OTP → `CLOTURE` et reçu `REC-XXXXXX`. En cas de contestation ou de délai dépassé (72 h), le responsable tranche : versement ou remboursement (`LITIGE → CLOTURE/REMBOURSE`).

**Mode hors connexion.** Installez la PWA (« Ajouter à l'écran d'accueil ») : vos demandes et missions déjà consultées restent lisibles sans réseau ; les actions sensibles exigent une connexion.

## Cadre légal & limites

- Conformité à la **loi togolaise n° 2019-014** sur la protection des données personnelles : consentement à l'inscription, pseudonymat, droit à l'anonymisation via la suppression de compte.
- ⚠️ **Le paiement est simulé** : aucun argent réel ne transite (PSP de démonstration, webhooks HMAC). Codes OTP, pièces d'identité et reçus sont fictifs.
