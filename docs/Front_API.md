# Données de l’application et couverture API

## Règle de chargement

L’application n’ouvre les écrans métier que lorsque `VITE_API_URL` est renseignée. Sans cette variable, elle affiche « API non configurée »; aucun compte de démonstration ni état métier local n’est chargé. Au démarrage, l’ancienne clé `preuvileo_state_v4` est supprimée. Le navigateur conserve seulement la préférence de thème dans `preuvileo_preferences_v1` et le jeton de session dans `sessionStorage`.

Les jeux de données de `src/data/seedData.ts` servent aux tests uniquement. Ils ne sont pas importés par l’état d’exécution. Un écran sans route/chargeur adapté est marqué indisponible plutôt que rempli depuis le store local.

## Écrans actuellement branchés

| Écran | Source actuellement affichée | Limites visibles |
|---|---|---|
| Propriétaires | `GET /api/owners`; `GET /api/properties` et `GET /api/units`; mandats via `GET /api/mandates`; création via `POST /api/owners`, `POST /api/properties`, `POST /api/units` et `POST /api/mandates`; contrat du mandat via `GET/POST /api/documents` et `DELETE /api/documents/:id`. | L’édition/archivage des propriétaires et propriétés n’est pas proposée. Le contrat de mandat s’ajoute après création du mandat, depuis le même formulaire. |
| Détail propriété | Propriétés, logements, propriétaires, baux et locataires chargés par leurs routes `GET` respectives; photos de la propriété via `GET/POST /api/properties/:id/photos`, `PUT .../photos/:photoId/cover`, `PUT .../photos/order` et `DELETE .../photos/:photoId`. | Pas de documents de propriété ni d’historique travaux présenté comme chargé. Édition de propriété masquée. |
| Locataires | `GET /api/tenants`, `GET /api/leases`, propriétés et logements; création via `POST /api/tenants` et `POST /api/leases`. | L’édition et les échéances ne sont pas accessibles depuis cet écran de liste. La colonne des échéances indique qu’elles ne sont pas disponibles. |
| Dossier locataire | Locataire, bail, échéances et logement depuis l’état chargé; pièces d’identité via `GET/POST /api/tenants/:id/identity-documents` et `DELETE .../:documentId`; états des lieux via `GET/POST /api/leases/:id/inspections` (multipart avec photos) et `GET .../inspections/:inspectionId/photos/:photoId`; contrats via `GET/POST /api/documents` et `DELETE /api/documents/:id`. | Les documents de type propriétaire/mandat ne sont pas exposés sur cet écran. |
| Loyers et échéances | `GET /api/echeances` (filtres `leaseId`, `month`, `year`, pagination et périmètre de biens); `GET /api/payments` et quittances; mutations via `POST /api/payments`, `POST /api/payments/preview`, `POST /api/payments/:id/cancel`, `POST /api/payments/:id/receipt/duplicate`. | Les échéances proviennent du serveur et sont rechargées après paiement/annulation. L’ouverture de mois reste automatique côté serveur lors de la création/renouvellement d’un bail; il n’existe pas encore de `POST /api/echeances/ouverture-mois`. |
| Tableau de bord | Indicateurs calculés depuis les collections chargées par l’API : propriétaires, propriétés, logements, locataires, baux et échéances. | Aucune synthèse serveur dédiée; les indicateurs dépendent du chargement complet des routes `GET` listées. |
| Vacants | `GET /api/vacants`, propriétés, logements, propriétaires et baux; création d’une visite via `POST /api/candidates`. | Il n’existe pas de `GET /api/candidates`; l’historique des candidats, frais de visite, statut de visite et conversion en bail ne sont pas affichés. Pas d’image de remplacement. |
| Versements | `GET /api/disbursements`; génération explicite via `POST /api/disbursements/generate`; validation via `POST /api/disbursements/:id/settle`. | Graphiques, synthèses locales et relevés locaux retirés. Relevé détaillé et clôture de mois ne sont pas disponibles dans cet écran. |
| Rapports | `GET /api/reports/financial-summary` uniquement. | Les exports détaillés, impressions, sauvegardes et journal ne sont pas affichés comme résultats API. |
| Travaux | `GET /api/works`; création via `POST /api/works`; modification via `PUT /api/works/:id`; justificatifs via `GET/POST /api/works/:id/documents`, `GET .../documents/:documentId` et `DELETE .../documents/:documentId`. | Pas de suppression logique de l’ordre de travail; les références textuelles restent affichées avec les fichiers joints. |
| Paramètres | `GET /api/settings`; `GET /api/settings/host`; enregistrement via `PUT /api/settings/identity`, `.../receipts`, `.../rules`, `.../security`, `.../backup`; apparence via `GET/PUT /api/settings/appearance`; logo via `POST/DELETE /api/settings/logo`; sauvegardes via `GET/POST /api/backups`, `GET /api/backups/:id/download`, `POST /api/backups/:id/restore`, `POST /api/backups/restore-upload`, `DELETE /api/backups/:id` et `POST /api/backups/test-directory`; clôture via `POST /api/month-closures`. | L’écran affiche un état indisponible tant que `GET /api/settings` n’a pas répondu. La restauration exige le mot de passe de la directrice et la saisie `RESTAURER`, puis crée une sauvegarde de sécurité. La sauvegarde automatique est proposée à 20:00 avec 30 sauvegardes conservées par défaut; les sauvegardes de sécurité sont exclues de la rotation mais peuvent être supprimées manuellement avec confirmation. La restauration depuis un fichier affiche une progression d’envoi et contrôle le fichier avant tout remplacement. La clôture n’a pas d’historique `GET /api/month-closures` affiché. |

