# Données de l’application et couverture API

## Règle de chargement

L’application n’ouvre les écrans métier que lorsque `VITE_API_URL` est renseignée. Sans cette variable, elle affiche « API non configurée »; aucun compte de démonstration ni état métier local n’est chargé. Au démarrage, l’ancienne clé `preuvileo_state_v4` est supprimée. Le navigateur conserve seulement la préférence de thème dans `preuvileo_preferences_v1` et le jeton de session dans `sessionStorage`.

Les jeux de données de `src/data/seedData.ts` servent aux tests uniquement. Ils ne sont pas importés par l’état d’exécution. Un écran sans route/chargeur adapté est marqué indisponible plutôt que rempli depuis le store local.

## Écrans actuellement branchés

| Écran | Source actuellement affichée | Limites visibles |
|---|---|---|
| Propriétaires | `GET /api/owners`; `GET /api/properties` et `GET /api/units`; création via `POST /api/owners`, `POST /api/properties` et `POST /api/units`. | L’édition/archivage, les mandats en lecture et les photos ne sont pas présentés comme des données chargées. Le backend a `POST /api/mandates` mais aucun `GET /api/mandates`. |
| Détail propriété | Propriétés, logements, propriétaires, baux et locataires chargés par leurs routes `GET` respectives. | Pas de photo/documents/mandat/historique travaux présenté comme chargé. Édition de propriété masquée. |
| Locataires | `GET /api/tenants`, `GET /api/leases`, propriétés et logements; création via `POST /api/tenants` et `POST /api/leases`. | L’édition, le dossier détaillé et les échéances ne sont pas accessibles depuis cet écran. La colonne des échéances indique qu’elles ne sont pas disponibles. |
| Loyers et échéances | `GET /api/echeances` (filtres `leaseId`, `month`, `year`, pagination et périmètre de biens); `GET /api/payments` et quittances; mutations via `POST /api/payments`, `POST /api/payments/preview`, `POST /api/payments/:id/cancel`, `POST /api/payments/:id/receipt/duplicate`. | Les échéances proviennent du serveur et sont rechargées après paiement/annulation. L’ouverture de mois reste automatique côté serveur lors de la création/renouvellement d’un bail; il n’existe pas encore de `POST /api/echeances/ouverture-mois`. |
| Tableau de bord | Indicateurs calculés depuis les collections chargées par l’API : propriétaires, propriétés, logements, locataires, baux et échéances. | Aucune synthèse serveur dédiée; les indicateurs dépendent du chargement complet des routes `GET` listées. |
| Vacants | `GET /api/vacants`, propriétés, logements, propriétaires et baux; création d’une visite via `POST /api/candidates`. | Il n’existe pas de `GET /api/candidates`; l’historique des candidats, frais de visite, statut de visite et conversion en bail ne sont pas affichés. Pas d’image de remplacement. |
| Versements | `GET /api/disbursements`; génération explicite via `POST /api/disbursements/generate`; validation via `POST /api/disbursements/:id/settle`. | Graphiques, synthèses locales et relevés locaux retirés. Relevé détaillé et clôture de mois ne sont pas disponibles dans cet écran. |
| Rapports | `GET /api/reports/financial-summary` uniquement. | Les exports détaillés, impressions, sauvegardes et journal ne sont pas affichés comme résultats API. |
| Travaux | `GET /api/works`; création via `POST /api/works`; modification via `PUT /api/works/:id`. | Pas de suppression logique ni de fichiers binaires; les justificatifs restent des références textuelles. |
| Paramètres | `GET /api/settings`; `GET /api/settings/host`; enregistrement via `PUT /api/settings/identity`, `.../receipts`, `.../rules`, `.../security`, `.../backup`; apparence via `GET/PUT /api/settings/appearance`; logo via `POST/DELETE /api/settings/logo`; sauvegardes via `GET/POST /api/backups`, `GET /api/backups/:id/download`, `POST /api/backups/:id/restore` et `POST /api/backups/test-directory`; clôture via `POST /api/month-closures`. | L’écran affiche un état indisponible tant que `GET /api/settings` n’a pas répondu. La restauration exige le mot de passe de la directrice et crée une sauvegarde de sécurité. La clôture n’a pas d’historique `GET /api/month-closures` affiché. |

