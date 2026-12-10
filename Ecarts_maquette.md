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

### 1.3 Paiements, Quittances & Cautions (Lot 2 — E3, E4) — **Implémenté**

| Composant | Story | Statut | Notes d’écart / choix |
|---|---|---|---|
| **`PaymentDrawer`** (ex-`PaymentModalForm`) | US-019 | **Fait** | Tiroir latéral (cohérent design Rentila) plutôt que modale centrée ; 5 champs max + aperçu FIFO. |
| **Alerte doublon intégrée** | US-021 | **Fait** | Intégrée au tiroir (case à cocher) plutôt que modale séparée — même règle `confirmeDoublon`. |
| **Modale annulation paiement** | US-023 | **Fait** | Motif obligatoire, restauration échéances via `affectations`, journal. |
| **`QuittancePreview` + annulation** | US-025–029 | **Fait** | A4, lettres, duplicata, filigrane ANNULÉE ; export PDF = impression navigateur (hors ligne). |
| **Restitution caution (dossier)** | US-033 | **Fait** | Formulaire inline dossier locataire + reçu ; pas de modale séparée. |
| **Génération échéances runtime** | US-018 | **Fait** | `activateLease` génère la durée du bail ; `ensureMonthOpen` à l’ouverture / changement de mois. |
| **Consommation avance entrée** | US-032 | **Fait** | Avance d’entrée soldée FIFO sur les N premières échéances + quittance. |

---

### 1.4 Frais, Versements & Travaux (Lot 3 — E5, E6) — **Implémenté**

| Composant | Story | Statut | Notes |
|---|---|---|---|
| **Répartition frais d'entrée** | US-036 | **Fait** | Intégrée à `LeaseCreateModal` (2 ou 3 parties, somme = 1 mois). |
| **Validation versement** | US-039 | **Fait** | Modale dans `DisbursementsPage`, réservée à la directrice. |
| **Clôture de mois** | US-040 | **Fait** | Chiffres figés + correction ultérieure tracée au journal. |
| **Ordre de travail** | US-042–044 | **Fait (simulé)** | `WorksPage` : justificatifs enregistrés sous forme de noms de fichiers locaux (simulation locale acceptée en phase desktop, pas de serveur de stockage distant). Imputation au versement ou à la caution. |
| **Seuil d’accord propriétaire** | US-042 | **Fait** | Paramètre `seuilAccordTravauxFCFA` dans Paramètres (0 FCFA par défaut, accord systématiquement obligatoire pour tous les travaux). |

#### Synthèse Lot 3 — points A1 à A9

| Point | État | Fichier(s) / preuve | Test associé |
|---|---|---|---|
| **A1** | Fait | `src/services/disbursementService.ts` | `src/tests/disbursementService.test.ts` — cohérence par propriétaire |
| **A2** | Fait | `src/services/disbursementService.ts`, `src/types/disbursement.ts` | `src/tests/disbursementService.test.ts` — taux appliqué conservé |
| **A3** | Fait | `src/components/modals/LeaseCreateModal.tsx`, `src/utils/financialCalculations.ts` | `src/tests/financialCalculations.test.ts` — répartitions à 2/3 parties |
| **A4** | Fait | `src/services/disbursementService.ts` | `src/tests/disbursementService.test.ts` — calcul du net et travaux |
| **A5** | Fait | `src/pages/disbursements/DisbursementsPage.tsx`, `src/styles/printA4.css` | Capture [Versements 1×](./captures/versements@1x.png) ; pas de test automatisé d’impression |
| **A6** | Fait | `src/store/useAppStore.ts`, `src/services/lot3AccountingService.ts` — rôle Gestionnaire refusé, Administrateur autorisé | `src/tests/disbursementService.test.ts` — cas de refus et d'autorisation |
| **A7** | Fait | `src/store/useAppStore.ts`, `src/pages/disbursements/DisbursementsPage.tsx` — totaux figés, paiements/annulations/travaux directs bloqués après clôture, correction contrôlée et auditée | `src/tests/disbursementService.test.ts` — totaux, garde de mois clôturé, motif et détail avant/après |
| **A8** | Fait | `src/services/lot3AccountingService.ts`, `src/pages/disbursements/DisbursementsPage.tsx` — rappel avant le 15, le jour d'échéance et en retard | `src/tests/disbursementService.test.ts` — trois états de rappel |
| **A9** | Fait (références locales simulées) | `src/pages/works/WorksPage.tsx`, `src/store/useAppStore.ts` — travaux courants déduits du versement, remise en état terminée liée à un bail/caution; justificatifs conservés par référence locale | `src/tests/disbursementService.test.ts` — séparation d'imputation, exigence de justificatifs et lien bail |

