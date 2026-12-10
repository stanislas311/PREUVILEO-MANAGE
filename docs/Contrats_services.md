# Contrats de services — préparation du back-end

> Statut : document de travail pour les phases B (OpenAPI), C (Express/PostgreSQL) et D (documentation API).
> Source de vérité du comportement actuel : `src/services/` et `src/types/`.
> Objectif : figer les entrées, sorties, erreurs et invariants que le futur serveur devra reproduire, sans modifier le comportement de l'interface locale.

---

## 1. Principes

1. **Frontière unique** : les composants React n'accèdent jamais directement aux données. Ils passent par le store (`src/store/`) qui orchestre les services (`src/services/`). Le futur client HTTP devra conserver cette frontière : l'interface continue d'appeler des opérations typées, pas des URL.
2. **Pas de changement de comportement en phase A** : les services actuels restent la référence. La phase C remplace l'adaptateur de persistance, pas les règles métier.
3. **Résultats discriminés** : les opérations qui peuvent échouer retournent déjà `{ ok: true, ... } | { ok: false, error: string }`. Le serveur doit conserver cette sémantique dans le corps JSON.
4. **Atomicité** : paiement, annulation, activation de bail, attribution/libération de logement, clôture de mois et import sont transactionnels. Aucun numéro de quittance ne doit être consommé si l'opération échoue.
5. **Traçabilité** : toute opération financière ou sensible écrit une ligne dans le journal (`JournalOperation`).
6. **Monnaie** : tous les montants sont des **entiers FCFA**. Aucun flottant, aucun arrondi implicite.
7. **Dates** : dates métier `AAAA-MM-JJ`, horodatages `ISO 8601` pour le journal et les sessions.

---

## 2. Conventions d'échange proposées

### 2.1 Succès

```json
{ "data": { } }
```

ou directement l'objet métier pour les endpoints unitaires. Les listes paginées utilisent :

```json
{
  "data": [],
  "page": 1,
  "pageSize": 50,
  "total": 0
}
```

### 2.2 Erreur

Le front actuel manipule `{ ok: false, error: string }`. Le serveur normalise en :

```json
{
  "error": {
    "code": "PAYMENT_DUPLICATE",
    "message": "Un paiement identique existe déjà.",
    "details": { "paiementExistantId": 42 }
  }
}
```

Codes HTTP attendus :

