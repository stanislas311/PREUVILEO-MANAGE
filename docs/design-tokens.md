# Design Tokens & Système de Design — PREUVILEO-MANAGE
Extrait directement des écrans officiels de la maquette (`Connexion.png`, `Tableau de bord.png`, `Loyers.png`, `Propriétaires.png`, `Propriété et logements.png`, `Locataires.png`, `Dossier locataire.png`, `Paramètres.png`, `Administration.png`).

---

## 1. Polices de Caractères Définies (Variables CSS Unifiées)

Les polices sont pilotées par deux variables CSS uniques pour permettre un changement global immédiat :

```css
:root {
  --font-sans: 'Inter Variable', Inter, system-ui, -apple-system, sans-serif;
  --font-amount: 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', 'Inter Variable', system-ui, sans-serif;
}
```

- **Interface (`--font-sans`)** : **`Inter Variable`** pour les textes, libellés, tableaux, boutons et badges.
- **Montants (`--font-amount`)** : **`Plus Jakarta Sans Variable`** pour les valeurs numériques et financières. Cette police est conservée car elle fournit des chiffres tabulaires homogènes pour les montants FCFA ; elle est aussi référencée explicitement dans les logos SVG. Les classes `.font-amount`, `.amount`, `[data-amount]`, `.rent-kpi-amount` et `.quittance-amount-box` l'appliquent.
- **Règle d'alignement numérique** : `font-variant-numeric: tabular-nums;` systématique sur tous les montants FCFA, téléphones, dates et codes d'identification.
- **Impression A4** : les variables basculent sur `Arial, Helvetica, 'Liberation Sans', sans-serif` pour un rendu déterministe.

---

## 2. Variables CSS Sémantiques (Thème Maquette par Défaut)

```css
:root {
  /* Surfaces & Arrière-plans */
  --bg-page: #F4F6FB;                 /* Fond global de l'application (bleu glacé très doux) */
  --bg-surface: #FFFFFF;              /* Cartes, conteneurs, fiches et modales */
  --bg-surface-subtle: #F8FAFD;       /* Lignes paires ou survol de tableau */
  --bg-banner-summary: #EAF0FB;       /* Bandeaux récapitulatifs (loyers, infos) */
  --bg-input: #F2F5FA;                /* Arrière-plan des champs de saisie et filtres */

  /* Barre latérale (Sidebar) */
  --sidebar-bg: #0D204C;              /* Bleu nuit profond (Midnight Navy) */
  --sidebar-active-bg: #1565C0;       /* Fond bleu royal vif de l'élément sélectionné */
  --sidebar-text: #8FA4CC;            /* Texte des menus inactifs */
  --sidebar-text-active: #FFFFFF;     /* Texte et icône de l'élément actif */
  --sidebar-hover-bg: #162D66;        /* Survol d'un élément de menu */
  --sidebar-border: #173069;          /* Ligne de séparation basse */

  /* Textes & Typographie */
  --text-main: #0D204C;               /* Titres principaux et textes foncés */
  --text-body: #1E293B;               /* Corps de texte standard et valeurs */
  --text-muted: #5A6A85;              /* Étiquettes secondaires, labels d'en-tête */
  --text-link: #1565C0;               /* Liens d'action bleus ("Voir les propriétés →") */

  /* Accentuation & Boutons d'Action CTA */
  --accent-primary: #E8631A;          /* Orange terracotta chaleureux */
  --accent-primary-hover: #D3540F;    /* Survol CTA */
  --accent-primary-active: #BF4808;   /* Clic actif CTA */
  --accent-primary-text: #FFFFFF;     /* Texte CTA (Gras, 16px min) */

  /* Bordures */
  --border-subtle: #DDE3F0;           /* Séparateurs de tableau et encadrés légers */
  --border-focus: #1565C0;            /* Anneau de focus accessible */
  --border-error: #B83A2E;            /* Champ en erreur */

  /* États Sémantiques */
  --color-success: #1A6B3E;           /* Succès / Soldé / À jour */
  --color-success-bg: #EAF3ED;
  --color-warning: #806240;           /* Avertissement / Partiel / À verser */
  --color-warning-bg: #F5EEDF;
  --color-danger: #B83A2E;            /* Alerte / En retard / Impayé */
  --color-danger-bg: #FAECE8;
  --color-info: #1565C0;              /* Information / À échoir */
  --color-info-bg: #EAF0FB;
  --color-neutral: #5A6A85;           /* Neutre / Clôturé / Sans mandat / Archivé */
  --color-neutral-bg: #F1F3F8;

  /* Ombres */
  --shadow-card: 0 2px 10px rgba(13, 32, 76, 0.04), 0 1px 3px rgba(13, 32, 76, 0.02);
  --shadow-modal: 0 16px 40px rgba(13, 32, 76, 0.12), 0 4px 12px rgba(13, 32, 76, 0.06);
  --shadow-dropdown: 0 8px 24px rgba(13, 32, 76, 0.08);

  /* Arrondis */
  --radius-sm: 6px;
  --radius-md: 8px;                   /* Boutons, champs, filtres */
  --radius-lg: 12px;
  --radius-xl: 16px;                  /* Cartes et fenêtres modales */
  --radius-pill: 9999px;              /* Badges, pastilles de date/statut */
}
```

