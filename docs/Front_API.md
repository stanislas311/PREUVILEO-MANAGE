# Branchement progressif du front à l’API

L’API est utilisée uniquement lorsque `VITE_API_URL` est renseignée. Sans cette variable, les modules continuent d’utiliser l’état local et ses stockages habituels. Les routes indiquées ci-dessous sont celles présentes dans `backend/src/routes` au moment de ce suivi; les limites listées restent non branchées tant que leur route n’existe pas.

| Module | Connecté dans cette phase | Reste simulé côté front | Manquant côté backend |
|---|---|---|---|
| Propriétaires | Liste et création; création d’un mandat via routes existantes. | Liste des mandats et données de propriétés/logements affichées dans la même page. | Modification et archivage logique du propriétaire; liste et modification des mandats. |
| Propriétés et logements | Liste et création de propriétés/logements via l’API. | Photos IndexedDB, données détaillées et mandat restent locaux; transitions attribution/libération continuent par les actions locales. | Modification/archivage de propriété, modification et suppression logique de logement, photos sur disque et endpoints dédiés d’attribution/libération. |
| Locataires | Liste et création de fiches via l’API. | Modifications et pièces jointes restent locales; seules les métadonnées des pièces sont envoyées. | Modification/suppression logique et endpoints d’upload/lecture des pièces d’identité stockées sur disque. |
| Baux | Liste, création, renouvellement et clôture utilisent les routes API existantes. | Échéances et détails financiers affichés localement; création de bail ne crée pas les paiements/quittances d’entrée. | Lecture d’échéances et création atomique complète avec paiements, quittances, avance et ventilation des frais. |
| Paiements et quittances | Liste des paiements/quittances, aperçu FIFO serveur, encaissement avec confirmation de doublon, annulation motivée et duplicata. | Échéances affichées et clôture mensuelle restent locales; rechargement des échéances après un paiement/annulation n’est pas possible. | Lecture des échéances; versements d’entrée/caution et quittances imprimables depuis une route dédiée. |
| Versements | Liste API, génération explicite des versements manquants et validation du versement. | Graphiques, synthèse et relevé imprimable détaillé restent locaux; clôture mensuelle n’est pas branchée. | Lecture des clôtures/corrections; relevé détaillé par logement (l’API fournit seulement les lignes agrégées par propriété). |
| Impayés | Liste des dossiers, ouverture serveur, avancement d’étape et clôture par issue. | Échéances/retards, pénalités, historique détaillé, frais de procédure et relances restent locaux ou indisponibles. | Lecture de l’historique des étapes; stockage des frais et transitions de paiement qui clôturent automatiquement un dossier. |
| Vacants et candidats | Liste des logements vacants et création de visites. | Liste des candidats après rechargement, statuts, frais, attribution/libération et conversion en bail restent locaux ou indisponibles. | Liste/modification des candidats; routes de statut de visite, frais de visite et conversion atomique en bail. |
| Rapports | Synthèse financière API agrégée. | État journalier, exports, impressions, journal affiché et sauvegarde/restauration restent locaux ou désactivés. | Filtres/rapports détaillés, exports serveur, lecture du journal d’audit et sauvegarde/restauration. |
| Import Excel | Non demandé dans l’ordre de phase 3. | Import prévisualisé et appliqué localement. | Import Excel en deux temps et annulation de lot. |
| Sauvegarde | Non demandé dans l’ordre de phase 3. | Sauvegarde/restauration front locale. | Route/outil serveur de sauvegarde et restauration contrôlée. |

## Propriétaires — phase 3

Les appels `GET /api/owners` et `POST /api/owners` alimentent la liste et la création. `POST /api/mandates` enregistre un mandat. L’API ne fournit pas encore la modification/archivage des propriétaires ni la lecture/modification des mandats; ces opérations sont refusées en mode API plutôt que présentées comme réussies localement. Les propriétés et logements de la page ne sont pas encore chargés depuis l’API.

## Propriétés et logements — phase 3