Une erreur de chargement est distinguée d’une collection vide. Les formulaires/mutations API ne mettent à jour l’état visible qu’avec les réponses du serveur; les mutations sans endpoint ne sont pas proposées.

## Écrans masqués en attendant des données API fiables

| Écran | Motif |
|---|---|
| Dossier locataire | Les pièces d’identité, échéances détaillées et états des lieux ne sont pas servis par l’API. |
| Administration | Les routes utilisateurs/rôles existent, mais aucun adaptateur d’écran complet n’est branché. |

## Routes backend à ajouter — propositions

Les routes ci-dessous sont des propositions, pas des routes actuellement disponibles.

| Priorité / module | Routes proposées |
|---|---|
| 1 — Échéances et paiements | `GET /api/echeances?leaseId=&month=&year=` est désormais exposé (alias `GET /api/due-dates`) avec pagination et périmètre d’accès; il alimente Loyers, Tableau de bord et Impayés. Reste à ajouter `POST /api/echeances/ouverture-mois` si la génération mensuelle doit être déclenchée depuis l’interface plutôt qu’à la création/renouvellement du bail. |
| 2 — Propriétaires, mandats, propriétés et logements | `GET /api/mandates`; `PATCH /api/owners/:id`; `DELETE /api/owners/:id` (archivage logique); `PATCH /api/properties/:id`; `DELETE /api/properties/:id` (archivage logique); `PATCH /api/units/:id`; `DELETE /api/units/:id` (archivage logique). |
| 3 — Fichiers | Photos de propriétés : `POST /api/properties/:id/photos`, `GET /api/properties/:id/photos/:photoId`, `DELETE /api/properties/:id/photos/:photoId`. Pièces d’identité locataire : `POST /api/tenants/:id/identity-documents`, `GET /api/tenants/:id/identity-documents/:documentId`, `DELETE /api/tenants/:id/identity-documents/:documentId`. Les fichiers doivent être stockés côté serveur sur disque, avec métadonnées et contrôle d’accès; aucun fichier métier ne doit être simulé dans IndexedDB. |
| 4 — Locataires et travaux | `PATCH /api/tenants/:id`; `DELETE /api/tenants/:id` (archivage logique); `GET /api/works`, `POST /api/works` et `PUT /api/works/:id` sont désormais disponibles. Reste `DELETE /api/works/:id` (archivage logique). |
| 5 — Vacants et candidats | `GET /api/candidates`; `PATCH /api/candidates/:id`; `POST /api/candidates/:id/fees`; routes transactionnelles pour attribuer/libérer un logement et convertir un candidat en locataire/bail. |
| 6 — Comptabilité | La création de clôture existe (`POST /api/month-closures`); ajouter `GET /api/month-closures?month=&year=` et `POST /api/month-closures/:id/corrections`. Étendre `GET /api/statements` pour le détail par logement nécessaire au relevé imprimable. |
| 7 — Exports, import et sauvegarde | `GET /api/reports/:reportType` avec filtres/pagination et exports serveur; import Excel en deux temps (`POST /api/imports/preview`, `POST /api/imports/:batchId/commit`, `DELETE /api/imports/:batchId`); sauvegarde/restauration contrôlée (`POST /api/backups`, `POST /api/backups/:id/restore`). Le journal possède déjà `GET /api/audit`; son écran reste à brancher. |

## Routes existantes non encore raccordées à leur écran

Le backend expose notamment `POST /api/mandates`; `GET/POST/PUT /api/works`; `POST /api/baux/:id/revision`; `GET/POST/PATCH /api/arrears`; `GET/POST /api/candidates`; `GET /api/statements`; `POST /api/month-closures`; `GET /api/audit`; et les routes d’administration utilisateurs/rôles. Les paramètres, l’apparence, le logo, les sauvegardes et la clôture de mois sont désormais consommés par l’écran Paramètres. Les autres routes citées ne signifient pas que l’interface les utilise ni qu’un module affiche déjà leurs données.

## Révision de loyer

La révision met à jour le loyer convenu du bail, conserve l’historique et écrit au journal d’audit. Les échéances d’un bail étant créées pour toute sa durée dès l’activation, aucune échéance déjà générée n’est modifiée. Le nouveau loyer s’appliquera aux échéances créées lors du prochain renouvellement du bail. Les échéances déjà générées ne changent pas.
