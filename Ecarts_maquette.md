# Écarts Maquette et Compléments Fonctionnels — PREUVILEO-MANAGE

Ce document recense tous les formulaires, fenêtres modales, dialogues d'alerte et parcours utilisateurs qui ne sont **pas représentés** ou qui ne sont que **partiellement esquissés** dans les maquettes Figma / PNG, mais qui sont **strictement exigés** par le Cahier des Charges (CDC), les Règles de Gestion (RG-01 à RG-51) et le Backlog (66 user stories).

> [!NOTE]
> **Charte visuelle des modales à concevoir** :
> Chaque modale conçue réutilise rigoureusement les tokens et composants de la maquette :
> - Conteneur blanc `--bg-surface: #FFFFFF` avec coins arrondis `--radius-xl: 16px` et ombre portée `--shadow-modal`.
> - En-tête avec titre en police serif `--font-serif` (Playfair Display SemiBold) et croix de fermeture sobre.
> - Champs de formulaire sur fond `--bg-input: #F2F5FA`, bordure `--border-subtle: #DDE3F0`, focus avec anneau bleu `rgba(21, 101, 192, 0.15)`.
> - Bouton d'action principal CTA orange `--accent-primary: #E8631A`, texte blanc gras 16 px minimum.
> - Badges d'état pilules conformes (`#EAF3ED` vert, `#F5EEDF` ambre, `#FAECE8` rouge).

---

## 1. Liste Exhaustive des Modales et Formulaires à Concevoir