---

## 3. Cartographie Complète des Badges & Statuts

### 3.1 Correspondance Statuts Échéances (Diagramme de classes ↔ Maquette)

Dans le diagramme de classes, l'entité `Echeance` possède :
- Un attribut stocké `statut: StatutEcheance` dont les 4 valeurs métier sont :
  - **`A_ECHOIR`** : Échéance en attente avant la date limite du 10 du mois.
  - **`SOLDEE`** : Montant restant dû = 0 FCFA.
  - **`PARTIELLE`** : Échéance ayant reçu un règlement incomplet.
  - **`IMPAYEE`** : Échéance sans règlement enregistré (y compris les mois d'avance futurs créés selon le diagramme de séquence).
- Deux méthodes calculées dynamiques :
  - `estEnRetard(dateReference: Date): boolean`
  - `joursDeRetard(dateReference: Date): number`

#### Règle de calcul et d'affichage du Badge « En retard »
Le retard **n'est pas un statut stocké en base**. Il résulte d'une évaluation dynamique :
- Une échéance est affichée avec le badge **« En retard »** (accompagné du nombre de jours de retard) si et seulement si :
  `statut !== 'SOLDEE' && dateReference > dateLimite`
- Cette règle s'applique à **toute échéance non soldée** dont la date limite est dépassée :
  - Une échéance `IMPAYEE` après le 10 affiche **« En retard »** (ex: Yao Serge, 0 FCFA payé après le 10/10/2026).
  - Une échéance `PARTIELLE` après le 10 affiche également l'indicateur de retard pour son solde restant.
  - Une échéance future `IMPAYEE` (non échue) n'est **jamais** en retard tant que `dateReference <= dateLimite`.

#### Rendu visuel des Badges d'Échéances
- **« Soldé » / « À jour »** : Fond `--color-success-bg` (`#EAF3ED`), texte `--color-success` (`#1A6B3E`).
- **« Partiel »** (non échue ou en cours) : Fond `--color-warning-bg` (`#F5EEDF`), texte `--color-warning` (`#806240`).
- **« En retard »** (non soldée après date limite) : Fond `--color-danger-bg` (`#FAECE8`), texte `--color-danger` (`#B83A2E`) avec mention des jours de retard.
- **« À échoir »** (avant le 10) : Fond `--color-info-bg` (`#EAF0FB`), texte `--color-info` (`#1565C0`).

### 3.2 Badges des Versements & Baux
- **À verser** : Fond `#F5EEDF`, texte `#806240` (ambre pastel).
- **Versé** : Fond `#EAF3ED`, texte `#1A6B3E` (vert pastel).
- **Bail Actif** : Fond `#EAF3ED`, texte `#1A6B3E`.
- **Bail Clôturé / Terminé** : Fond `#F1F3F8`, texte `#5A6A85`.
- **Archivé** (Propriétaire / bien) : Fond `#F1F3F8`, texte `#64748B`.
- **Annulé** (Paiement / Quittance) : Fond `#FAECE8`, texte `#B83A2E`, bordure `#F1CFC8`.
- **Sans mandat** (RAMIA GROUP) : Fond `#F1F3F8`, texte `#5A6A85`.

### 3.3 Badges des Étapes de Procédure d'Impayé
- **Étape 1 : Relance** : Fond `#F5EEDF`, texte `#806240` (Ambre).
- **Étape 2 : Sommation** : Fond `#FAECE8`, texte `#B83A2E` (Rouge corail).
- **Étape 3 : Mise en demeure** : Fond `#FDE8E8`, texte `#9B1C1C` (Rouge foncé / grenat).
- **Étape 4 : Huissier** : Fond `#F3E8FF`, texte `#6B21A8` (Violet légal).
- **Étape 5 : Issue** (Règlement, Expulsion, Justice) : Fond `#E0E7FF`, texte `#3730A3` (Indigo).

---

## 4. Échelle Typographique & Espacements

### 4.1 Tailles et Hauteurs de Ligne
- `display` : 32px / line-height 40px / Fraunces Bold (Greeting, grands titres)
- `h1` : 26px / line-height 34px / Fraunces SemiBold (Titres de pages)
- `h2` : 20px / line-height 28px / Fraunces SemiBold (Titres de cartes/sections)
- `h3` : 17px / line-height 24px / Inter SemiBold (Sous-titres de cartes)
- `button` : **16px minimum** / line-height 24px / Inter **Bold (700)** (Boutons CTA)
- `body` : 14px / line-height 20px / Inter Regular (Contenu, tableaux)
- `caption` : 12px / line-height 16px / Inter Medium (En-têtes de colonnes, filtres, sous-labels)
- `badge` : 12px / line-height 16px / Inter SemiBold (Pilules de statuts)
- `amount` : Plus Jakarta Sans, chiffres tabulaires (Montants FCFA)

### 4.2 Grille d'Espacements (Base 4px / 8px)
- `space-1` : 4px
- `space-2` : 8px
- `space-3` : 12px
- `space-4` : 16px (marge interne standard des petites cartes)
- `space-5` : 20px
- `space-6` : 24px (padding des grandes cartes et espacement inter-cartes)
- `space-8` : 32px (marges de sections)

---

## 5. Composants UI & États Interactifs

### 5.1 Bouton Primaire CTA (`+ Ajouter...`, `Se connecter →`, `Enregistrer`)
- Hauteur : `44px` minimum.
- Padding : `10px 20px`.
- Arrière-plan : `--accent-primary` (`#E8631A`).
- Typographie : **16px, Gras (700)**, texte blanc.
- Arrondi : `8px` (`--radius-md`).
- **Survol (Hover)** : Fond `--accent-primary-hover` (`#D3540F`), curseur pointer.
- **Focus** : `outline: 2px solid #1565C0`, `outline-offset: 2px`.
- **Désactivé (Disabled)** : Fond `#CBD5E1`, texte `#94A3B8`, curseur `not-allowed`.

### 5.2 Champs de Formulaire & Filtres (`Input`, `Select`)
- Hauteur : `40px`.
- Fond : `--bg-input` (`#F2F5FA`).
- Bordure normale : `1px solid --border-subtle` (`#DDE3F0`).
- Arrondi : `8px`.
- **Focus** : Fond `#FFFFFF`, bordure `1px solid #1565C0`, ombre `0 0 0 3px rgba(21, 101, 192, 0.15)`.
- **Erreur** : Bordure `1px solid #B83A2E`, ombre `0 0 0 3px rgba(184, 58, 46, 0.15)`.
- **Désactivé** : Fond `#E2E8F0`, texte `#94A3B8`, curseur `not-allowed`.

### 5.3 Jeu d'Icônes (100% SVG Locaux Embarqués)
Zéro dépendance externe CDN. Toutes les icônes des maquettes sont intégrées sous forme de composants SVG légers :
- `BuildingIcon` (Propriétaires / Propriétés)
- `UsersIcon` (Locataires / Candidats)
- `ReceiptIcon` (Loyers / Quittances)
- `ArrowsRightLeftIcon` (Versements)
- `AlertTriangleIcon` (Impayés avec badge d'alerte)
- `WrenchIcon` (Travaux)
- `ShieldCheckIcon` (Administration / Sécurité)
- `SettingsIcon` (Paramètres)
- `SearchIcon` (Loupe de recherche)
- `CalendarIcon` (Sélecteur de mois)
- `PlusIcon` & `ArrowRightIcon` (Boutons d'action)
- `OfflineNetworkIcon` (Statut réseau local)
