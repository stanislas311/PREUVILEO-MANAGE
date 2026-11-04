# Tableau de Couverture des User Stories — PREUVILEO-MANAGE

Ce document référence l'intégralité des 66 user stories du Backlog produit (E1 à E11) réparties sur les 6 lots et le socle transversal.

> [!NOTE]
> **Méthode de validation des maquettes** : Conformément aux consignes, la colonne « Écran dans la maquette » est vérifiée et confirmée **lot par lot**, en ouvrant uniquement les écrans du lot concerné au moment où il est abordé afin d'optimiser les ressources. Les écrans de *Connexion*, *Tableau de bord* et *Loyers* ont été inspectés en premier pour extraire les design tokens réels.

---

## Règles Métier Clés Appliquées au Tableau

1. **Frais d'entrée** (US-036) : Le montant global équivaut à 1 mois de loyer. La répartition entre 2 ou 3 parties (démarcheur, propriétaire, entreprise) se saisit librement à chaque dossier, la somme devant égaler le loyer mensuel (pas de pourcentages figés).
2. **Tolérance impayés** (US-048) : Paramètre modifiable par la directrice avec une valeur d'exemple indicative.
3. **Clôture de mois** (US-040) : Les chiffres sont figés, mais une correction ultérieure reste possible et obligatoirement tracée au journal des opérations (non irréversible).
4. **Minimisation des données (Loi 2013-450)** (US-005, US-002) : Recueil strict des données indispensables (pas de « contact d'urgence » locataire ni de « clauses » superflues de mandat).
5. **Pénalité de retard** (US-053) : Taux, base de calcul et périodicité paramétrables, facultative et inactive par défaut.
6. **Récupération mot de passe** (US-015) : Choix de conception par question secrète à confirmer avec la cliente (proposition simulée en l'absence de serveur mail/SMS).

---

## Synthèse globale

| Lot | Nom du Lot | Épopées couvertes | Nb Stories | Indispensables | Importantes |
|---|---|---|---|---|---|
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

| ID | Titre de la Story | Épopée | Écran dans la maquette | Écran ou composant à créer | Priorité | Lot |
|---|---|---|---|---|---|---|
| **US-001** | Créer, modifier et archiver un propriétaire | E1 Référentiels | **Oui** (`Propriétaires.png`) | `OwnerListPage`, `OwnerModalForm`, `OwnerArchiveDialog` | Indispensable | Lot 1 |
| **US-002** | Enregistrer le mandat d'un propriétaire (taux, dates) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `MandatFormModal`, `MandatHistoryTable` (10% par défaut) | Indispensable | Lot 1 |
| **US-003** | Créer une propriété rattachée à un propriétaire (ou RAMIA) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `PropertyListPage`, `PropertyModalForm`, badge RAMIA GROUP | Indispensable | Lot 1 |
| **US-004** | Créer les logements d'une propriété (loyer, compteurs) | E1 Référentiels | **Oui** (`Propriété et logements.png`) | `UnitModalForm`, `UnitListTable` | Indispensable | Lot 1 |
| **US-005** | Créer et modifier un locataire (pièce identité, profession) | E1 Référentiels | **Oui** (`Locataires.png`) | `TenantListPage`, `TenantModalForm` | Indispensable | Lot 1 |
| **US-006** | Créer un bail, le renouveler et le clôturer à la sortie | E1 Référentiels | **Oui** (`Dossier locataire.png`) | `LeaseCreateModal`, `LeaseRenewModal`, `LeaseCloseModal` | Indispensable | Lot 1 |
| **US-007** | Enregistrer l'état des lieux d'entrée et de sortie (photos) | E1 Référentiels | **Partiel** (onglets & liens dans `Dossier locataire.png`) | `InspectionModal` (descriptif, photos, comparatif entrée/sortie) | Important | Lot 1 |
| **US-008** | Modifier le loyer d'un bail sans toucher au passé | E1 Référentiels | **Non** | `RentRevisionModal` (effet sur échéances futures uniquement) | Important | Lot 1 |
| **US-009** | Rechercher et filtrer les fiches (situation en < 30 s) | E1 Référentiels | **Oui** (barres de filtres sur toutes les pages) | `GlobalSearchBar` (en-tête), `FilterBar` multi-critères | Indispensable | Lot 1 |
| **US-010** | Compte unique à l'installation (Mme Guei directrice) | E2 Sécurité | **Oui** (`Connexion.png`, `Administration.png`) | `AuthContext`, amorçage admin par défaut, verrou premier setup | Indispensable | Lot 1 |
| **US-011** | Authentification par identifiant et mot de passe & blocage | E2 Sécurité | **Oui** (`Connexion.png`) | `LoginPage`, compteur d'échecs, alerte blocage (paramétrable) | Indispensable | Lot 1 |
| **US-012** | Créer, modifier, désactiver/supprimer un utilisateur | E2 Sécurité | **Oui** (`Administration.png`) | `UserManagementTab`, `UserModalForm`, protection compte directrice | Indispensable | Lot 1 |
| **US-013** | Créer et modifier les rôles (grille par fonction) | E2 Sécurité | **Oui** (`Administration.png`) | `RolesPermissionsTab` (matrice : Aucun, Lecture, Modification) | Indispensable | Lot 1 |
| **US-014** | Restreindre un utilisateur à certaines propriétés | E2 Sécurité | **Oui** (`Administration.png`) | `PropertyAssignmentModal` (scope d'affectation par gestionnaire) | Important | Lot 1 |
| **US-015** | Protéger compte directrice et récupérer mot de passe | E2 Sécurité | **Oui** (`Administration.png`, `Connexion.png`) | `PasswordRecoveryModal` (question secrète), verrou d'intégrité admin | Indispensable | Lot 1 |
| **US-016** | Consulter le journal des opérations sensibles | E2 Sécurité | **Oui** (`Administration.png`) | `AuditLogTab` (table immuable, filtres utilisateur/date/action) | Important | Lot 1 |
| **US-017** | Régler les paramètres de l'application | E2 Sécurité | **Oui** (`Paramètres.png`) | `SettingsPage` (taux 10%, départ quittances, tolérance, pénalité) | Important | Lot 1 |
| **US-018** | Génération automatique des échéances mensuelles | E3 Loyers | **Système** (visible dans `Loyers.pdf`) | Service `scheduleService.generateMonthlyDueDates()`, statut `A_ECHOIR` | Indispensable | Lot 2 |
| **US-019** | Enregistrer un paiement (≤ 5 champs) | E3 Loyers | **Oui** (`Enregistrer un paiement.pdf`) | `PaymentModalForm` (locataire, montant, date, mode, ref MM) | Indispensable | Lot 2 |
| **US-020** | Paiement partiel, multiple ou en avance (FIFO) | E3 Loyers | **Partiel** (aperçu dans modale paiement) | `PaymentAllocationPreview`, calcul reste dû et report en avance | Indispensable | Lot 2 |
| **US-021** | Avertissement de doublon probable avant validation | E3 Loyers | **Non** | `DuplicateWarningBanner` / modal dialogue avec `confirmerDoublon` | Important | Lot 2 |
| **US-022** | Consulter la situation complète d'un locataire | E3 Loyers | **Oui** (`Dossier locataire.pdf`) | `TenantDetailPage` (onglets Infos, Bail, Paiements, Caution, Impayés) | Indispensable | Lot 2 |
| **US-023** | Annuler un paiement saisi par erreur (avec motif) | E3 Loyers | **Non** | `PaymentCancelModal` (motif obligatoire, conservation numéro, audit) | Important | Lot 2 |
| **US-024** | Tableau des loyers du mois par propriété | E3 Loyers | **Oui** (`Loyers.pdf`) | `RentManagementPage` (sélecteur mois/propriété, KPI loyers, table) | Indispensable | Lot 2 |
| **US-025** | Éditer une quittance pour chaque encaissement | E3 Loyers | **Oui** (`Quittance de loyer.pdf`) | `ReceiptViewerModal`, modèle conforme Annexe B (7 chiffres) | Indispensable | Lot 2 |
| **US-026** | Montant quittance en chiffres et toutes lettres | E3 Loyers | **Oui** (`Quittance de loyer.pdf`) | Utilitaire `formatAmountInFrenchWords()`, affichage formaté | Indispensable | Lot 2 |
| **US-027** | Numéros de quittance séquentiels sans trou | E3 Loyers | **Système** | Service `receiptNumberingService` (compteur atomique simulant lock) | Indispensable | Lot 2 |
| **US-028** | Imprimer ou exporter quittance PDF & Duplicata | E3 Loyers | **Oui** (`Quittance de loyer.pdf`) | `ReceiptPrintView` (mise en page A4, filigrane DUPLICATA, export) | Indispensable | Lot 2 |
| **US-029** | Annuler une quittance (numéro conservé, ANNULÉE) | E3 Loyers | **Non** | `ReceiptCancelModal`, filigrane rouge "ANNULÉE", motif d'annulation | Important | Lot 2 |
| **US-030** | Enregistrer caution et avance à l'entrée | E4 Cautions | **Partiel** (`Dossier locataire.pdf`) | Champs dans `LeaseCreateModal`, génération quittances dédiées | Indispensable | Lot 2 |
| **US-031** | Consulter solde et historique de la caution | E4 Cautions | **Oui** (onglet Caution dans Dossier) | `DepositTrackingTab` (solde initial, retenues travaux, solde net) | Indispensable | Lot 2 |
| **US-032** | Imputation automatique des mois d'avance | E4 Cautions | **Système** | Logique métier dans `leaseService` (solde les 2 premières échéances) | Important | Lot 2 |
| **US-033** | Calculer caution à restituer à la sortie | E4 Cautions | **Partiel** | `DepositRefundModal` (Caution − Travaux = Restitué), reçu restitution | Important | Lot 2 |
| **US-034** | Calculer frais d'agence selon mandat (10% défaut) | E5 Frais & Versements | **Partiel** (affiché dans `Versements.pdf`) | Fonction métier `calculateAgencyFees()`, exclusion RAMIA GROUP | Indispensable | Lot 3 |
| **US-035** | Conserver taux appliqué sur chaque versement | E5 Frais & Versements | **Système** | Attribut figé `tauxApplique` dans entité `Versement` | Indispensable | Lot 3 |
| **US-036** | Enregistrer frais d'entrée et répartir (2 ou 3) | E5 Frais & Versements | **Non** | `EntryFeeSplitModal` (démarcheur, propriétaire, entreprise) | Important | Lot 3 |
| **US-037** | Calculer montant à verser (Loyers - Frais - Travaux) | E5 Frais & Versements | **Oui** (`Versements.pdf`) | Moteur de calcul `calculateDisbursementAmount()`, tests unitaires | Indispensable | Lot 3 |
| **US-038** | Générer relevé de propriétaire pour une période | E5 Frais & Versements | **Oui** (`Relevé propriétaire.pdf`) | `OwnerStatementModal` (format A4, tableau par bien, export PDF) | Indispensable | Lot 3 |
| **US-039** | Enregistrer versement propriétaire (à verser → versé) | E5 Frais & Versements | **Oui** (`Versements.pdf`) | `DisbursementValidationModal` (date, mode, ref, validation admin) | Indispensable | Lot 3 |
| **US-040** | Valider et clôturer un mois (figer les chiffres) | E5 Frais & Versements | **Partiel** (bouton sur `Loyers.pdf`) | `MonthCloseModal` (contrôle des impayés, confirmation irréversible) | Important | Lot 3 |
| **US-041** | Liste des versements à faire avant le 15 | E5 Frais & Versements | **Oui** (`Versements.pdf`) | Filtre et badges d'alerte `DisbursementsDueBefore15`, tri d'urgence | Important | Lot 3 |
| **US-042** | Enregistrer travaux sur propriété ou logement | E6 Travaux | **Oui** (`Travaux.pdf`) | `WorkOrderListPage`, `WorkOrderModalForm` (propriété, logement, montant) | Indispensable | Lot 3 |
| **US-043** | Joindre justificatifs des travaux (devis, factures) | E6 Travaux | **Partiel** | `AttachmentUploader` (devis, facture, photos avant/après) | Important | Lot 3 |
| **US-044** | Déduire travaux du versement ou de la caution | E6 Travaux | **Système** | Indicateur `estRemiseEnEtat` : déduction Versement OU déduction Caution | Indispensable | Lot 3 |
| **US-045** | Repérage automatique quotidien retards (dès le 11) | E7 Impayés | **Système** (affiché dans `Impayés.pdf`) | Service `arrearsDetectorService` (alerte dès le lendemain du 10) | Indispensable | Lot 4 |
| **US-046** | Afficher la liste des retards et impayés | E7 Impayés | **Oui** (`Impayés.pdf`) | `ArrearsListPage` (jours retard, montants, locataires, sévérité) | Indispensable | Lot 4 |
| **US-047** | Proposer une relance dès 1 jour de retard (copie) | E7 Impayés | **Partiel** | `ReminderModal` (message pré-rédigé personnalisé, bouton copier) | Important | Lot 4 |
| **US-048** | Proposer ouverture dossier impayé si tolérance > | E7 Impayés | **Partiel** | Bannière et bouton `OpenArrearsCaseModal` (défaut > 30 jours) | Indispensable | Lot 4 |
| **US-049** | Suivi du dossier d'étape en étape (stepper) | E7 Impayés | **Partiel** (ébauche dans `Impayés.pdf`) | `ArrearsCaseTimeline` (Relance, Sommation, Mise demeure, Huissier, Issue) | Indispensable | Lot 4 |
| **US-050** | Produire courriers pré-remplis de mise en demeure | E7 Impayés | **Non** | `LetterGeneratorModal` (modèles de lettres officiels, aperçu, PDF) | Important | Lot 4 |
| **US-051** | Enregistrer frais de procédure (imputés proprio) | E7 Impayés | **Non** | `ProcedureFeeModalForm` (frais huissier/justice rattachés au dossier) | Important | Lot 4 |
| **US-052** | Enregistrer issue dossier (expulsion ou justice) | E7 Impayés | **Non** | `ArrearsCaseCloseModal` (Règlement, Expulsion sans recouv., Justice) | Indispensable | Lot 4 |
| **US-053** | Paramétrer pénalité de retard facultative | E7 Impayés | **Partiel** (onglet paramètres) | Section pénalités dans `SettingsPage` + calcul conditionnel | Important | Lot 4 |
| **US-054** | Importer fichier Excel (analyse, anomalies, annulation) | E8 Reprise Excel | **Partiel** (onglet dans `Administration.pdf`) | `ExcelImportWizard` (1. Sélection, 2. Analyse, 3. Rapport anomalies, 4. Validation/Annulation) | Indispensable | Lot 4 |
| **US-055** | Tableau de bord du mois (KPIs, alertes, graphiques) | E9 Tableau de bord | **Oui** (`Tableau de bord.pdf` 2 pages) | `DashboardPage` (KPIs, alertes 15 du mois/retards, encaissements) | Important | Lot 5 |
| **US-056** | Exporter les listes et relevés en PDF et Excel | E9 Reporting | **Partiel** | Utilitaires `exportToPdf()` et `exportToExcel()` sur chaque tableau | Important | Lot 5 |
| **US-057** | État journalier des encaissements (caisse jour) | E9 Reporting | **Non** | `DailyCollectionsModalPage` (filtre par date, total espèces/MM) | Important | Lot 5 |
| **US-058** | Lancer sauvegarde manuelle et restaurer | E9 Sauvegardes | **Partiel** (onglet dans `Administration.pdf`) | `BackupRestoreTab` (génération JSON/fichier, import restauration, avertissement) | Indispensable | Lot 5 |
| **US-059** | Marquer un logement comme vacant | E10 Vacants | **Oui** (`Vacants et candidats.pdf`) | Badge et statut `VACANT`, date libération, loyer demandé | Important | Lot 6 |
| **US-060** | Enregistrer une demande de visite | E10 Vacants | **Oui** (`Vacants et candidats.pdf`) | `VisitRequestModal` (candidat, téléphone, canal, date/heure, agent) | Important | Lot 6 |
| **US-061** | Suivre un candidat jusqu'à la décision | E10 Vacants | **Oui** (`Vacants et candidats.pdf`) | `CandidateTrackingTable` (statuts : Planifiée, Effectuée, Annulée) | Important | Lot 6 |
| **US-062** | Transformer un candidat retenu en locataire | E10 Vacants | **Partiel** (bouton sur la maquette) | `ConvertCandidateModal` (pré-remplissage locataire + formulaire bail) | Important | Lot 6 |
| **US-063** | Voir la durée de vacance de chaque logement | E10 Vacants | **Partiel** | Calcul et affichage "Vacant depuis X jours" sur cartes et tableau | Important | Lot 6 |
| **US-064** | Calculs en entiers FCFA avec tests automatiques Vitest | E11 Transversal | **Système / Technique** | Bibliothèque utilitaire `financialCalculations.ts` + tests Vitest exhaustifs | Indispensable | Transversal |
| **US-065** | Aucune suppression physique des données financières | E11 Transversal | **Système / Technique** | Règles d'annulation logique (`annule: true`) sur paiements, quittances, versements | Indispensable | Transversal |
| **US-066** | Installation et exécution autonome hors-ligne (< 30 min) | E11 Transversal | **Système / Technique** | Bundle React + Vite, polices locales embarquées, zéro dépendance CDN | Important | Transversal |

---

## Bilan des priorités du Backlog
- **Stories Indispensables** : 39 (à réaliser en priorité absolue dans chaque lot)
- **Stories Importantes** : 27 (complètent l'ergonomie et les cas particuliers)
- **Couverture totale** : 66 / 66 user stories.