### 1.1 Référentiels & Baux (Lot 1 & Lot 2 — E1, E3, E4)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`OwnerModalForm`** | US-001 | RG-01, BF-01 | Formulaire de création / modification d'un propriétaire : Nom, Prénoms, Téléphone principal, Téléphone secondaire, Adresse, Coordonnées de paiement (Mobile Money ou Virement bancaire). Code auto-généré `PROP-XXXX`. |
| **`OwnerArchiveDialog`** | US-001 | RG-01, BF-01 | Boîte de dialogue de confirmation d'archivage d'un propriétaire. Le propriétaire archivé disparaît des listes de gestion active mais son historique et ses baux restent consultables. |
| **`MandatFormModal`** | US-002 | RG-03, BF-02 | Formulaire d'enregistrement du mandat de gestion : sélection de la propriété, date d'effet, durée, taux de commission (10% par défaut modifiable). Non applicable aux propriétés RAMIA GROUP. |
| **`PropertyModalForm`** | US-003 | RG-05, BF-04 | Création / modification d'une propriété : Nom du bien, Adresse précise, Localité (Samo, Bassam, Port-Bouët, Abobo, Marcory), Propriétaire rattaché (avec choix direct de RAMIA GROUP), Description. Code auto-généré `BIEN-XXXX`. |
| **`UnitModalForm`** | US-004 | RG-06, BF-05 | Création / modification d'un logement au sein d'une propriété : Désignation (ex: PAL-01), Type (studio, 2 pièces, 3 pièces...), Loyer mensuel fixe en FCFA entier, Compteur d'eau, Compteur d'électricité, Statut initial (Vacant ou En travaux). Code `LOG-XXXX`. |
| **`RentRevisionModal`** | US-008 | RG-07, BF-06 | Dialogue de révision du loyer d'un bail : saisie du nouveau montant mensuel et de la date d'effet. Avertissement explicite que les échéances passées restent intactes (aucun impact rétroactif). |
| **`TenantModalForm`** | US-005 | RG-09, BF-08 | Création / modification d'un locataire : Nom, Prénoms, Téléphone(s), Pièce d'identité officielle (type CNI/Passeport/Attestation et numéro), Profession. *Conformité Loi 2013-450* : recueil limité aux données strictement nécessaires (aucun contact d'urgence superflu). Code `LOC-XXXX`. |
| **`LeaseCreateModal`** | US-006, US-030 | RG-10, RG-12, BF-09 | Création d'un bail pour un logement vacant : Locataire, Date d'entrée, Loyer convenu, Caution (2 mois par défaut), Avance sur loyer (2 mois par défaut), Frais d'entrée (1 mois de loyer). Bascule automatique du logement à « Occupé ». |
| **`LeaseRenewModal`** | US-006 | RG-11, BF-09 | Renouvellement de bail avec mise à jour éventuelle des conditions tout en conservant l'historique complet. |
| **`LeaseCloseModal`** | US-006, US-014 | RG-11, RG-13, BF-11 | Clôture de bail à la sortie du locataire : enregistrement de la date de départ, liaison avec l'état des lieux de sortie et déclenchement de la restitution de caution. |
| **`InspectionModal`** | US-007, US-015, US-016 | RG-13, RG-38, BF-11 | Saisie de l'état des lieux (entrée ou sortie) : Date, Observations par pièce, Photos justificatives, Responsable. Permet la comparaison côte-à-côte entrée/sortie pour justifier les retenues sur caution. |

---

### 1.2 Sécurité & Administration (Lot 1 — E2)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`UserModalForm`** | US-012 | RG-46, BF-47 | Création / modification d'un utilisateur : Nom, Prénom, Identifiant unique, Mot de passe initial, Rôle (Gestionnaire, Agent). Le compte directrice (Administrateur) est protégé (non modifiable/non supprimable). |
| **`PropertyAssignmentModal`** | US-014 | RG-46, ENF-07 | Affectation d'un périmètre de propriétés spécifiques à un gestionnaire ou agent. L'utilisateur restreint ne visualise et ne gère que les biens autorisés. |
| **`PasswordRecoveryModal`** | US-015 | RG-51, BF-52 | *Proposition simulée (choix de conception à confirmer)* : Récupération du mot de passe par question secrète paramétrée lors de la première connexion. |
| **`AccountLockedAlert`** | US-011 | RG-50, BF-53 | Alerte et écran de blocage après dépassement du nombre paramétrable d'échecs consécutifs (5 par défaut). Consigne de déblocage par la directrice. |
| **`SessionLockScreen`** | US-004 | RG-49, BF-54 | Écran de verrouillage de session après inactivité paramétrable. Saisie du mot de passe requise pour reprendre la session sans perdre le travail en cours. |

---

### 1.3 Paiements, Quittances & Cautions (Lot 2 — E3, E4)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`PaymentModalForm`** | US-019 | RG-17, BF-13 | Saisie d'un paiement en 5 champs maximum : Locataire (recherche rapide), Montant (entier FCFA), Date, Mode (Espèces ou Mobile Money), Référence Mobile Money. Prévisualisation en direct de l'affectation FIFO sur les échéances et du solde restant. |
| **`DuplicatePaymentAlertModal`** | US-021 | RG-19, BF-14 | Dialogue d'alerte immédiat lorsqu'un paiement identique (même locataire, même montant, même jour) est détecté. Boutons : « Annuler la saisie » ou « Confirmer le paiement » (flag `confirmerDoublon = true`). |
| **`PaymentCancelModal`** | US-023 | RG-20, BF-15, US-065 | Annulation d'un paiement avec saisie obligatoire du motif. Aucune suppression physique : le paiement est marqué `annule = true`, le numéro de quittance est marqué « ANNULÉE », les échéances retrouvent leur état antérieur et l'action est consignée au journal. |
| **`ReceiptCancelModal`** | US-029 | RG-24, BF-22 | Annulation d'une quittance liée avec saisie de motif et affichage du filigrane rouge « ANNULÉE » tout en conservant son numéro séquentiel sans trou. |
| **`DepositRefundModal`** | US-033 | RG-13, RG-40, BF-37 | Calcul et enregistrement de la restitution de caution à la sortie : `Montant restitué = Caution initiale − Coût des travaux de remise en état`. Génération du reçu officiel de restitution. |

---

### 1.4 Frais, Versements & Travaux (Lot 3 — E5, E6)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`EntryFeeSplitModal`** | US-036 | RG-12, RG-26, BF-24 | Formulaire de ventilation des frais d'entrée (1 mois de loyer). La répartition se saisit librement entre 2 parties (démarcheur, propriétaire) ou 3 parties (démarcheur, propriétaire, agence). Règle stricte : la somme des parts doit égaler le montant exact du mois de loyer. |
| **`DisbursementValidationModal`** | US-039 | RG-28, BF-26 | Validation du versement au propriétaire réservée à la directrice : récapitulatif `Loyers encaissés − Frais agence (10%) − Travaux = Net à verser`, mode de paiement et référence. Statut passe de « À verser » à « Versé ». |
| **`MonthCloseModal`** | US-040 | RG-16, BF-16 | Dialogue de validation et clôture d'un mois de gestion. Fige les chiffres financiers du mois concerné. Une correction ultérieure reste possible mais obligatoirement tracée au journal d'audit (non irréversible). |
| **`WorkOrderModalForm`** | US-042 | RG-37, BF-33 | Enregistrement d'un ordre de travail : Propriété / Logement, Description, Montant (entier FCFA), Date, Accord du propriétaire, Statut (En cours, Terminé), Type d'imputation (Travaux courants déduits du versement propriétaire OU remise en état déduite de la caution). |
| **`WorkOrderAttachmentModal`** | US-043 | RG-37, BF-33 | Gestionnaire de pièces jointes pour les travaux : devis, factures d'artisans et photos avant/après. |

---

### 1.5 Impayés & Procédures Légales (Lot 4 — E7, E8)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`QuickReminderModal`** | US-047 | RG-31, BF-29 | Message de relance amiable pré-rédigé et personnalisé (nom, logement, montant, mois dus, compte Mobile Money de l'agence) avec bouton de copie en 1 clic dans le presse-papiers pour SMS ou WhatsApp (aucun envoi automatique). |
| **`OpenArrearsCaseModal`** | US-048 | RG-32, BF-30 | Ouverture formelle d'un dossier d'impayé lorsque la tolérance réglable est dépassée. Liaison automatique avec le bail et l'historique des impayés. |
| **`ArrearsStageProgressionModal`** | US-049 | RG-33, BF-30 | Avancement d'étape dans la procédure légale : Relance → Sommation de payer → Mise en demeure → Huissier de justice → Issue. Enregistrement pour chaque étape : Date de l'acte, Document joint, Responsable. Réservé à la directrice pour sommation et huissier. |
| **`LegalLetterGeneratorModal`** | US-050 | US-050, BF-30 | Générateur de courriers juridiques pré-remplis (Sommation et Mise en demeure) prêts pour impression et export PDF. |
| **`ProcedureFeeModal`** | US-051 | RG-34, BF-31 | Saisie des frais de procédure (frais d'huissier, frais de justice) imputés au relevé de gestion du propriétaire. |
| **`ArrearsCaseCloseModal`** | US-052 | RG-35, BF-32 | Enregistrement de la décision de clôture du dossier d'impayé : Règlement intégral par le locataire, Expulsion sans recouvrement, ou Poursuite en justice. |
| **`ExcelImportWizard`** | US-054 | RG-44, RG-45, BF-41-43 | Assistant d'importation Excel en 4 étapes : (1) Sélection du fichier, (2) Analyse sans écriture, (3) Rapport interactif des anomalies (données manquantes, doublons), (4) Validation finale ou annulation totale en bloc sans altération de la base. |

---

### 1.6 Logements Vacants & Candidats (Lot 6 — E10)

| Composant à concevoir | Story | Règle CDC | Description & Fonctionnalité |
|---|---|---|---|
| **`VisitRequestModal`** | US-060 | RG-42, BF-39 | Enregistrement d'une visite pour un logement vacant : Nom et prénom du candidat, Téléphone, Canal de contact (Téléphone, WhatsApp), Agent en charge, Date et heure convenues. |
| **`ConvertCandidateModal`** | US-062 | RG-43, BF-40 | Transformation d'un candidat validé en locataire : reprise automatique des coordonnées dans le formulaire locataire et enchaînement direct vers la création du bail sans double saisie. |

---

## 2. Thèmes d'Affichage Dérivés (Propositions Optionnelles)

- **Thème par défaut (Officiel de la maquette)** : Fond `#F4F6FB`, sidebar `#0D204C`, cartes `#FFFFFF`, accent `#E8631A`.
- **Thème Sombre (Proposition dérivée)** : Déclinaison nocturne pour le travail prolongé ou en faible luminosité. Noté comme choix d'ergonomie dérivé, entièrement optionnel et paramétrable dans les Paramètres.
- **Thème Agence Contraste Élevé (Proposition dérivée)** : Déclinaison à contraste renforcé pour conditions de luminosité solaire intense ou postes anciens. Noté comme choix dérivé.

---

## 3. États Transversaux Systématiques

Pour chaque écran et tableau de l'application :
1. **État de chargement (`LoadingSkeleton` / `Spinner`)** : Affichage d'un squelette visuel lors des transitions de données.
2. **État vide (`EmptyState`)** : Message explicite, illustration discrète et bouton d'action contextuel (ex. : *"Aucun impayé ce mois-ci"*, *"Aucun logement vacant"*).
3. **Bannières d'erreur (`ErrorAlert`)** : Messages d'erreur clairs en français avec bouton de réessai.
4. **Dialogue de confirmation d'action irréversible (`ConfirmDialog`)** : Utilisé pour les annulations, clôtures de mois, suppressions d'utilisateurs et restaurations.