Captures : [Versements](./captures/versements@1x.png) · [Travaux](./captures/travaux@1x.png).

---

### 1.5 Impayés & Procédures Légales (Lot 4 — E7, E8)

| Composant / story | Statut | Notes de réalisation et limites connues |
|---|---|---|
| **US-045–046 · Retards et liste des impayés** | **Fait** | Calcul dynamique à partir de la date de référence, liste par locataire/logement, montant restant et ancienneté. |
| **US-047 · Relance amiable** | **Partiel** | Message personnalisé copiable manuellement ; aucun envoi automatique ni journal de relance effectuée. |
| **US-048 · Ouverture d’un dossier** | **Fait** | Garde-fou calculé avec la tolérance paramétrée ; aucun dossier n’est créé si aucune échéance ne la dépasse. Couvert par `src/tests/lot4ArrearsAndExcel.test.ts`. |
| **US-049 · Étapes de procédure** | **Partiel** | Étapes, responsable, date, frais et référence de document sont historisés et testés ; la pièce jointe reste une référence de fichier, pas un téléversement. Sommation et huissier sont réservés à la directrice. |
| **US-050 · Courriers de procédure** | **Fait (modèles)** | Sommation et mise en demeure préremplies, imprimables en A4 ; modèles signalés comme devant être validés par la direction ou un professionnel compétent. |
| **US-051 · Frais de procédure** | **Partiel** | Frais enregistrés dans le dossier ; leur intégration automatique au relevé propriétaire reste à confirmer. |
| **US-052 · Clôture et issue** | **Fait** | Règlement, expulsion sans recouvrement ou poursuite, avec date et commentaire de clôture. |
| **US-053 · Pénalités** | **Partiel** | Paramètres disponibles ; l’application effective de la pénalité au calcul de la dette n’est pas incluse dans cette livraison. |
| **US-054 · Reprise Excel** | **Fait** | Analyse locale sans écriture, arbitrage des anomalies, validation explicite, journalisation et annulation en bloc du lot. |

Captures : [Impayés](./captures/impayes@1x.png) · [Import Excel](./captures/import-excel@1x.png).

### Lots 5 et 6 — rapports, sauvegardes et candidats

