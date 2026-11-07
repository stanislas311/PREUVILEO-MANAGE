# Tableau de Couverture des User Stories — PREUVILEO-MANAGE

Ce document référence l'intégralité des 66 user stories du Backlog produit (E1 à E11) réparties sur les 6 lots et le socle transversal.

> [!NOTE]
> **Méthode de validation des maquettes** : Conformément aux consignes, les colonnes « Page dans la maquette » et « Formulaire ou modale à concevoir » sont vérifiées et confirmées **lot par lot**, en ouvrant uniquement les écrans du lot concerné afin d'optimiser les ressources.
> Pour le **Lot 1**, les 6 écrans officiels ont été ouverts et inspectés (`Propriétaires.png`, `Propriété et logements.png`, `Locataires.png`, `Dossier locataire.png`, `Paramètres.png`, `Administration.png`).
> Pour les Lots 2 à 6, la validation visuelle définitive sera effectuée au démarrage de chaque lot respectif.

---

## Règles Métier Clés Appliquées au Tableau

1. **Badge « En retard »** : Le retard n'est pas un statut stocké en base. Dans le diagramme de classes, l'échéance a les méthodes `estEnRetard(date)` et `joursDeRetard(date)`. L'indicateur « En retard » (avec nombre de jours) s'affiche pour **toute échéance non soldée** (`statut !== 'SOLDEE'`) dès que la date de référence dépasse la date limite du 10, y compris pour une échéance `PARTIELLE`. Les 4 statuts stockés restent : `A_ECHOIR`, `IMPAYEE`, `PARTIELLE`, `SOLDEE`.
2. **Frais d'entrée** (US-036) : Le montant global équivaut à 1 mois de loyer. La répartition entre 2 ou 3 parties (démarcheur, propriétaire, entreprise) se saisit librement à chaque dossier, la somme devant égaler le loyer mensuel (pas de pourcentages figés).
3. **Tolérance impayés** (US-048) : Paramètre modifiable par la directrice avec une valeur d'exemple indicative.
4. **Clôture de mois** (US-040) : Les chiffres sont figés, mais une correction ultérieure reste possible et obligatoirement tracée au journal des opérations (non irréversible).
5. **Minimisation des données (Loi 2013-450)** (US-005, US-002) : Recueil strict des données indispensables (pas de « contact d'urgence » locataire ni de « clauses » superflues de mandat).
6. **Pénalité de retard** (US-053) : Taux, base de calcul et périodicité paramétrables, facultative et inactive par défaut.
7. **Récupération mot de passe** (US-015) : Choix de conception par question secrète à confirmer avec la cliente (proposition simulée en l'absence de serveur mail/SMS).

---

## Synthèse globale

| Lot | Nom du Lot | Épopées couvertes | Nb Stories | Indispensables | Importantes |
|---|---|---|:---:|:---:|:---:|
| **Lot 1** | Référentiels et comptes utilisateurs | E1 (Référentiels) + E2 (Sécurité) | 17 | 12 | 5 |
| **Lot 2** | Loyers, paiements, quittances et cautions | E3 (Paiements) + E4 (Cautions) | 16 | 11 | 5 |
| **Lot 3** | Frais, travaux, versements et relevés | E5 (Frais/Versements) + E6 (Travaux) | 11 | 7 | 4 |
| **Lot 4** | Impayés et reprise du fichier Excel | E7 (Impayés) + E8 (Reprise Excel) | 10 | 6 | 4 |
| **Lot 5** | Tableau de bord, exports et sauvegardes | E9 (Reporting) | 4 | 1 | 3 |
| **Lot 6** | Logements vacants et candidats | E10 (Vacants/Candidats) | 5 | 0 | 5 |
| **Transversal** | Qualité et intégrité financière | E11 (Technique) | 3 | 2 | 1 |
| **TOTAL** | | **11 épopées** | **66** | **39** | **27** |

---

## Tableau détaillé des 66 User Stories

### Lot 1 — Référentiels et Comptes Utilisateurs (Confirmé sur maquettes réelles)

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-001** | Créer, modifier et archiver un propriétaire | E1 Référentiels | **Oui** (`Propriétaires.png`) | `OwnerModalForm`, `OwnerArchiveDialog` | `OwnerListPage` | **Indispensable** | Lot 1 |
| **US-002** | Enregistrer le mandat d'un propriétaire (taux, dates) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `MandatFormModal` | `MandatHistoryTable` | **Indispensable** | Lot 1 |
| **US-003** | Créer une propriété rattachée à un propriétaire (ou RAMIA) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `PropertyModalForm` | `PropertyListPage`, badge RAMIA | **Indispensable** | Lot 1 |
| **US-004** | Créer les logements d'une propriété (loyer, compteurs) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `UnitModalForm` | `UnitListTable` | **Indispensable** | Lot 1 |
| **US-005** | Créer et modifier un locataire (pièce identité, profession) | E1 Référentiels | **Oui** (`Locataires.png`) | `TenantModalForm` | `TenantListPage` | **Indispensable** | Lot 1 |
| **US-006** | Créer un bail, le renouveler et le clôturer à la sortie | E1 Référentiels | **Oui** (`Dossier locataire.png`) | `LeaseCreateModal`, `LeaseRenewModal`, `LeaseCloseModal` | `TenantDetailPage` (onglet Bail) | **Indispensable** | Lot 1 |
| **US-007** | Enregistrer l'état des lieux d'entrée et de sortie (photos) | E1 Référentiels | **Partiel** (onglets & liens visibles) | `InspectionModal` (descriptif, photos, comparatif) | `TenantDetailPage` (onglet États lieux) | Important | Lot 1 |
| **US-008** | Modifier le loyer d'un bail sans toucher au passé | E1 Référentiels | **Non** | `RentRevisionModal` (effet échéances futures) | `leaseService.reviseRent()` | Important | Lot 1 |
| **US-009** | Rechercher et filtrer les fiches (situation en < 30 s) | E1 Référentiels | **Oui** (présent sur tous les écrans) | Aucune (filtres intégrés) | `GlobalSearchBar`, `FilterBar` | **Indispensable** | Lot 1 |
| **US-010** | Compte unique à l'installation (Mme Guei directrice) | E2 Sécurité | **Oui** (`Connexion.png`, `Administration.png`) | Aucune (amorçage auto) | `AuthContext`, verrou premier setup | **Indispensable** | Lot 1 |
| **US-011** | Authentification par identifiant et mot de passe & blocage | E2 Sécurité | **Oui** (`Connexion.png`) | `AccountLockedAlert` (5 échecs) | `LoginPage`, `authService` | **Indispensable** | Lot 1 |
| **US-012** | Créer, modifier, désactiver/supprimer un utilisateur | E2 Sécurité | **Oui** (`Administration.png`) | `UserModalForm` | `UserManagementTab` | **Indispensable** | Lot 1 |
| **US-013** | Créer et modifier les rôles (grille par fonction) | E2 Sécurité | **Oui** (`Administration.png`) | Aucune (matrice interactive directe) | `RolesPermissionsTab` | **Indispensable** | Lot 1 |
| **US-014** | Restreindre un utilisateur à certaines propriétés | E2 Sécurité | **Oui** (`Administration.png`) | `PropertyAssignmentModal` (scope biens) | `UserManagementTab` | Important | Lot 1 |
| **US-015** | Protéger compte directrice et récupérer mot de passe | E2 Sécurité | **Oui** (`Administration.png`, `Connexion.png`) | `PasswordRecoveryModal` (question secrète) | `authService`, verrou admin | **Indispensable** | Lot 1 |
| **US-016** | Consulter le journal des opérations sensibles | E2 Sécurité | **Oui** (`Administration.png`) | Aucune (table immuable intégrée) | `AuditLogTab` | Important | Lot 1 |
| **US-017** | Régler les paramètres de l'application | E2 Sécurité | **Oui** (`Paramètres.png`) | Aucune (champs directs dans page) | `SettingsPage` | Important | Lot 1 |

---

### Lot 2 — Loyers, Paiements, Quittances et Cautions (Implémenté · capturé)

> Écrans validés : `Loyers.png`, `Enregistrer un paiement.png`, `Quittance de loyer.png`, `Dossier locataire.png` (caution).
> Services : `paymentService.commitPaymentAtomic`, `quittanceNumberService`, store `enregistrerPaiement` / `annulerPaiement` / `restituerCaution`.
> Tests Vitest : partiel+complément, 2 mois d’avance, doublon, numéros consécutifs, échec atomique, annulation.

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-018** | Génération automatique des échéances mensuelles (au 10) | E3 Loyers | **Système** | Seed 12 mois + génération à l’entrée bail | `seedData.buildEcheances` | **Indispensable** | Lot 2 |
| **US-019** | Enregistrer un paiement (≤ 5 champs) | E3 Loyers | **Oui** | `PaymentDrawer` (tiroir, 5 champs) | `PaymentDrawer` | **Indispensable** | Lot 2 |
| **US-020** | Paiement partiel, multiple ou en avance (répartition FIFO) | E3 Loyers | **Oui** | Aperçu temps réel dans le tiroir | `affecterPaiementFIFO` / `previewAllocation` | **Indispensable** | Lot 2 |
| **US-021** | Avertissement de doublon probable avant validation | E3 Loyers | **Oui** (intégré tiroir) | Alerte + case de confirmation | `checkDuplicatePayment` | Important | Lot 2 |
| **US-022** | Consulter la situation d'un locataire (solde, échéances) | E3 Loyers | **Oui** | Aucune | `TenantDetailPage` | **Indispensable** | Lot 2 |
| **US-023** | Annuler un paiement saisi par erreur avec motif | E3 Loyers | **Oui** | Modale motif obligatoire | `cancelPaymentAtomic` | Important | Lot 2 |
| **US-024** | Afficher le tableau des loyers d'un mois par propriété | E3 Loyers | **Oui** | Navigation mois + grille chaleur | `RentsPage` | **Indispensable** | Lot 2 |
| **US-025** | Éditer une quittance pour chaque encaissement (Annexe B) | E3 Loyers | **Oui** | Vue A4 | `QuittancePreview` | **Indispensable** | Lot 2 |
| **US-026** | Montant de la quittance en chiffres et toutes lettres | E3 Loyers | **Oui** | Automatique à l’émission | `numberToFrenchWords` | **Indispensable** | Lot 2 |
| **US-027** | Numéros de quittance séquentiels sans doublon ni trou | E3 Loyers | **Système** | Compteur encapsulé, consommé au commit | `quittanceNumberService` | **Indispensable** | Lot 2 |
| **US-028** | Imprimer en A4 ou exporter en PDF & duplicata | E3 Loyers | **Oui** | `window.print` + marquage duplicata | `QuittancePreview` | **Indispensable** | Lot 2 |
| **US-029** | Annuler une quittance (numéro conservé, ANNULÉE) | E3 Loyers | **Oui** | Modale motif + filigrane | `cancelQuittance` | Important | Lot 2 |
| **US-030** | Enregistrer caution et avance à l'entrée | E4 Cautions | **Oui** | `LeaseCreateModal` (2+2 mois) | `LeaseCreateModal` + `SEED_CAUTIONS` | **Indispensable** | Lot 2 |
| **US-031** | Consulter le solde et l'historique de la caution | E4 Cautions | **Oui** | Encart dossier locataire | `TenantDetailPage` | **Indispensable** | Lot 2 |
| **US-032** | Imputation automatique des mois d'avance | E4 Cautions | **Système** | Surplus FIFO → `avances[]` | `commitPaymentAtomic` | Important | Lot 2 |
| **US-033** | Calculer caution à restituer à la sortie (caution − travaux) | E4 Cautions | **Oui** | Formulaire restitution + reçu | `restituerCaution` | Important | Lot 2 |

---

### Lot 3 — Frais d'Agence, Travaux, Versements et Relevés

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-034** | Calculer frais d'agence selon mandat (10% par défaut) | E5 Frais & Versements | **Oui** (`Versements.png`) | Aucune (calcul auto) | `calculateAgencyFees()` | **Indispensable** | Lot 3 |
| **US-035** | Conserver le taux appliqué sur chaque versement | E5 Frais & Versements | **Système** | Aucune (attribut figé entité) | `Versement.tauxApplique` | **Indispensable** | Lot 3 |
| **US-036** | Enregistrer les frais d'entrée et les répartir (2 ou 3) | E5 Frais & Versements | **Non** | `EntryFeeSplitModal` (ventilation libre) | `depositService.splitEntryFee()` | Important | Lot 3 |
| **US-037** | Calculer montant à verser (Loyers − Frais agence − Travaux) | E5 Frais & Versements | **Oui** (`Versements.png`) | Aucune (calcul auto) | `calculateDisbursementAmount()` | **Indispensable** | Lot 3 |
| **US-038** | Générer le relevé d'un propriétaire pour une période (A4) | E5 Frais & Versements | **Oui** (`Relevé propriétaire.png`) | Aucune (vue A4 print) | `StatementViewer` | **Indispensable** | Lot 3 |
| **US-039** | Enregistrer le versement effectué (à verser → versé) | E5 Frais & Versements | **Oui** (`Versements.png`) | `DisbursementValidationModal` | `disbursementService.validate()` | **Indispensable** | Lot 3 |
| **US-040** | Valider et clôturer un mois (figer les chiffres) | E5 Frais & Versements | **Partiel** | `MonthCloseModal` (contrôle & traçabilité) | `financeService.closeMonth()` | Important | Lot 3 |
| **US-041** | Liste des versements à faire à l'approche du 15 | E5 Frais & Versements | **Oui** (`Versements.png`) | Aucune (filtre et alertes visuelles) | `DisbursementListPage` | Important | Lot 3 |
| **US-042** | Enregistrer des travaux sur propriété ou logement | E6 Travaux | **Oui** (`Travaux.png`) | `WorkOrderModalForm` | `WorkOrderListPage` | **Indispensable** | Lot 3 |
| **US-043** | Joindre les justificatifs des travaux (devis, factures) | E6 Travaux | **Partiel** | `WorkOrderAttachmentModal` | `workService.addAttachment()` | Important | Lot 3 |
| **US-044** | Déduire travaux du versement ou de la caution | E6 Travaux | **Système** | Aucune (indicateur `estRemiseEnEtat`) | `workService.imputeWork()` | **Indispensable** | Lot 3 |

---

### Lot 4 — Impayés et Reprise du Fichier Excel

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-045** | Repérage automatique quotidien des retards (dès le 11) | E7 Impayés | **Système** (`Impayés.png`) | Aucune (calcul dynamique `estEnRetard`) | `arrearsService.checkDailyArrears()` | **Indispensable** | Lot 4 |
| **US-046** | Afficher la liste des retards et impayés | E7 Impayés | **Oui** (`Impayés.png`) | Aucune (tableau principal) | `ArrearsListPage` | **Indispensable** | Lot 4 |
| **US-047** | Proposer une relance dès 1 jour de retard (message copier) | E7 Impayés | **Partiel** | `QuickReminderModal` (copie 1 clic) | `arrearsService.getReminderText()` | Important | Lot 4 |
| **US-048** | Proposer ouverture dossier impayé (tolérance dépassée) | E7 Impayés | **Partiel** | `OpenArrearsCaseModal` | `arrearsService.openCase()` | **Indispensable** | Lot 4 |
| **US-049** | Faire avancer dossier étape par étape (Relance → Issue) | E7 Impayés | **Partiel** | `ArrearsStageProgressionModal` (stepper) | `ArrearsCaseDetailPage` | **Indispensable** | Lot 4 |
| **US-050** | Produire des courriers pré-remplis (sommation, mise demeure) | E7 Impayés | **Non** | `LegalLetterGeneratorModal` | `arrearsService.generateLetter()` | Important | Lot 4 |
| **US-051** | Enregistrer les frais de procédure (imputés propriétaire) | E7 Impayés | **Non** | `ProcedureFeeModal` | `arrearsService.addFee()` | Important | Lot 4 |
| **US-052** | Enregistrer l'issue choisie (expulsion ou poursuite justice) | E7 Impayés | **Non** | `ArrearsCaseCloseModal` | `arrearsService.closeCase()` | **Indispensable** | Lot 4 |
| **US-053** | Paramétrer une pénalité de retard facultative | E7 Impayés | **Oui** (`Paramètres.png`) | Aucune (contrôles dans paramètres) | `SettingsPage` | Important | Lot 4 |
| **US-054** | Importer fichier Excel (analyse, anomalies, annulation bloc) | E8 Reprise Excel | **Oui** (`Administration.png`) | `ExcelImportWizard` (assistant 4 étapes) | `excelImportService` | **Indispensable** | Lot 4 |

---

### Lot 5 — Tableau de Bord, Exports et Sauvegardes

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-055** | Tableau de bord synthétique du mois (KPIs, alertes) | E9 Tableau de bord | **Oui** (`Tableau de bord.png`) | Aucune (tableau de bord complet) | `DashboardPage` | Important | Lot 5 |
| **US-056** | Exporter les listes et relevés en PDF et Excel | E9 Reporting | **Partiel** | Boutons d'export sur chaque vue | `ExportsManagementPage` | Important | Lot 5 |
| **US-057** | État journalier des encaissements (caisse espèces vs MM) | E9 Reporting | **Non** | Aucune (page dédiée `pages/reports/`) | `DailyCollectionsPage` | Important | Lot 5 |
| **US-058** | Lancer sauvegarde manuelle et restaurer | E9 Sauvegardes | **Oui** (`Paramètres.png`, `Administration.png`) | `RestoreConfirmationModal` (avertissement) | `backupService` | **Indispensable** | Lot 5 |

---

### Lot 6 — Logements Vacants et Candidats

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-059** | Marquer un logement comme vacant (date libération, loyer) | E10 Vacants | **Oui** (`Vacants et candidats.png`) | Formulaire de libération | `VacancyCandidatesPage` | Important | Lot 6 |
| **US-060** | Enregistrer une demande de visite (candidat, canal, date) | E10 Vacants | **Oui** (`Vacants et candidats.png`) | `VisitRequestModal` | `VacancyCandidatesPage` | Important | Lot 6 |
| **US-061** | Suivre un candidat jusqu'à la décision | E10 Vacants | **Oui** (`Vacants et candidats.png`) | Aucune (tableau interactif) | `CandidateTrackingTable` | Important | Lot 6 |
| **US-062** | Transformer candidat retenu en locataire avec bail | E10 Vacants | **Partiel** | `ConvertCandidateModal` | `vacancyService.convertToTenant()`| Important | Lot 6 |
| **US-063** | Voir la durée de vacance de chaque logement | E10 Vacants | **Partiel** | Aucune (badge d'ancienneté calculé) | `VacancyCandidatesPage` | Important | Lot 6 |

---

### Transversal — Qualité et Intégrité Financière

| ID | Titre de la Story | Épopée | Page dans la maquette | Formulaire ou modale à concevoir | Composant ou service principal | Priorité | Lot |
|---|---|---|:---:|---|---|:---:|:---:|
| **US-064** | Calculs en entiers FCFA avec tests automatiques Vitest | E11 Transversal | **Technique** | Aucune (bibliothèque utilitaire) | `financialCalculations.ts` | **Indispensable** | Transversal |
| **US-065** | Aucune suppression physique des données financières | E11 Transversal | **Technique** | Aucune (règle d'annulation logique) | `store/financeStore.ts` | **Indispensable** | Transversal |
| **US-066** | Installation et exécution autonome hors-ligne (< 30 min) | E11 Transversal | **Technique** | Aucune (bundle autonome hors-ligne) | `Vite + React + WOFF2 local` | Important | Transversal |
