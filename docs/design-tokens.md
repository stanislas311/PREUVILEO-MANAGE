# Design Tokens & Système de Design — PREUVILEO-MANAGE
Extrait directement des écrans officiels de la maquette (`Connexion.png`, `Tableau de bord.png`, `Loyers.png`, `Propriétaires.png`, `Propriété et logements.png`, `Locataires.png`, `Dossier locataire.png`, `Paramètres.png`, `Administration.png`).

---

## 1. Polices de Caractères Définies (100% Embarquées en WOFF2 local)

Conformément à la charte visuelle des maquettes :
- **Police Titres (Serif)** : **`Playfair Display`** (Graisses : 600 SemiBold, 700 Bold).
  - Utilisée pour les titres d'ambiance et d'accroche : *« Des propriétaires bien accompagnés. »*, *« Chaque locataire, un suivi clair. »*, *« Une agence à votre mesure. »*, *« Les bons accès, pour chacun. »*, *« Résidence Les Palmiers »*.
- **Police Interface & Données (Sans-serif)** : **`Plus Jakarta Sans`** (Graisses : 400 Regular, 500 Medium, 600 SemiBold, 700 Bold).
  - Utilisée pour toute l'UI : navigation, formulaires, en-têtes de colonnes, chiffres financiers, boutons, badges.
- **Règle d'alignement numérique** : `font-variant-numeric: tabular-nums;` systématique sur tous les montants FCFA, téléphones, dates et codes d'identification.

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
Dans le diagramme de classes, l'entité `Echeance` possède les 4 valeurs du type `StatutEcheance` :
- **`A_ECHOIR`** : Échéance avant la date limite (le 10 du mois).
  - Badge maquette : **« À échoir »** (Fond `--color-info-bg` `#EAF0FB`, Texte `--color-info` `#1565C0`).
- **`SOLDEE`** : Montant restant dû = 0 FCFA.
  - Badge maquette : **« Soldé »** ou **« À jour »** (Fond `--color-success-bg` `#EAF3ED`, Texte `--color-success` `#1A6B3E`).
- **`PARTIELLE`** : Date limite passée, paiement partiel reçu (`0 < montant_paye < montant`).
  - Badge maquette : **« Partiel »** ou **« Paiement partiel »** (Fond `--color-warning-bg` `#F5EEDF`, Texte `--color-warning` `#806240`).
- **`IMPAYEE`** : Date limite passée, aucun paiement reçu (`montant_paye = 0`).
  - **Rattachement de « En retard »** : Dans la maquette (`Loyers.png`, `Locataires.png`), le badge **« En retard »** matérialise directement le statut métier **`IMPAYEE`** (ex : Yao Serge qui doit 60 000 FCFA avec 0 FCFA payé après le 10 du mois).
  - Badge maquette : **« En retard »** (Fond `--color-danger-bg` `#FAECE8`, Texte `--color-danger` `#B83A2E`).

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
- `display` : 32px / line-height 40px / Playfair Display Bold (Greeting, grands titres)
- `h1` : 26px / line-height 34px / Playfair Display SemiBold (Titres de pages)
- `h2` : 20px / line-height 28px / Playfair Display SemiBold (Titres de cartes/sections)
- `h3` : 17px / line-height 24px / Plus Jakarta Sans SemiBold (Sous-titres de cartes)
- `button` : **16px minimum** / line-height 24px / Plus Jakarta Sans **Bold (700)** (Boutons CTA)
- `body` : 14px / line-height 20px / Plus Jakarta Sans Regular (Contenu, tableaux)
- `caption` : 12px / line-height 16px / Plus Jakarta Sans Medium (En-têtes de colonnes, filtres, sous-labels)
- `badge` : 12px / line-height 16px / Plus Jakarta Sans SemiBold (Pilules de statuts)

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