- L’état journalier calcule la ventilation, le total du jour et le cumul mensuel ; le test `src/tests/reportService.test.ts` vérifie les paiements annulés et les frais de visite. La page affiche un état vide sans encaissement. Sauvegarde/restauration et filtres du journal sont dans `src/pages/reports/ReportsPage.tsx`.
- Les exports XLSX sont générés localement avec colonnes nommées ; les montants restent numériques. PDF/fiche A4 passe par l’impression du navigateur. Les jeux de données sont limités par droits fonctionnels et périmètre de propriété.
- Vacants, candidats, accord, frais de visite et conversion en bail sont dans `src/pages/vacancies/VacanciesPage.tsx` et `src/services/vacancyService.ts`. L’Agent ne voit que la navigation « Vacants » ; les opérations du store contrôlent aussi le droit et le périmètre.
- Captures Playwright aux échelles 1× et 2× : états clair/sombre de [Rapports](./captures/rapports-clair@1x.png), [Sauvegardes](./captures/sauvegardes-clair@1x.png), [Vacants](./captures/vacants-clair@1x.png) et [Candidats](./captures/candidats-clair@1x.png), avec leurs variantes `-sombre` et `@2x`; le suivi des visites et les états vides, chargement et erreur sont aussi capturés.
- Le script `scripts/capture-lots5-6.mjs` vérifie la police réellement chargée (`Inter Variable`, `document.fonts.check('16px Inter')`), compare le total de caisse aux lignes affichées et ouvre l’export XLSX pour confirmer qu’un montant est de type numérique. Une restauration réelle a aussi été testée : après modification d’un logement, l’état sauvegardé est rétabli et apparaît sur la page Vacants sans rechargement.
- `scripts/recette-playwright.mjs` : 11 parcours automatisés réussis, avec capture à la réussite et arrêt à la première erreur. Le scénario de restauration compare l’état complet hors journal d’audit et vérifie l’absence de navigation.
- PDF A4 produit par Playwright : [fiche de caisse du 28/10/2026](./captures/fiche-caisse-2026-10-28.pdf). Les exports PDF des listes restent imprimés par le navigateur.

### Bloc 6 — rédaction de documents (hors périmètre initial)

Le cahier des charges initial (§3.2) prévoyait la rédaction des baux et mandats hors de l’application. Le Bloc 6 étend explicitement ce périmètre :

- Modèles intégrés et modifiables par la directrice uniquement : bail d’habitation, avenant au bail, contrat de mandat de gestion, courrier de relance, attestations de loyer et de caution. Chaque modification ou rétablissement crée une version et un événement d’audit.
- Édition dans l’application avec un éditeur de texte (titres, gras, italique, listes, tableaux, saut de page), génération de documents libres sans modèle, export Word et PDF entièrement hors ligne, puis versionnement et rattachement au bail, au mandat, à la propriété, au propriétaire ou au locataire.
- Le courrier d’impayé existant est rebranché sur ce mécanisme : le texte affiché peut être ouvert dans l’éditeur puis enregistré dans les documents du bail.
- Les trois modèles de bail, d’avenant et de mandat conservent la mention « Modèle à faire valider par la directrice avant usage ». Aucune signature électronique n’est produite ; les documents restent des travaux à relire et à valider avant signature.
- Un gestionnaire peut rédiger un document depuis un modèle s’il possède le droit du module concerné, mais ne peut ni modifier ni rétablir les modèles : ces deux actions restent réservées à la directrice (rôle protégé).
- La génération PDF utilise la police Source Sans 3 embarquée (licence OFL) dans `backend/assets/fonts/` ; aucune ressource réseau n’est requise.

### Inventaire des tests exécutés

Validation finale : **47 tests réussis, 0 échec, 11 fichiers** (`npm test`); le build TypeScript/Vite réussit également (`npm run build`).

| Fichier | Tests |
|---|---:|
| `src/tests/financialCalculations.test.ts` | 6 |
| `src/tests/disbursementService.test.ts` | 8 |
| `src/tests/dashboardCoherence.test.ts` | 4 |
| `src/tests/leaseService.test.ts` | 4 |
| `src/tests/paymentService.test.ts` | 7 |
| `src/tests/reactivityStore.test.ts` | 2 |
| `src/tests/lot4ArrearsAndExcel.test.ts` | 4 |
| `src/tests/echeanceRetard.test.ts` | 5 |
| `src/tests/numberToWords.test.ts` | 4 |
| `src/tests/reportService.test.ts` | 1 |
| `src/tests/vacancyService.test.ts` | 2 |
| **Total** | **47** |

Les limites précises restantes (tests absents, ancien format de sauvegarde, références de justificatifs locales) sont signalées dans [Tableau_couverture.md](./Tableau_couverture.md) et [docs/Recette.md](./docs/Recette.md).

### Confidentialité et bundle