Une erreur de chargement est distinguée d’une collection vide. Les formulaires/mutations API ne mettent à jour l’état visible qu’avec les réponses du serveur; les mutations sans endpoint ne sont pas proposées.

## Écrans masqués en attendant des données API fiables

| Écran | Motif |
|---|---|
| Administration | Les routes utilisateurs/rôles existent, mais aucun adaptateur d’écran complet n’est branché. |

## Routes backend à ajouter — propositions

Les routes ci-dessous sont des propositions, pas des routes actuellement disponibles.

| Priorité / module | Routes proposées |
|---|---|
| 1 — Échéances et paiements | `GET /api/echeances?leaseId=&month=&year=` est désormais exposé (alias `GET /api/due-dates`) avec pagination et périmètre d’accès; il alimente Loyers, Tableau de bord et Impayés. Reste à ajouter `POST /api/echeances/ouverture-mois` si la génération mensuelle doit être déclenchée depuis l’interface plutôt qu’à la création/renouvellement du bail. |
| 2 — Propriétaires, mandats, propriétés et logements | `PATCH /api/owners/:id`; `DELETE /api/owners/:id` (archivage logique); `PATCH /api/properties/:id`; `DELETE /api/properties/:id` (archivage logique); `PATCH /api/units/:id`; `DELETE /api/units/:id` (archivage logique). |
| 3 — Fichiers | **Implémenté et raccordé.** Photos de propriétés (`/api/properties/:id/photos`, couverture et ordre), pièces d’identité locataire (`/api/tenants/:id/identity-documents`), photos d’états des lieux (`/api/leases/:id/inspections`), justificatifs de travaux (`/api/works/:id/documents`) et documents versionnés rattachés à un bail, mandat, bien, propriétaire ou locataire (`/api/documents`). Les fichiers sont stockés côté serveur sur disque, avec métadonnées et contrôle d’accès; aucun fichier métier n’est simulé dans IndexedDB. |
| 4 — Locataires et travaux | `PATCH /api/tenants/:id`; `DELETE /api/tenants/:id` (archivage logique); `GET /api/works`, `POST /api/works` et `PUT /api/works/:id` sont désormais disponibles. Reste `DELETE /api/works/:id` (archivage logique). |
| 5 — Vacants et candidats | `GET /api/candidates`; `PATCH /api/candidates/:id`; `POST /api/candidates/:id/fees`; routes transactionnelles pour attribuer/libérer un logement et convertir un candidat en locataire/bail. |
| 6 — Comptabilité | La création de clôture existe (`POST /api/month-closures`); ajouter `GET /api/month-closures?month=&year=` et `POST /api/month-closures/:id/corrections`. Étendre `GET /api/statements` pour le détail par logement nécessaire au relevé imprimable. |
| 7 — Exports, import et sauvegarde | `GET /api/reports/:reportType` avec filtres/pagination et exports serveur; import Excel en deux temps (`POST /api/imports/preview`, `POST /api/imports/:batchId/commit`, `DELETE /api/imports/:batchId`); sauvegarde/restauration contrôlée implémentée (`POST /api/backups`, `POST /api/backups/:id/restore`, `POST /api/backups/restore-upload`, `DELETE /api/backups/:id`). Le journal possède déjà `GET /api/audit`; son écran reste à brancher. |

## Routes existantes non encore raccordées à leur écran

Le backend expose notamment `GET/POST/PUT /api/works`; `POST /api/baux/:id/revision`; `GET/POST/PATCH /api/arrears`; `GET/POST /api/candidates`; `GET /api/statements`; `POST /api/month-closures`; `GET /api/audit`; et les routes d’administration utilisateurs/rôles. Les paramètres, l’apparence, le logo, les sauvegardes et la clôture de mois sont désormais consommés par l’écran Paramètres. Les autres routes citées ne signifient pas que l’interface les utilise ni qu’un module affiche déjà leurs données.

## Révision de loyer

La révision met à jour le loyer convenu du bail, conserve l’historique et écrit au journal d’audit. Les échéances d’un bail étant créées pour toute sa durée dès l’activation, aucune échéance déjà générée n’est modifiée. Le nouveau loyer s’appliquera aux échéances créées lors du prochain renouvellement du bail. Les échéances déjà générées ne changent pas.

## Restauration manuelle d’anciens fichiers `.dump`

Les anciennes sauvegardes créées avant le format `PREUVILEO_BACKUP_ARCHIVE_V1` ne peuvent pas être restaurées depuis l’écran Paramètres. Pour restaurer un fichier `.dump` seul, utiliser `pg_restore` sur une base d’essai vide, puis vérifier les données avant toute utilisation réelle. Le fichier `.dump` ne contient pas le dossier `storage` : les photos et documents doivent être restaurés séparément depuis une autre copie. Ne jamais restaurer directement sur la base de production sans sauvegarde préalable vérifiée.
