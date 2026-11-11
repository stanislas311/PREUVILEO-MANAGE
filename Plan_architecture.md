# Architecture Technique et Organisation des Dossiers — PREUVILEO-MANAGE

## 1. Choix technologiques et orientations

- **Framework** : React 18 / 19 + TypeScript + Vite.
- **Routage** : HashRouter (ou MemoryRouter/BrowserRouter adapté à un environnement de bureau Windows autonome / Electron).
- **Style & Design System** : CSS Modules / TailwindCSS avec variables CSS pour le support complet des 3 thèmes (**Clair**, **Sombre**, **Couleur agence**).
- **Fonctionnement 100% hors-ligne** : Polices Google Fonts (Inter / Roboto) intégrées localement en WOFF2, icônes vectorielles SVG intégrées (Lucide-react ou SVG locaux), zéro dépendance réseau CDN.
- **Moteur de tests** : Vitest (rapide, compatible ESM/Vite) pour la validation mathématique stricte des calculs financiers en nombres entiers de FCFA.

---

## 2. Découpage en couches architecturales

L'interface n'accède **jamais** directement à la couche de persistance ou aux données brutes :

```
┌────────────────────────────────────────────────────────┐
│              INTERFACE UTILISATEUR (UI)                │
│    Pages, Composants réutilisables, Modales, Vues A4   │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                  COUCHE DE SERVICES                    │
│   authService, paymentService, receiptService, etc.    │
│  (Signature 100% identique aux futures routes Express) │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│             COUCHE D'ACCÈS AUX DONNÉES                 │
│      Mock Data Store / Local Storage / In-Memory       │
│  (Remplaçable par un Axios/Fetch vers PostgreSQL)      │
└────────────────────────────────────────────────────────┘
```

---

## 3. Arborescence détaillée des dossiers