- Le fichier source sous `Cadrage/12bdc381-600e-4990-a69f-098e9a3d5d79` est ignoré par Git ; `git check-ignore` l’a confirmé. Les scripts temporaires `fix-store.mjs` et `patch-store.mjs` ne sont pas suivis et ont été supprimés localement.
- Le classeur d’exemple `public/sample-import-ramia.xlsx` et les données de démonstration utilisent des identités fictives; la mention nominative relevée précédemment dans `Plan_architecture.md` a été supprimée.
- `npm run build` ne signale plus de chunk supérieur à 500 kB ; les pages sont chargées via `React.lazy`. Tailles de sortie observées : `index-D7NSDNhn.js` 476.40 kB, `xlsx-BjKGfcPU.js` 425.74 kB, `CategoricalChart-*.js` 329.62 kB, `ReportsPage-*.js` 17.27 kB, `VacanciesPage-*.js` 14.09 kB. Le bundle Excel reste séparé.

### 1.7 Modèle de quittance — comparaison au carnet

La photo source au nom masqué est conservée dans [`docs/modeles/quittance-carnet-masque.png`](./docs/modeles/quittance-carnet-masque.png). Le rendu écran et la sortie imprimable sont comparés côte à côte dans [`docs/modeles/comparaison-quittance.png`](./docs/modeles/comparaison-quittance.png) ; le PDF A4 est [`docs/modeles/quittance-a4.pdf`](./docs/modeles/quittance-a4.pdf).

Les écarts demandés sont corrigés : « Reçu de : », deux lignes pointillées pour le montant en lettres et le motif, activités sur deux lignes rouges, titre renforcé, montants Avance/Reste réservés aux paiements partiels (et aux valeurs d’avance d’entrée), annulation confirmée avec motif obligatoire, motif modifiable avant émission puis verrouillé, fenêtre à marges arrondies limitée à 90 % de l’écran avec défilement interne. Les données de démonstration utilisent des identités fictives ; les libellés génériques restent uniquement dans l’exemple d’import Excel.

Écarts résiduels observés : le carnet montre « Reçu de M. », remplacé ici par « Reçu de : » conformément à la correction demandée ; le numéro affiché (0004522) est celui du jeu de démonstration et le numéro de départ reste réglable dans les paramètres (la photo montre 0000071). Le nom masqué est remplacé par un nom fictif. La typographie imprimée est numérique et la signature reste à faire à la main ; l’application ne reproduit ni l’écriture manuscrite ni la perspective/texture de la photo.

| Correction | État | Fichier / test associé |
|---|---|---|
| « Reçu de : » sans civilité | Fait | `src/components/rents/QuittancePreview.tsx` ; capture comparative ci-dessus |
| Deux lignes de pointillés pour montant et motif | Fait | `src/components/rents/QuittancePreview.tsx`, styles quittance ; capture comparative ci-dessus |
| Ligne d’activités rouge divisée en deux | Fait | `src/components/rents/QuittancePreview.tsx` ; capture comparative ci-dessus |
| Titre bleu renforcé, graisse 700 et agrandi | Fait | `src/components/rents/QuittancePreview.tsx` ; capture comparative ci-dessus |
| Avance/Reste chiffrés sur paiement partiel, « / » sinon | Fait | `src/services/paymentService.ts`, `src/components/rents/QuittancePreview.tsx`, `src/tests/paymentService.test.ts` |
| Annulation nommée, confirmée, motif obligatoire | Fait | `src/pages/rents/RentsPage.tsx`, `src/tests/paymentService.test.ts` |
| Motif éditable avant émission puis verrouillé | Fait | `src/pages/rents/RentsPage.tsx`, `src/components/rents/QuittancePreview.tsx` ; pas de test UI dédié |
| Fenêtre à marges, coins arrondis, hauteur 90 %, scroll interne | Fait | `src/components/rents/QuittancePreview.tsx` ; captures [1280×720](./captures/quittance-preview-1280x720.png) et [1920×1080](./captures/quittance-preview-1920x1080.png) |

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
