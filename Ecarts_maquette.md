# Écarts Maquette et Compléments Fonctionnels — PREUVILEO-MANAGE

Ce document recense tous les écrans, fenêtres modales, dialogues d'alerte et parcours utilisateurs qui ne sont **pas représentés** ou qui ne sont que **partiellement esquissés** dans les maquettes Figma / PDF, mais qui sont **strictement exigés** par le Cahier des Charges (CDC), les Règles de Gestion (RG-01 à RG-51) et le Backlog (66 user stories).

Il sera complété et tenu à jour tout au long du développement.

---

## 1. Liste des écrans et composants ajoutés ou complétés

### 1.1 Sécurité & Authentification (Lot 1 — E1, E2)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Écran de récupération de mot de passe (`PasswordRecoveryModal`)** | US-015, US-003 | RG-51, BF-52 | La maquette de connexion ne montre qu'un lien texte "Mot de passe oublié ?". *Choix de conception à confirmer avec la cliente* : proposition simulée par question/réponse secrète en l'absence de serveur mail/SMS dans la version initiale. |
| **Bannière et écran de compte bloqué (`AccountLockedAlert`)** | US-011, US-002 | RG-50, BF-53 | La maquette ne prévoit aucun retour visuel en cas de dépassement des tentatives infructueuses (paramètre réglable, ex. : 5 tentatives). Un écran d'information avec consigne de contacter l'administrateur est nécessaire. |
| **Écran de verrouillage de session pour inactivité (`SessionLockScreen`)** | US-011, US-004 | RG-49, BF-54 | Absent de la maquette. Après un délai d'inactivité paramétrable, l'écran doit se verrouiller avec saisie du mot de passe pour reprendre le travail sans perdre la page en cours. |
| **Modale d'affectation des propriétés par utilisateur (`PropertyAssignmentModal`)** | US-014 | RG-46, ENF-07 | Le diagramme de classes et la story US-014 stipulent qu'un gestionnaire peut être restreint à certaines propriétés. La maquette montre une modale utilisateur simple sans ce sélecteur de périmètre. |

---

### 1.2 Référentiels & Contrats (Lot 1 — E1)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Modale d'état des lieux d'entrée et de sortie (`InspectionModal`)** | US-007, US-015, US-016 | RG-13, RG-38, BF-11 | La maquette du dossier locataire mentionne les états des lieux mais n'offre aucun écran pour saisir les constatations, joindre des photos et comparer l'entrée avec la sortie. |
| **Modale de révision de loyer d'un logement (`RentRevisionModal`)** | US-008, US-010 | RG-07, BF-06 | La modification de loyer doit s'appliquer uniquement aux échéances futures sans altérer les échéances passées ni les quittances émises. Un dialogue dédié avec confirmation d'impact est indispensable. |
| **Formulaire de création / renouvellement de mandat (`MandatFormModal`)** | US-002, US-007 | RG-03, RG-04, BF-02 | Permet de fixer la date de début, la durée, le taux de commission (10% par défaut) et d'exclure automatiquement les propriétés propres de RAMIA GROUP. *Conformité Loi 2013-450* : pas de clauses superflues, recueil strict des données du mandat. |

---