`GET /api/properties`, `GET /api/units`, `POST /api/properties` (avec ses logements) et `POST /api/units` sont intégrés. Les modifications de propriété/logement et l’ajout de photos ne sont pas disponibles via l’API; les photos et opérations d’attribution/libération restent locales.

## Locataires — phase 3

`GET /api/tenants` et `POST /api/tenants` sont intégrés pour les fiches et les métadonnées CNI/Passeport/Attestation. La lecture backend respecte maintenant le périmètre des propriétés de la session. La modification est refusée en mode API faute de route. Les scans de pièces d’identité restent locaux; aucun transfert de fichier n’est fait.

## Baux — phase 3

`GET /api/leases`, `POST /api/leases`, `POST /api/leases/:id/renew` et `POST /api/leases/:id/close` sont disponibles dans l’adaptateur/store. La création enregistre le bail et ses échéances côté serveur, mais l’endpoint backend ne crée pas les paiements, quittances, avance ou ventilation des frais d’entrée gérés par le flux local; l’interface affiche un avertissement. Les échéances ne sont pas encore chargées par un endpoint front.

## Paiements et quittances — phase 3

`GET /api/payments` et `GET /api/payments/:id/receipt` chargent l’historique; `POST /api/payments/preview` fournit la répartition serveur et `POST /api/payments` enregistre le paiement avec sa quittance atomique. Le serveur décide d’un doublon et requiert `confirmerDoublon`; `POST /api/payments/:id/cancel` annule avec motif et `POST /api/payments/:id/receipt/duplicate` marque le duplicata. Les mutations attendent une réponse réussie avant d’annoncer un succès.

L’affichage local des échéances et la clôture mensuelle restent simulés faute d’endpoint de lecture/clôture; les échéances ne sont donc pas rafraîchies après encaissement ou annulation. Les paiements de caution/frais d’entrée et l’impression ou le téléchargement d’une quittance côté API restent non branchés.

## Versements — phase 3

`GET /api/disbursements` alimente le tableau; le bouton de génération explicite appelle `POST /api/disbursements/generate` uniquement pour les propriétés sans ligne pour le mois sélectionné, et la validation appelle `POST /api/disbursements/:id/settle`. Le rafraîchissement ne crée pas de données. Le tableau est API; l’analyse, les agrégats, les relevés imprimables détaillés et les échéances des versements restent locaux. Bien que `GET /api/statements` et `POST /api/month-closures` existent, ils ne sont pas branchés : aucun endpoint ne relit les clôtures et le relevé ne contient pas le détail par logement attendu par le modèle front. Les corrections de clôture n’ont pas de route backend.

## Impayés — phase 3

`GET /api/arrears`, `POST /api/arrears` et `PATCH /api/arrears/:id/stage` chargent et gèrent les dossiers avec validation des transitions côté serveur. Les échéances en retard et statistiques locales sont masquées en mode API; l’ouverture d’un dossier interroge le serveur pour vérifier le solde réel. Les routes actuelles ne relisent pas `arrears_history` et ne stockent pas les frais de procédure; la création et la mise à jour des étapes ne les transmettent donc pas. Les lettres, rappels, pénalités et historique détaillé restent non branchés.

## Vacants et candidats — phase 3

`GET /api/vacants` alimente les logements vacants et `POST /api/candidates` crée une visite. Le retour de création est visible dans la session courante, mais il n’existe pas de `GET /api/candidates`; les candidats ne peuvent pas être rechargés après navigation/reconnexion. Les modifications de statut, frais de visite, attribution/libération et conversion en locataire/bail sont désactivés/refusés en mode API plutôt que traités localement. Le backend manque de routes pour ces opérations.

## Rapports — phase 3

`GET /api/reports/financial-summary` alimente une synthèse globale des loyers encaissés, cautions encaissées, versements et nombre de baux, avec le périmètre de propriété appliqué par le serveur. Le contrat ne fournit pas les filtres détaillés ni assez de données pour les exports existants; l’état journalier, exports/impressions, journal et sauvegarde/restauration locaux sont masqués ou désactivés en mode API afin d’éviter des résultats issus des données de démonstration.