| Code | Usage |
|---|---|
| `400` | Corps invalide, champ obligatoire manquant, montant non entier. |
| `401` | Session absente, expirée ou verrouillée. |
| `403` | Droit insuffisant ou propriété hors périmètre. |
| `404` | Entité introuvable. |
| `409` | Conflit métier : doublon, numéro déjà consommé, mois déjà clôturé, logement non vacant. |
| `422` | Règle métier violée avec message exploitable (ex. motif d'annulation vide). |
| `500` | Erreur interne ; aucun détail sensible renvoyé. |

### 2.3 Authentification et droits

- Session par jeton opaque (`Authorization: Bearer <token>`) ou cookie `HttpOnly` ; à trancher en phase C.
- Chaque route vérifie un droit `fonction` + `niveau` (`AUCUN`, `LECTURE`, `MODIFICATION`) et le périmètre `proprietesAutorisees`.
- La directrice (`Administrateur`) est protégée : pas de désactivation, de rétrogradation ni de blocage.
- Les contrôles d'interface ne sont jamais une frontière de sécurité.

---

## 3. Modèle de données de référence

| Domaine | Types | Statuts |
|---|---|---|
| Référentiels | `Proprietaire`, `Mandat`, `Propriete`, `Logement`, `PhotoPropriete` | `StatutLogement` : `OCCUPE`, `VACANT`, `EN_TRAVAUX` |
| Locataires et baux | `Locataire`, `Bail`, `EtatDesLieux`, `Caution`, `FraisEntree` | `StatutBail` : `ACTIF`, `TERMINE` ; `StatutCaution` : `ACTIVE`, `RESTITUEE`, `RESTITUEE_PARTIELLEMENT` |
| Loyers | `Echeance`, `Paiement`, `Quittance`, `AffectationPaiement`, `AvanceLoyer` | `StatutEcheance` : `A_ECHOIR`, `IMPAYEE`, `PARTIELLE`, `SOLDEE` |
| Versements | `Versement`, `MoisCloture` | `StatutVersement` : `A_VERSER`, `VERSE` |
| Travaux | `Travaux` | `StatutTravaux` : `EN_COURS`, `TERMINE` |
| Impayés | `DossierImpaye`, `EtapeImpayeHistorique` | `EtapeImpaye`, `IssueImpaye` |
| Vacants | `Candidat`, `EncaissementVisite` | `StatutVisite` : `PLANIFIEE`, `EFFECTUEE`, `ANNULEE`, `ACCEPTEE` |
| Sécurité | `Utilisateur`, `Role`, `DroitFonction`, `JournalOperation` | `NiveauDroit` |
| Import | `ImportBatch`, `AnomalieImport` | `VALIDE`, `ANNULE_ROLLBACK` |
| Configuration | `ConfigurationApp` | thème `light`, `dark`, `system` |

Les identifiants sont numériques, sauf `PhotoPropriete.id` et `ImportBatch.id` (chaînes).

---

## 4. Contrats par domaine

### 4.1 Authentification et sécurité

**Fichiers** : `src/services/passwordService.ts`, actions `src/store/actions/authActions.ts`.

```ts
estMotDePasseHache(value: string | undefined | null): boolean
hasherMotDePasse(motDePasse: string, iterations?: number): Promise<string>
verifierMotDePasse(motDePasse: string, hashStocke: string | null | undefined): Promise<boolean>
genererMotDePasseTemporaire(longueur = 14): string
validerNouveauMotDePasse(nouveau: string, ancien?: string): string | null
```

Invariants :

- Hachage PBKDF2-SHA256 avec sel aléatoire ; format `pbkdf2_sha256$<iterations>$<sel>$<hash>`.
- Aucun mot de passe en clair persisté.
- Après `maxEchecsConnexion` échecs, le compte est bloqué ; la directrice le débloque.
- Un mot de passe temporaire force `doitChangerMotDePasse`.
- Toute création/réinitialisation d'accès exige la ressaisie du mot de passe de la directrice.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | public | Identifiant + mot de passe ; renvoie session et utilisateur. |
| `POST` | `/api/auth/logout` | authentifié | Ferme la session. |
| `GET` | `/api/auth/me` | authentifié | Utilisateur courant, droits, périmètre. |
| `POST` | `/api/auth/change-password` | authentifié | Ancien + nouveau mot de passe. |
| `POST` | `/api/auth/unlock` | Administrateur | Débloque un compte après vérification. |
| `POST` | `/api/auth/reset-password` | Administrateur | Réinitialisation avec mot de passe temporaire. |

### 4.2 Propriétaires, propriétés et logements

**Fichiers** : `src/services/propertyService.ts`, `src/services/unitLifecycleService.ts`, `src/services/photoStorage.ts`, actions `referenceActions.ts` et `lifecycleActions.ts`.

```ts
creerProprieteAvecLogements(params): Promise<ResultatCreationPropriete>
modifierProprieteAvecLogements(params): Promise<ResultatModificationPropriete>
attribuerLogementAtomic(snapshot, input): AttribuerLogementResult
libererLogementAtomic(snapshot, input): LibererLogementResult
```

Règles :

- `code` propriétaire `PROP-XXXX`, propriété `BIEN-XXXX`, logement unique dans la propriété.
- Un propriétaire `estRamiaGroup` n'a ni mandat ni frais d'agence.
- Un logement ne peut être attribué que s'il est `VACANT` ; la libération passe le bail à `TERMINE`, le logement à `VACANT` et calcule la restitution de caution.
- L'attribution peut créer un locataire à partir d'un candidat ou d'un formulaire direct, puis activer le bail, les échéances, la caution, l'avance et les quittances d'entrée dans une seule transaction.
- La libération refuse ou alerte si des impayés subsistent ; elle peut déduire des travaux de remise en état.
- Les photos sont stockées localement en phase A (IndexedDB) ; en phase C elles passeront par un stockage de fichiers.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/proprietaires` | `PROPRIETAIRES:LECTURE` | Liste filtrable (archivés inclus sur demande). |
| `POST` | `/api/proprietaires` | `PROPRIETAIRES:MODIFICATION` | Création. |
| `PATCH` | `/api/proprietaires/:id` | `PROPRIETAIRES:MODIFICATION` | Modification. |
| `POST` | `/api/proprietaires/:id/archive` | `PROPRIETAIRES:MODIFICATION` | Archivage logique. |
| `GET` | `/api/proprietes` | `PROPRIETAIRES:LECTURE` | Liste avec filtre périmètre. |
| `POST` | `/api/proprietes` | `PROPRIETAIRES:MODIFICATION` | Création avec logements. |
| `PUT` | `/api/proprietes/:id` | `PROPRIETAIRES:MODIFICATION` | Modification avec logements. |
| `POST` | `/api/logements/:id/attribution` | `LOCATAIRES:MODIFICATION` | Attribution atomique. |
| `POST` | `/api/logements/:id/liberation` | `LOCATAIRES:MODIFICATION` | Libération atomique. |
| `GET` | `/api/proprietes/:id/photos` | `PROPRIETAIRES:LECTURE` | Photos. |
| `POST` | `/api/proprietes/:id/photos` | `PROPRIETAIRES:MODIFICATION` | Ajout. |
| `DELETE` | `/api/proprietes/:id/photos/:photoId` | `PROPRIETAIRES:MODIFICATION` | Suppression. |

### 4.3 Locataires, baux et cautions

**Fichiers** : `src/services/leaseService.ts`, `src/services/identityDocumentService.ts`.

```ts
generateEcheancesForBail(bailId, loyer, dateEntree, dateSortie, startId, dureeMoisDefaut = 12): Echeance[]
ensureEcheancesForMonth(baux, echeances, mois, annee, nextIdStart): { echeances; added; nextId }
activateLease(input: LeaseActivationInput): LeaseActivationResult
validerPieceIdentite(saisie: PieceIdentiteSaisie): ResultatValidationPieceIdentite
```

Règles :

- Les échéances sont mensuelles, au 10, sur la durée du bail (12 mois par défaut).
- `activateLease` génère bail, échéances, caution, avance, paiements et quittances d'entrée ; l'avance solde les premières échéances en FIFO.
- Caution par défaut 2 mois, avance 2 mois, frais d'entrée 1 mois ; répartition en 2 ou 3 parties dont la somme égale les frais.
- La révision de loyer ne touche jamais les échéances passées (règle à porter côté serveur).
- La pièce d'identité est validée selon son type (CNI, Passeport, Attestation).

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/locataires` | `LOCATAIRES:LECTURE` | Liste filtrable. |
| `POST` | `/api/locataires` | `LOCATAIRES:MODIFICATION` | Création. |
| `PATCH` | `/api/locataires/:id` | `LOCATAIRES:MODIFICATION` | Modification. |
| `GET` | `/api/baux` | `LOCATAIRES:LECTURE` | Liste filtrable. |
| `POST` | `/api/baux` | `LOCATAIRES:MODIFICATION` | Activation atomique. |
| `POST` | `/api/baux/:id/renouvellement` | `LOCATAIRES:MODIFICATION` | Renouvellement. |
| `POST` | `/api/baux/:id/cloture` | `LOCATAIRES:MODIFICATION` | Clôture et restitution. |
| `GET` | `/api/baux/:id/echeances` | `PAIEMENTS:LECTURE` | Échéances du bail. |
| `POST` | `/api/baux/:id/etats-des-lieux` | `LOCATAIRES:MODIFICATION` | Entrée/sortie. |

### 4.4 Paiements, quittances et annulations

**Fichiers** : `src/services/paymentService.ts`, `src/services/quittanceNumberService.ts`, actions `paymentActions.ts`.

```ts
checkDuplicatePayment(paiements, locataireId, montant, datePaiement): DuplicateWarning
previewAllocation(echeancesBail, montant): AllocationPreview
commitPaymentAtomic(snap: PaymentSnapshot, input: PaymentInput, options?): CommitResult
cancelPaymentAtomic(snap, paiementId, motif, utilisateurId): CommitResult
cancelQuittance(quittances, quittanceId, motif): { ok: true; quittances } | { ok: false; error }
markQuittanceDuplicata(q: Quittance): Quittance
formatNumeroQuittance(numero: number): string
createQuittanceNumberCounter(prochainInitial: number): QuittanceNumberCounter
```

Règles :

- Répartition FIFO sur les échéances non soldées, de la plus ancienne à la plus récente.
- Un surplus devient une `AvanceLoyer`.
- Un doublon probable (même locataire, même montant, même date) exige `confirmeDoublon`.
- Le numéro de quittance est séquentiel, sur 7 chiffres, consommé uniquement après succès ; un échec ne doit pas créer de trou.
- L'annulation est logique : le paiement et la quittance sont marqués annulés, le motif est obligatoire, les échéances sont restaurées via `affectations`, le numéro est conservé.
- Une quittance annulée reste imprimable avec filigrane `ANNULÉE` ; un duplicata est marqué `estDuplicata`.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `POST` | `/api/paiements/preview` | `PAIEMENTS:LECTURE` | Aperçu FIFO sans écriture. |
| `POST` | `/api/paiements` | `PAIEMENTS:MODIFICATION` | Enregistrement atomique. |
| `POST` | `/api/paiements/:id/annulation` | `PAIEMENTS:MODIFICATION` | Annulation avec motif. |
| `GET` | `/api/quittances` | `PAIEMENTS:LECTURE` | Liste filtrable. |
| `GET` | `/api/quittances/:id` | `PAIEMENTS:LECTURE` | Détail imprimable. |
| `POST` | `/api/quittances/:id/duplicata` | `PAIEMENTS:LECTURE` | Marquage duplicata. |
| `POST` | `/api/quittances/:id/annulation` | `PAIEMENTS:MODIFICATION` | Annulation avec motif. |
| `GET` | `/api/echeances` | `PAIEMENTS:LECTURE` | Situation des loyers. |

### 4.5 Versements, frais et clôture de mois

**Fichiers** : `src/services/disbursementService.ts`, `src/services/lot3AccountingService.ts`, actions `accountingActions.ts`.

```ts
computeOwnerStatement(params): OwnerStatement
datePrevisionnelleVersement(mois, annee): string
statementToVersement(statement, id): Versement | null
computeMonthlyDisbursementSummary(params): MonthlyDisbursementSummary
calculateFrozenMonthTotals(echeances, mois, annee): FrozenMonthTotals
isMonthClosed(closures, date): boolean
correctFrozenMonthTotals(closure, totals, reason, roleName): ...
validerVersementAutorise(versements, versementId, data, roleName, userId): ...
accordProprietaireRequis(montant, seuil): boolean
travauxImputesSurCaution(travaux, bailId): number
validateWorkAllocation(work, baux): { ok } | { ok: false; error }
```

Règles :

- `montantAVerser = loyersEncaisses - fraisAgence - montantTravaux`.
- Le taux de commission est figé sur chaque `Versement`.
- Date prévisionnelle : le 15 du mois suivant.
- La validation d'un versement est réservée à la directrice.
- Un mois clôturé fige les totaux ; une correction ultérieure est possible mais réservée à la directrice et tracée.
- Les travaux de remise en état sont imputés sur la caution ou déduits du versement selon le cas ; un justificatif est obligatoire.
- L'accord propriétaire est requis selon `seuilAccordTravauxFCFA`.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/versements` | `VERSEMENTS:LECTURE` | Liste par mois/propriétaire. |
| `GET` | `/api/versements/releve` | `VERSEMENTS:LECTURE` | Relevé propriétaire. |
| `POST` | `/api/versements` | `VERSEMENTS:MODIFICATION` | Génération des lignes du mois. |
| `POST` | `/api/versements/:id/validation` | `VERSEMENTS:MODIFICATION` | Directrice uniquement. |
| `POST` | `/api/mois/:annee/:mois/cloture` | `VERSEMENTS:MODIFICATION` | Clôture. |
| `PATCH` | `/api/mois/:annee/:mois/cloture` | `VERSEMENTS:MODIFICATION` | Correction tracée. |
| `GET` | `/api/travaux` | `TRAVAUX:LECTURE` | Liste. |
| `POST` | `/api/travaux` | `TRAVAUX:MODIFICATION` | Création avec justificatif. |

### 4.6 Impayés

**Fichiers** : `src/services/arrearsService.ts`, actions `arrearsActions.ts`.

```ts
montantEligiblePourDossier(echeances, bailId, dateReference, toleranceJours): number
ouvrirDossier(dossiers, input): OpenArrearsResult
avancerDossier(dossiers, historique, input): AdvanceArrearsResult
cloturerDossier(dossiers, dossierId, issue, date, commentaire?): ...
cloturerDossiersRegles(dossiers, echeances, baux, locataireId, date): DossierImpaye[]
```

Règles :

- Le retard n'est pas stocké : il est calculé à partir de la date de référence et de la date limite (10).
- Une échéance non soldée est en retard dès le 11 ; la tolérance paramétrable conditionne l'ouverture d'un dossier.
- Les étapes sont historisées (`RELANCE`, `SOMMATION`, `MISE_EN_DEMEURE`, `HUISSIER`, `ISSUE`).
- Les frais de procédure sont imputés au propriétaire.
- L'issue est obligatoire pour clôturer (`REGLEMENT`, `EXPULSION_SANS_RECOUVREMENT`, `POURSUITE_EN_JUSTICE`).
- Les dossiers se ferment automatiquement lorsque l'impayé est réglé.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/impayes` | `IMPAYES:LECTURE` | Liste des retards et dossiers. |
| `POST` | `/api/impayes` | `IMPAYES:MODIFICATION` | Ouverture d'un dossier. |
| `POST` | `/api/impayes/:id/etapes` | `IMPAYES:MODIFICATION` | Avancement. |
| `POST` | `/api/impayes/:id/cloture` | `IMPAYES:MODIFICATION` | Issue. |
| `GET` | `/api/impayes/:id/historique` | `IMPAYES:LECTURE` | Étapes. |

### 4.7 Logements vacants et candidats

**Fichiers** : `src/services/vacancyService.ts`, actions `vacancyActions.ts`.

```ts
collecterFraisVisite(input): EncaissementVisiteResult
peutTransformerCandidat(candidat): boolean
creerLocataireDepuisCandidat(candidat, locataireId, code, dateCreation): ...
```

Règles :

- Les frais de visite ne sont encaissables qu'après un statut `ACCEPTEE`.
- La transformation en locataire exige un candidat accepté et des frais encaissés.
- Le bail est ensuite activé via le parcours d'attribution.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/vacants` | `VACANTS:LECTURE` | Logements vacants et durée. |
| `GET` | `/api/candidats` | `VACANTS:LECTURE` | Liste. |
| `POST` | `/api/candidats` | `VACANTS:MODIFICATION` | Demande de visite. |
| `PATCH` | `/api/candidats/:id/statut` | `VACANTS:MODIFICATION` | Statut de visite. |
| `POST` | `/api/candidats/:id/frais-visite` | `VACANTS:MODIFICATION` | Encaissement. |
| `POST` | `/api/candidats/:id/transformation` | `VACANTS:MODIFICATION` | Création locataire + bail. |

### 4.8 Import Excel

**Fichiers** : `src/services/excelImportService.ts`, `src/services/importBatchService.ts`, actions `importActions.ts`.

```ts
analyserFichierExcel(buffer: ArrayBuffer, fichierNom?: string): AnalyseImportResult
annulerLotImport(batch, locataires, logements, baux): { locataires; logements; baux; batch }
```

Règles :

- L'analyse ne doit rien écrire en base.
- Anomalies détectées : zéro ambigu, paiement avance/double, caution en texte, téléphone doublon, total incohérent.
- L'import crée un `ImportBatch` et permet une annulation de bloc (`ANNULE_ROLLBACK`) sans suppression physique des données financières.

Endpoints proposés :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `POST` | `/api/import/analyse` | `ADMINISTRATION:MODIFICATION` | Analyse sans écriture. |
| `POST` | `/api/import/execution` | `ADMINISTRATION:MODIFICATION` | Import atomique. |
| `POST` | `/api/import/:batchId/annulation` | `ADMINISTRATION:MODIFICATION` | Rollback du lot. |

### 4.9 Sauvegarde et restauration

**Fichiers** : `backend/src/services/backup.ts`, `backend/src/routes/backupRoutes.ts` et `backend/src/server.ts`.

```ts
createBackup(pool, options): Promise<BackupRow>
verifyBackupArchive(archivePath): Promise<VerifiedBackup>
restoreVerifiedBackup(pool, verified): Promise<void>
applyBackupRetention(pool, retention): Promise<void>
removeBackup(pool, id): Promise<BackupRow>
```

Règles :

- Archive `.tar.gz` au format `PREUVILEO_BACKUP_ARCHIVE_V1`, contenant `manifest.json`, `database.dump` et `storage/`.
- Le manifeste expose la date, les migrations appliquées, les tailles et l’empreinte SHA-256 vérifiée avant toute écriture.
- Les anciens fichiers `.dump` ne sont pas restaurables depuis l’interface ; voir `docs/Front_API.md` pour la procédure manuelle avec `pg_restore` et la restauration séparée de `storage/`.
- La restauration exige le mot de passe de la directrice et la confirmation `RESTAURER`, crée une sauvegarde de sécurité et réinsère les enregistrements de sauvegarde après remplacement de la base.
- La rétention par défaut est de 30 sauvegardes manuelles et automatiques ; les sauvegardes de sécurité sont exclues de la rotation et supprimables manuellement avec confirmation.
- La sauvegarde automatique est planifiée à 20:00 par défaut ; si l’heure est manquée, elle est rattrapée au prochain démarrage de l’application.
- Toutes les routes ci-dessous sont réservées à la directrice et auditées.

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/api/backups` | Lister les sauvegardes. |
| `POST` | `/api/backups` | Créer une sauvegarde manuelle. |
| `GET` | `/api/backups/:id/download` | Télécharger une archive. |
| `POST` | `/api/backups/:id/restore` | Restaurer une sauvegarde enregistrée. |
| `POST` | `/api/backups/restore-upload` | Restaurer depuis un fichier téléversé avec progression. |
| `DELETE` | `/api/backups/:id` | Supprimer une sauvegarde de sécurité. |
| `POST` | `/api/backups/test-directory` | Vérifier un dossier de destination. |

### 4.10 Rapports et exports

**Fichier** : `src/services/reportService.ts`, page `src/pages/reports/ReportsPage.tsx` et `reportDatasets.ts`.

```ts
creerClasseurExcel(headers, rows, sheetName): XLSX.WorkBook
creerClasseurRapportEntreprise(options): XLSX.WorkBook
calculerRecapitulatifJournalier(state, date): RecapitulatifJournalier
lignesClotureMois(clotures)
formatModePaiement(mode)
formatMontantRapport(montant)
```

Règles :

- Les exports actuels sont générés côté navigateur avec `xlsx`.
- Les jeux de données sont filtrés selon les droits et le périmètre de biens.
- En phase C, deux options sont possibles : conserver l'export client (le plus simple, hors ligne) ou déplacer la génération côté serveur. La phase B devra trancher et documenter le choix.
- Les PDF restent produits par l'impression navigateur (A4).

Endpoints proposés (si génération serveur) :

| Méthode | Route | Droit | Description |
|---|---|---|---|
| `GET` | `/api/rapports/:type` | `RAPPORTS:LECTURE` | Données du rapport. |
| `GET` | `/api/rapports/:type/export.xlsx` | `RAPPORTS:LECTURE` | Export Excel. |

### 4.11 Pièces d'identité

**Fichier** : `src/services/identityDocumentService.ts`.

Fonctions pures de validation et de configuration d'affichage. Aucun endpoint dédié : la validation est appelée dans la création/modification de locataire et doit être répétée côté serveur avec les mêmes règles.

---

## 5. Invariants transactionnels à porter côté serveur

1. **Paiement** : verrouiller les échéances du bail, appliquer le FIFO, créer paiement + quittance + affectations + avance, consommer le numéro de quittance, écrire le journal, tout dans une transaction.
2. **Annulation de paiement** : vérifier le motif, restaurer les échéances via les affectations, marquer paiement et quittance annulés, conserver le numéro, journaliser.
3. **Activation de bail** : créer bail + échéances + caution + avance + quittances d'entrée + frais d'entrée, passer le logement à `OCCUPE`, journaliser.
4. **Libération** : clôturer le bail, repasser le logement à `VACANT`, calculer la restitution, créer les travaux éventuels, alerter sur les impayés, journaliser.
5. **Clôture de mois** : figer les totaux, empêcher une double clôture, autoriser une correction uniquement pour la directrice avec motif.
6. **Import** : analyse sans écriture, exécution atomique, rollback de bloc.
7. **Numérotation** : compteur persistant, pas de trou, pas de doublon, consommation après commit uniquement.

---

## 6. Correspondance avec l'OpenAPI de la phase B

Chaque service devra être représenté par une opération `operationId` stable :

| Service | `operationId` proposé |
|---|---|
| `commitPaymentAtomic` | `createPayment` |
| `cancelPaymentAtomic` | `cancelPayment` |
| `cancelQuittance` | `cancelReceipt` |
| `previewAllocation` | `previewPaymentAllocation` |
| `activateLease` | `activateLease` |
| `attribuerLogementAtomic` | `assignUnit` |
| `libererLogementAtomic` | `releaseUnit` |
| `computeOwnerStatement` | `getOwnerStatement` |
| `validerVersementAutorise` | `validateDisbursement` |
| `ouvrirDossier` | `openArrearsCase` |
| `avancerDossier` | `advanceArrearsCase` |
| `cloturerDossier` | `closeArrearsCase` |
| `collecterFraisVisite` | `collectVisitFee` |
| `creerLocataireDepuisCandidat` | `convertCandidate` |
| `analyserFichierExcel` | `analyzeImport` |
| `annulerLotImport` | `rollbackImportBatch` |

Le schéma OpenAPI devra réutiliser les noms de champs et les énumérations de `src/types/` pour éviter toute divergence front/back.

---

## 7. Points à trancher en phase B/C

1. Session par jeton Bearer ou cookie `HttpOnly` (impact CORS et déploiement).
2. Génération des exports Excel côté serveur ou maintien côté client.
3. Stockage des photos : disque local, stockage objet, ou IndexedDB conservé en mode local.
4. Politique de pagination par défaut et taille maximale.
5. Représentation des erreurs de validation multiples (`details` par champ).
6. Stratégie de migration des données `localStorage` vers PostgreSQL.
7. Gestion des dates de référence de simulation (`dateReferenceSimulation`) en production.

## 8. Adaptateurs locaux et simulations réellement utilisées

Cette version combine le backend PostgreSQL décrit ci-dessus et des adaptateurs locaux historiques encore présents pour certaines opérations. Le tableau ci-dessous décrit ces adaptateurs locaux; il ne liste pas les routes déjà branchées sur le backend.

| Données / sortie | Adaptateur en phase A | Entrée / sortie et erreurs observables |
|---|---|---|
| État applicatif | `src/store/appState.ts`, `src/store/useAppStore.ts` | L'état JSON est lu et écrit sous la clé `preuvileo_state_v4` dans `localStorage`. `getInitialState()` renvoie l'état sauvegardé fusionné avec les valeurs par défaut; en l'absence de données ou si la lecture/parsing échoue, il renvoie l'état de démonstration et journalise l'erreur. L'écriture impossible est signalée par `console.warn`; elle ne constitue pas une sauvegarde serveur. |
| Mots de passe historiques | `src/store/appState.ts`, actions d'authentification | Lors du chargement, les valeurs non reconnues comme hachées sont retirées de l'état sérialisé et conservées temporairement en mémoire pour migration. Les fonctions `getLegacyPasswords`, `setLegacyPasswords` et `takeLegacyPasswords` lisent, remplacent ou consomment cette map en mémoire. Les mots de passe de démonstration ne sont pas un mécanisme d'authentification serveur. |
| Photos des propriétés | `src/services/photoStorage.ts` | IndexedDB locale `preuvileo_photos`, magasin `photos`, index `proprieteId`. Les photos sont des `dataUrl`; l'ajout, la synchronisation, la couverture, l'ordre, la suppression, la lecture globale et la restauration renvoient les photos modifiées ou `void` selon la fonction. Si IndexedDB est absent, l'opération échoue; les erreurs de requête/transaction sont propagées. L'image est refusée au-delà de 10 Mo ou si son type n'est pas JPG, PNG ou WebP; la compression limite le plus grand côté à 1600 px. |
| PDF / documents imprimables | `QuittancePreview`, `ReleveProprietairePreview`, `LegalLetterPreview`, pages Rapports | Aucun PDF n'est généré par un service serveur : l'action appelle `window.print()` et délègue l'impression ou « enregistrer en PDF » au navigateur. Les styles A4 déterminent le document imprimable. L'export PDF en tant que fichier généré par le projet est **non réalisé**. |
| Rapports Excel | `src/services/reportService.ts` | Les fonctions construisent des classeurs `xlsx` côté navigateur à partir des en-têtes, lignes ou de l'état applicatif fourni. La génération n'écrit pas en base distante; l'accès aux données doit rester soumis aux droits et au périmètre avant l'export. |
| Import Excel | `src/services/excelImportService.ts`, `src/services/importBatchService.ts` | `analyserFichierExcel(buffer, fichierNom?)` retourne une analyse et ses anomalies sans écrire dans l'état. L'exécution et le rollback d'un lot sont orchestrés séparément par le store; en phase A, il n'y a pas de transaction PostgreSQL. |
| Ancien adaptateur local de sauvegarde | `src/services/backupService.ts` | La sauvegarde sérialise encore l'état et les photos au format local `PREUVILEO_BACKUP_V1`; la restauration valide le document avant de remplacer l'état et les photos locales. Ce format local est distinct des archives serveur `PREUVILEO_BACKUP_ARCHIVE_V1` décrites en 4.9, seules restaurables depuis l'écran Paramètres. |

### Opérations locales complémentaires

Les signatures TypeScript de ces opérations sont la définition exacte des champs d'entrée et de sortie; les types cités sont définis dans le fichier indiqué. Les erreurs métier utilisent les unions de résultat documentées par domaine; les erreurs d'IndexedDB, de compression et de stockage sont des promesses rejetées ou des erreurs journalisées selon l'adaptateur ci-dessus.

| Module | Opérations exportées et contrat de retour |
|---|---|
| `propertyService.ts` | `creerProprieteAvecLogements(params: CreerProprieteAvecLogementsParams)` → `Promise<ResultatCreationPropriete>`; `modifierProprieteAvecLogements(params: ModifierProprieteAvecLogementsParams)` → `Promise<ResultatModificationPropriete>`. |
| `unitLifecycleModel.ts` | `maxId(items)` → identifiant maximal; `isValidIsoDate(value)` → garde de type booléenne; `nextLocataireCode(locataires)` → code; `estLogementOccupe(...)` → booléen; `getStatutLogementDerive(...)` et `synchroniserStatutLogements(...)` → statut dérivé / logements normalisés. |
| `photoStorage.ts` | `listerPhotosPropriete(proprieteId)` et `obtenirToutesPhotos()` → `Promise<PhotoPropriete[]>`; `synchroniserPhotosPropriete(proprieteId, photos: PhotoProprieteEntrante[])`, `definirPhotoCouverture(proprieteId, photoId)`, `reorganiserPhotosPropriete(proprieteId, idsOrdonnes)`, `supprimerPhotoPropriete(proprieteId, photoId)` → photos mises à jour; `ajouterPhotoPropriete(proprieteId, photo: NouvellePhotoPropriete)` → photo; `supprimerPhotosPropriete(proprieteId)` et `restaurerPhotos(photos)` → `void`; `compresserImage(fichier: File)` → `{ dataUrl, taille }`. |
| `quittanceNumberService.ts` | `formatNumeroQuittance(numero)` → numéro formaté; `createQuittanceNumberCounter(prochainInitial)` → compteur avec `peek()` (prochain numéro sans consommation), `consume()` (consomme et avance) et `current()` (prochain numéro). L'appelant ne persiste la nouvelle valeur qu'après le commit réussi. |
| `lot3AccountingService.ts` | `calculateFrozenMonthTotals(...)` → totaux figés; `isMonthClosed(closures, date)` → booléen; `correctFrozenMonthTotals(...)` et `validerVersementAutorise(...)` → résultats de validation; `accordProprietaireRequis(montant, seuil)` → booléen; `getVersementReminder(...)` → rappel; `travauxImputesSurCaution(travaux, bailId)` → montant; `validateWorkAllocation(work, baux)` → résultat de validation. |
| `identityDocumentService.ts` | `estTypePieceIdentite(value)` → garde de type; `getConfigurationPieceIdentite(type)` → configuration du type; `validerPieceIdentite(saisie)` → `ResultatValidationPieceIdentite`. |
| `vacancyService.ts` | `collecterFraisVisite(input)` → `EncaissementVisiteResult` (candidat et encaissement mis à jour ou erreur); `peutTransformerCandidat(candidat)` → booléen; `creerLocataireDepuisCandidat(candidat, locataireId, code, dateCreation)` → `{ ok: true; locataire; candidat }` ou `{ ok: false; error }`. |

Pour les autres modules exportant des opérations, les signatures et résultats principaux sont énumérés dans les sections 4.1 à 4.10. Une fonction pure de calcul/formatage n'écrit pas l'état; les mutations qui portent les invariants financiers doivent passer par le store en phase A, puis par une transaction serveur en phase C.