### 1.3 Loyers, Paiements & Quittances (Lot 2 — E3, E4)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Alerte interactive de doublon de paiement (`DuplicatePaymentAlertModal`)** | US-021, US-019 | RG-19, BF-14 | Le diagramme de séquence montre l'alternative [Doublon probable] : même locataire, même montant, même jour. L'utilisateur peut annuler ou forcer avec le flag `confirmerDoublon`. |
| **Modale d'annulation de paiement avec motif obligatoire (`PaymentCancelModal`)** | US-023, US-020 | RG-20, BF-15, US-065 | Aucune suppression physique n'est permise. Le paiement doit être marqué "annulé", le motif enregistré dans le journal d'audit, et les échéances réouvertes. Absent de la maquette. |
| **Modale d'annulation de quittance avec filigrane (`ReceiptCancelModal`)** | US-029, US-024 | RG-24, BF-22 | La quittance garde son numéro séquentiel mais reçoit le filigrane et badge rouge « ANNULÉE ». Un dialogue de confirmation avec saisie de motif est requis. |
| **Générateur et visualiseur de duplicata (`ReceiptDuplicateView`)** | US-028, US-023 | RG-23, BF-21 | La maquette montre la quittance originale. Le duplicata doit afficher lisiblement la mention « DUPLICATA » en filigrane sans modifier le numéro original. |
| **Modale de restitution de caution (`DepositRefundModal`)** | US-033, US-027 | RG-13, RG-39, RG-40, BF-37 | Permet de calculer le montant net à restituer : `Caution versée − Travaux de remise en état`, de solder la caution et de produire le reçu de restitution. |
| **Dialogue de validation et clôture du mois (`MonthCloseModal`)** | US-040, US-064 | RG-16, BF-16 | Bilan récapitulatif du mois. Les chiffres sont figés, mais une correction ultérieure exceptionnelle reste possible et tracée obligatoirement au journal des opérations (la clôture n'est pas irréversible). |

---

### 1.4 Frais d'entrée, Versements & Travaux (Lot 3 — E5, E6)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Modale de répartition des frais d'entrée (`EntryFeeSplitModal`)** | US-036, US-030 | RG-12, RG-26, BF-24 | Les frais d'entrée (1 mois de loyer) sont répartis librement à chaque dossier entre 2 ou 3 parties (démarcheur, propriétaire, agence). La somme des parts doit obligatoirement égaler le montant exact du mois de loyer. |
| **Dialogue de validation d'un versement propriétaire (`DisbursementValidationModal`)** | US-039, US-032 | RG-28, BF-26 | Réservé à l'administrateur (directrice). Récapitule le calcul exact (`Loyers − Frais agence − Travaux`), saisit le mode et la référence. |
| **Composant de téléversement de justificatifs de travaux (`WorkOrderAttachmentModal`)** | US-043, US-035 | RG-37, BF-33 | Permet de rattacher devis, factures d'artisans et photos avant/après aux travaux pour justification auprès du propriétaire. |

---

### 1.5 Impayés & Procédures d'expulsion (Lot 4 — E7)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Modale de relance rapide avec copie du message (`QuickReminderModal`)** | US-047, US-038 | RG-31, BF-29 | Message pré-rédigé personnalisé avec nom, montant, période et numéro Mobile Money de l'agence, prêt à être copié d'un clic (pas d'envoi automatique). |
| **Bannière et modale d'ouverture de dossier impayé (`OpenArrearsCaseModal`)** | US-048, US-039 | RG-32, BF-30 | Ouverture d'un dossier lorsque la tolérance paramétrable est dépassée (la tolérance est un paramètre réglable par la directrice, avec une valeur par défaut indicative/exemple). |
| **Assistant de progression du dossier d'impayé (`ArrearsStageProgressionModal`)** | US-049, US-040 | RG-33, BF-30 | Permet d'avancer de Relance → Sommation → Mise en demeure → Huissier → Issue, avec date d'acte, document joint et responsable de l'action. |
| **Générateur de courriers juridiques pré-remplis (`LegalNoticeLetterModal`)** | US-050, US-044 | US-050, BF-30 | Génération des modèles officiels de Sommation et de Mise en demeure pré-remplis au format imprimable / PDF. |
| **Modale de saisie des frais de procédure (`ProcedureFeeModal`)** | US-051, US-041 | RG-34, BF-31 | Saisie des frais d'huissier et de justice imputés au relevé du propriétaire. |
| **Modale de clôture et décision d'issue d'un impayé (`ArrearsCaseCloseModal`)** | US-052, US-042 | RG-35, BF-32 | Enregistre l'issue définitive : Règlement complet, Expulsion sans recouvrement, ou Poursuite judiciaire avec date et observations. |
| **Pénalité de retard facultative (`LatePenaltySettings`)** | US-053, US-043 | RG-36, US-053 | Paramétrage d'une pénalité facultative (taux %, base de calcul, périodicité), inactive par défaut et activable uniquement sur décision de la directrice. |

---

### 1.6 Reprise des données Excel (Lot 4 — E8)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Assistant d'importation Excel en deux temps (`ExcelImportWizard`)** | US-054, US-053 | RG-44, RG-45, BF-41, BF-42, BF-43 | L'onglet de la maquette ne montre qu'un schéma. Le composant complet comprend : (1) Glisser-déposer du fichier, (2) Analyse sans écriture avec détection de doublons/incohérences, (3) Tableau interactif des anomalies filtrable par gravité, (4) Bouton d'écriture validée ou d'annulation totale en bloc. |

---

### 1.7 Reporting, Exports & Sauvegardes (Lot 5 — E9)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Page / Modale de l'état journalier des encaissements (`DailyCollectionsModalPage`)** | US-057, US-050 | BF-45 | Permet de pointer la caisse du jour : total espèces et total Mobile Money collectés sur une date choisie, indispensable pour le contrôle quotidien de caisse de Mme Guei. |
| **Dialogue de confirmation de restauration avec alerte écrasement (`RestoreConfirmationModal`)** | US-058, US-060 | RG-48, BF-50 | Alerte critique avec confirmation explicite que la restauration d'une sauvegarde remplace l'intégralité des données actives. |

---

### 1.8 Logements vacants & Candidats (Lot 6 — E10)

| Écran / Composant ajouté | Story concernée | Règle CDC | Raison de l'ajout |
|---|---|---|---|
| **Modale de transformation candidat en locataire (`ConvertCandidateModal`)** | US-062, US-048 | RG-43, BF-40 | Pré-remplit les données du candidat (nom, téléphone) dans un formulaire de création de locataire et enchaîne directement avec la création du bail pour le logement vacant sans double saisie. |

---

## 2. Thèmes d'affichage dérivés (Propositions optionnelles)

- **Thème par défaut (Officiel de la maquette)** : Fond `#F4F6FB`, sidebar `#0D204C`, cartes `#FFFFFF`, accent `#E8631A`.
- **Thème Sombre (Proposition dérivée)** : Déclinaison nocturne pour le travail prolongé ou en faible luminosité. Noté comme choix d'ergonomie dérivé, entièrement optionnel et paramétrable dans les Paramètres.
- **Thème Agence Contraste Élevé (Proposition dérivée)** : Déclinaison à contraste renforcé pour conditions de luminosité solaire intense ou postes anciens. Noté comme choix dérivé.

---

## 3. États transversaux systématiques (Ergonomie & Robustesse)

Pour **chaque écran et tableau** de l'application :
1. **État de chargement (`LoadingSkeleton` / `Spinner`)** : Affichage d'un squelette visuel lors des transitions de données.
2. **État vide (`EmptyState`)** : Message explicite, illustration discrète et bouton d'action contextuel (ex. : *"Aucun impayé ce mois-ci"*, *"Aucun logement vacant"*).
3. **Bannières d'erreur (`ErrorAlert`)** : Messages d'erreur clairs en français avec bouton de réessai.
4. **Dialogue de confirmation d'action irréversible (`ConfirmDialog`)** : Utilisé pour les annulations, clôtures de mois, suppressions d'utilisateurs et restaurations.