```text
PREUVILEO-MANAGE/
├── Cadrage/                          # Cahier des charges et pièces du dossier
├── Modélisation/                     # Backlog, Diagrammes UML Draw.io
├── Tableau_couverture.md             # Matrice de couverture des 66 stories
├── Ecarts_maquette.md                # Répertoire des écarts et compléments d'écrans
├── Plan_architecture.md              # Le présent document
│
├── public/                           # Fichiers statiques, icônes d'application
│   └── fonts/                        # Polices locales (Inter, Roboto)
│
├── src/
│   ├── assets/                       # Graphismes et logos
│   │   ├── logo-preuvileo.svg        # Logo PREUVILEO-MANAGE (Connexion, Sidebar)
│   │   ├── logo-ramia-group.svg      # Logo officiel RAMIA GROUP SARLU (Quittances, Relevés)
│   │   └── stamp-watermark.svg       # Filigranes DUPLICATA et ANNULÉE
│   │
│   ├── types/                        # Typage strict calqué sur le DIAGRAMME DE CLASSES
│   │   ├── common.ts                 # Identifiants, statuts génériques, pagination
│   │   ├── auth.ts                   # Utilisateur, Role, DroitFonction, NiveauDroit
│   │   ├── owner.ts                  # Proprietaire, Mandat
│   │   ├── property.ts               # Propriete, Logement, StatutLogement
│   │   ├── tenant.ts                 # Locataire, Bail, StatutBail, EtatDesLieux, TypeEtatDesLieux
│   │   ├── payment.ts                # Echeance, StatutEcheance, Paiement, Quittance, ModePaiement
│   │   ├── deposit.ts                # Caution, StatutCaution, FraisEntree
│   │   ├── disbursement.ts           # Versement, StatutVersement, ReleveProprietaire
│   │   ├── work.ts                   # Travaux, StatutTravaux
│   │   ├── arrears.ts                # DossierImpaye, EtapeImpaye, IssueImpaye, EtapeImpayeHistorique
│   │   ├── vacancy.ts                # Candidat, StatutVisite
│   │   ├── audit.ts                  # JournalOperation
│   │   ├── import.ts                 # AnomalieImport, RapportImport
│   │   └── settings.ts               # Parametre, ConfigurationApp
│   │
│   ├── config/                       # Configuration globale
│   │   ├── appConfig.ts              # SHOW_WINDOWS_TITLEBAR (booléen pour bascule Electron), délais, tolérances
│   │   ├── constants.ts              # Clés de répartition par défaut, taux agence (10%)
│   │   └── themeConfig.ts            # Tokens de couleurs : Clair, Sombre, Couleur agence
│   │
│   ├── store/                        # Couche d'état réactive persistée (localStorage)
│   │   ├── useAppStore.ts            # Store principal liant données, persistance et rechargement
│   │   ├── authStore.ts              # Session utilisateur, verrouillage, tentatives
│   │   ├── entityStore.ts            # CRUD local persistant (Propriétaires, Biens, Locataires, Baux)
│   │   ├── financeStore.ts           # Échéances, Paiements, Quittances, Cautions, Versements
│   │   └── settingsStore.ts          # Préférences d'affichage (thème, titre de fenêtre, date de référence)
│   │
│   ├── context/                      # Contextes React légers
│   │   ├── AuthContext.tsx           # Session active et gardien des droits d'accès
│   │   ├── ThemeContext.tsx          # Gestionnaire de thème (Clair / Sombre / Agence)
│   │   └── NotificationContext.tsx   # Toasts d'alerte et confirmations
│   │
│   ├── utils/                        # Moteurs de calcul et formatage stricts
│   │   ├── currency.ts               # Entiers FCFA ("80 000 FCFA", sans décimale)
│   │   ├── numberToWords.ts          # Conversion chiffres -> lettres françaises
│   │   ├── dateUtils.ts              # Format JJ/MM/AAAA, calcul d'échéances et de retards
│   │   ├── financialCalculations.ts  # Répartition FIFO, calcul frais (10%), versement, répartition frais d'entrée
│   │   └── permissions.ts            # Vérificateur centralisé de droits et scope par propriété
│   │
│   ├── services/                     # Couche de services (façade API découplée)
│   │   ├── authService.ts            # Login, blocage échecs, question secrète, session
│   │   ├── ownerService.ts           # CRUD propriétaires et mandats
│   │   ├── propertyService.ts        # Propriétés et logements
│   │   ├── tenantService.ts          # Locataires, baux, états des lieux
│   │   ├── paymentService.ts         # Encaissements, détection doublons, annulations
│   │   ├── receiptService.ts         # Compteur atomique 7 chiffres, quittances, duplicatas
│   │   ├── depositService.ts         # Cautions, avances, restitutions
│   │   ├── disbursementService.ts    # Versements du 15, relevés propriétaires, clôture mois
│   │   ├── workService.ts            # Travaux courants et remises en état
│   │   ├── arrearsService.ts         # Retards quotidiens, dossiers impayés, étapes, courriers
│   │   ├── vacancyService.ts         # Logements vacants, candidats, conversion locataire
│   │   ├── excelImportService.ts     # Analyse sans écriture, rapport anomalies, annulation
│   │   ├── backupService.ts          # Export JSON/SQL simulé, restauration sécurisée
│   │   ├── auditService.ts           # Journal immuable des opérations
│   │   └── settingsService.ts        # Paramètres généraux
│   │
│   ├── data/                         # Jeu de données initial simulé (13 propriétés)
│   │   ├── seedData.ts               # Injection initiale dans le store si vide
│   │   ├── seedOwners.ts             # 10 propriétaires tiers + RAMIA GROUP
│   │   ├── seedProperties.ts         # 13 propriétés (Samo, Bassam, Port-Bouët, Abobo, Marcory)
│   │   ├── seedUnits.ts              # Logements avec loyers de 35 000 à 80 000 FCFA
│   │   ├── seedTenants.ts            # Locataires variés (à jour, partiels, impayés)
│   │   ├── seedLeases.ts             # Baux avec cautions et avances
│   │   ├── seedPayments.ts           # Historique des paiements avec quittances numérotées
│   │   └── seedUsers.ts              # Comptes initiaux fictifs (Administrateur, Gestionnaire, Agent)
│   │
│   ├── styles/                       # Styles globaux et d'impression
│   │   ├── globals.css               # Variables CSS, reset, typographie
│   │   ├── themes.css                # Variables spécifiques Clair / Sombre / Agence
│   │   └── printA4.css               # Styles d'impression pour quittance carnet et relevé A4
│   │
│   ├── components/                   # Composants du Design System
│   │   ├── ui/                       # Composants atomiques
│   │   │   ├── Button.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Table.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Select.tsx
│   │   │   ├── ConfirmDialog.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   ├── LoadingSkeleton.tsx
│   │   │   └── AlertBanner.tsx
│   │   │
│   │   ├── layout/                   # Enveloppe de l'application
│   │   │   ├── WindowsTitleBar.tsx   # Barre Windows (désactivable via SHOW_WINDOWS_TITLEBAR)
│   │   │   ├── AppLayout.tsx         # Shell global (Sidebar + Header + Main + StatusBar)
│   │   │   ├── Sidebar.tsx           # Navigation latérale avec logo PREUVILEO
│   │   │   ├── Header.tsx            # Recherche globale, notifications, profil
│   │   │   └── StatusBar.tsx         # Barre inférieure d'état
│   │   │
│   │   └── shared/                   # Composants métier partagés
│   │       ├── PermissionGuard.tsx   # Contrôle d'accès par rôle/fonction
│   │       ├── QuittancePreview.tsx  # Bloc quittance paysage, aperçu et impression A4
│   │       ├── StatementViewer.tsx   # Relevé propriétaire A4 avec styles print
│   │       ├── ReminderQuickCopy.tsx # Bouton de copie du texte de relance
│   │       └── GlobalSearchModal.tsx # Recherche universelle rapide (< 30s)
│   │
│   ├── pages/                        # Écrans fonctionnels de l'application
│   │   ├── auth/                     # Connexion, récupération mdp, verrouillage
│   │   ├── dashboard/                # Tableau de bord synthétique, alertes du 15 et impayés
│   │   ├── owners/                   # Propriétaires et mandats
│   │   ├── properties/               # Propriétés et logements
│   │   ├── tenants/                  # Locataires, baux, états des lieux
│   │   ├── rents/                    # Tableau mensuel des loyers et clôture de mois
│   │   ├── payments/                 # Enregistrement paiement partiel/avance, quittances
│   │   ├── disbursements/            # Versements propriétaires et relevés
│   │   ├── works/                    # Suivi des travaux et imputation
│   │   ├── arrears/                  # Liste impayés, dossiers, étapes, courriers
│   │   ├── vacancies/                # Logements vacants, candidats, visites
│   │   ├── reports/                  # NOUVEAU : État journalier des encaissements, exports PDF/Excel
│   │   │   ├── DailyCollectionsPage.tsx  # Caisse journalière (espèces vs Mobile Money)
│   │   │   └── ExportsManagementPage.tsx # Centre d'exports consolidés PDF/Excel
│   │   ├── settings/                 # Paramètres généraux, thèmes, clés frais d'entrée
│   │   └── admin/                    # Utilisateurs, rôles & droits, journal, sauvegardes, import Excel
│   │
│   └── tests/                        # Tests automatisés Vitest
│       ├── financialCalculations.test.ts # Répartition FIFO, frais agence, versement, frais d'entrée
│       ├── numberToWords.test.ts         # Montants en lettres françaises
│       ├── receiptNumbering.test.ts      # Compteur séquentiel sans trou
│       └── permissions.test.ts           # Rôles et restrictions par propriété
│
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## 4. Règles spécifiques et ajustements retenus

### 4.1 Frais d'entrée et répartition (2 ou 3 parties)
- **Montant global** : Équivalent strict à **1 mois de loyer du logement**, versé par le locataire à son entrée dans les lieux (en sus des 2 mois de caution et 2 mois d'avance).
- **Principe de répartition** : La répartition ne suit pas de pourcentages figés imposés. Elle est saisie librement à chaque dossier entre :
  - **Option 2 parties** : Démarcheur (courtier/apporteur) et Propriétaire.
  - **Option 3 parties** : Démarcheur, Propriétaire et Entreprise (RAMIA GROUP SARLU).
- **Règle arithmétique obligatoire** : La somme exacte des montants attribués à chaque partie doit égaler rigoureusement le montant d'un mois de loyer (`Part 1 + Part 2 [+ Part 3] = 1 mois de loyer`).
- **Destination des fonds** :
  - La part démarcheur lui est reversée au titre de ses honoraires d'intermédiaire.
  - La part propriétaire est créditée sur son relevé de gestion et intégrée à son versement.
  - La part entreprise (option 3 parties) constitue un honoraire direct d'agence pour RAMIA GROUP SARLU.

### 4.2 Données à caractère personnel et Loi 2013-450
- En stricte application du principe de proportionnalité et de minimisation des données (Loi ivoirienne n° 2013-450 sur la protection des données à caractère personnel) :
  - Le recueil des données locataires est strictement limité aux éléments nécessaires (nom, prénoms, pièce d'identité officielle, téléphone, profession). Les mentions non prévues au cahier des charges (ex. : « contact d'urgence ») sont exclues.
  - Le mandat de gestion se concentre sur ses clauses légales effectives (dates d'effet, durée, taux de commission de 10% par défaut) sans ajouts superflus.

### 4.2 Logos applicatifs (`src/assets/`)
- **`logo-preuvileo.svg`** : Logo officiel de l'application PREUVILEO-MANAGE, utilisé sur l'écran de connexion et en haut du menu latéral (sidebar).
- **`logo-ramia-group.svg`** : Logo corporate de l'agence immobilière RAMIA GROUP SARLU, utilisé pour l'en-tête officiel des quittances de loyer, duplicatas et relevés de gestion propriétaires.
- *Remarque formelle* : Aucun logo de l'IIT n'est intégré dans l'application livrée à la cliente.

### 4.3 Cadre de fenêtre Windows (`WindowsTitleBar`) et compatibilité Electron
- Piloté par un booléen unique centralisé dans la configuration de l'application (`SHOW_WINDOWS_TITLEBAR` dans `config/appConfig.ts` ou variable d'environnement).
- En mode Web/démo, la barre de titre Windows est affichée pour simuler fidèlement l'application desktop (avec boutons réduire, agrandir, fermer).
- En mode Electron ou sur demande, un simple passage à `false` masque la barre simulée pour laisser la main aux contrôles de fenêtre natifs du système d'exploitation sans modification de code.

### 4.4 Couche d'état persistante (`store/`)
- Moteur réactif avec synchronisation automatique dans le `localStorage` du navigateur.
- Permet de conserver toutes les créations, modifications, annulations de paiement, avancements de dossiers d'impayés et clôtures de mois entre les changements d'écrans et lors du rechargement de la page (F5).
- Bouton de réinitialisation des données de démonstration disponible dans l'Administration.

### 4.5 Modèle de quittance et styles d'impression (`printA4.css`)
- La quittance est un bloc paysage d'environ 2:1, aperçu sur fond gris, imprimé en haut d'une feuille A4 portrait.
- L'impression masque l'interface et conserve le logo, l'identité d'agence configurable, les libellés, les montants, la signature et les filigranes « DUPLICATA » / « ANNULÉE ».
- L'option « 2 exemplaires par feuille » est désactivée par défaut ; activée, elle imprime l'original et la copie agence sur la même feuille A4.
- Un versement combiné caution + avance à l'entrée produit un seul paiement et une seule quittance ; des versements distincts produisent chacun leur quittance.
- La numérotation séquentielle à 7 chiffres est réglable dans les paramètres. Les reçus de restitution de caution réutilisent le même gabarit avec un titre adapté.
