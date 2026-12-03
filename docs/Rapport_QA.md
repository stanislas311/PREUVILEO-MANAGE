# Rapport qualité — PREUVILEO-MANAGE

**Mise à jour après les phases 2 à 4.** Ce rapport distingue les résultats du front local, les tests HTTP avec base simulée et les essais PostgreSQL sur `preuvileo_essais`. Les commits locaux des modules sont listés plus bas; aucun push ni changement GitHub n'a été effectué. Les scripts de nettoyage et de sauvegarde sont écrits, mais n'ont pas été exécutés.

## Stratégie et périmètre

La recette combine les tests Vitest du front, les tests Vitest/Supertest de l'API, des scénarios Playwright sur le front local, l'extraction de texte des PDF générés, la validation OpenAPI Redocly et un benchmark navigateur sur un jeu synthétique de 500 logements. Les tests API unitaires utilisent un pool PostgreSQL simulé; les tests d'intégration PostgreSQL ont ciblé `preuvileo_essais`. Le stockage local reste le défaut; lorsque `VITE_API_URL` est défini, l'authentification et plusieurs modules utilisent les routes API existantes, selon les limites détaillées dans [`Front_API.md`](./Front_API.md).

Les critères de réception ont été extraits de la section 11 du cahier des charges; les seuils de performance proviennent de sa section 7.1. Les extractions brutes sont conservées dans [`qa/acceptance-criteria-extraction.txt`](./qa/acceptance-criteria-extraction.txt) et [`qa/performance-threshold-extraction.txt`](./qa/performance-threshold-extraction.txt).

## Résultats des commandes

| Vérification | Résultat observé |
|---|---|
| `npx tsc --noEmit` | Réussi, code 0; sortie brute [`final-tsc.txt`](./qa/final-tsc.txt). |
| `npm test` | 29 fichiers, 109 tests réussis, code 0; sortie brute [`final-frontend-tests.txt`](./qa/final-frontend-tests.txt). |
| `npm run build` | Réussi, code 0; sortie brute [`final-frontend-build.txt`](./qa/final-frontend-build.txt). L'entrée applicative `index` fait 178,60 kB et le plus gros chunk (`xlsx`) 424,72 kB (gzip 141,75 kB). |
| `npm run backend:build` | Réussi. |
| `npm run backend:test` | Phase 1 : 3 fichiers, 13 tests réussis sur `preuvileo_essais`; sortie brute [`phase1-backend-tests-final.txt`](./qa/phase1-backend-tests-final.txt). |
| `npm run test:coverage` | 29 fichiers, 109 tests; lignes 24,15 %, fonctions 53,88 %, branches 70,05 %. Sortie brute [`final-frontend-coverage.txt`](./qa/final-frontend-coverage.txt). |
| `npm run backend:test:coverage` | Mesure antérieure : 8 tests; lignes 26,80 %, fonctions 54,05 %, branches 62,50 %. Elle précède la campagne d'intégration à 13 tests; non recalculée pendant cette mise à jour. |
| `npm run test:print` | 5/5 documents ont le texte attendu : quittance, relevé propriétaire, courrier d'impayé, fiche de caisse et liste exportée. MiKTeX affiche un avertissement de compatibilité, mais la commande se termine avec succès. |
| `node scripts/recette-playwright.mjs` | Tous les 12 scénarios finaux réussissent : accès par rôle, entrée locataire/bail/caution/avance, paiement partiel, doublon, annulation, relevé/versement, clôture/correction auditée, impayés, import, sauvegarde/restauration, candidat et cycle logement. |
| `node scripts/capture-lots5-6.mjs` | Réussi aux échelles 1x et 2x; exports Excel numériques, fiche A4, sauvegarde/restauration locale et captures clair/sombre vérifiés. |
| `npm run api:lint` | `docs/openapi.yaml` validé par Redocly; Swagger UI est servi par le back-end sur `/api/docs`. |
| `npm run api:docs` | Documentation autonome générée dans `docs/api.html` (420 KiB). |
| `psql --version` / `pg_isready` | PostgreSQL client 17.7; le serveur local accepte les connexions sur `127.0.0.1:5432`. |
| Précontrôle initial de la base `postgres` | Échec : `FATAL: le rôle « DELL » n'existe pas`; aucune migration/seed n'a été lancée lors de ce précontrôle. Les opérations autorisées ultérieurement sur `preuvileo_essais` et `preuvileo` sont documentées séparément ci-dessous. |

### Couverture

La couverture est mesurée par `@vitest/coverage-v8` (dépendance de développement), avec des périmètres séparés : `src/**/*.ts(x)` pour le front et `backend/src/**/*.ts` pour le back-end. Les chiffres front ci-dessus sont ceux du run final de 109 tests; les chiffres backend restent ceux de la mesure antérieure à l'intégration PostgreSQL. Les résumés JSON et les sorties texte sont dans [`qa/coverage-frontend/`](./qa/coverage-frontend/) et [`qa/coverage-backend/`](./qa/coverage-backend/). La couverture globale de lignes reste basse, notamment parce que de nombreux composants React ne sont pas montés par les tests.

## Matrice des 66 user stories

La matrice détaillée, avec identifiant, statut, preuve dans le code et référence de test, reste dans [`Tableau_couverture.md`](../Tableau_couverture.md). Comptage recalculé depuis ses lignes `US-001` à `US-066` : **48 Fait, 14 Partiel, 4 Simulé**. « Fait » dans cette matrice décrit l'état fonctionnel indiqué par le document; il ne signifie pas que chaque exigence a été validée sur PostgreSQL ou en recette direction.

## Critères d'acceptation — section 11

| Test demandé | Résultat fondé sur les preuves | État |
|---|---|---|
| Rejouer un mois réel du fichier Excel | Un scénario d'import de démonstration passe, mais aucun mois du fichier réel ni calcul de contrôle de la direction n'a été rejoué. | **Non réalisé** |
| Paiement partiel puis complément le mois suivant | Playwright vérifie le passage partiel → soldé à la même date de simulation; le test PostgreSQL vérifie le complément, mais pas un mois calendaire suivant. | **Partiel** |
| Paiement de deux mois de loyer d'avance | Le test d'intégration PostgreSQL de phase 1 couvre l'avance de deux mois sur `preuvileo_essais`; aucune recette métier n'a été faite contre `preuvileo`. | **Réussi sur la base d'essais** |
| Avertissement de paiement en doublon | Playwright vérifie l'avertissement et l'absence d'écriture avant confirmation explicite. | **Réussi sur le front local** |
| Quittances simultanées depuis deux postes | 20 paiements concurrents ont été testés sur PostgreSQL `preuvileo_essais`, avec numéros uniques et consécutifs; deux postes physiques/session clients indépendants n'ont pas été simulés et `preuvileo` n'a pas été testée. | **Partiel** |
| Coupure d'Internet, fonctions utilisables | Le front local est autonome, mais aucune coupure réseau n'a été injectée pendant une recette. | **Non réalisé** |
| Changement du taux de frais d'un mandat | Aucun scénario mesurant le gel des anciens relevés et le nouveau calcul. | **Non réalisé** |
| Entrée et sortie d'un locataire | L'entrée, le bail, la caution, l'avance et la quittance combinée passent; la restitution de caution après travaux n'a pas été testée. | **Partiel** |
| Impayé simulé jusqu'à l'issue | Le scénario Playwright de retard, relance et dossier simulé passe sur l'état local. | **Réussi sur le front local** |
| Import du fichier Excel fourni | Le scénario de détection d'anomalies et d'annulation d'un lot de démonstration passe; le classeur fourni par l'entreprise et une reprise validée ne sont pas disponibles ici. | **Partiel** |
| Utilisateurs, rôles et limites | Les scénarios de rôles du front passent; les tests API couvrent les refus sans session/de droits et l'intégration PostgreSQL vérifie les droits et le blocage après échecs sur `preuvileo_essais`. | **Réussi sur le front local et la base d'essais** |
| Sauvegarde et restauration après perte simulée | Les scénarios locaux vérifient le retour de l'état sans rechargement; aucune restauration d'une base PostgreSQL n'a eu lieu. | **Réussi pour le front local uniquement** |
| Performance sur 500 logements | Le rendu du détail d'une propriété avec 500 logements synthétiques est mesuré trois fois (voir ci-dessous); recherche, paiement, relevé et historique de dix ans ne sont pas mesurés. | **Partiel** |
| Relevé propriétaire imprimé/exporté en PDF | Génération PDF A4 et présence du texte vérifiées; le modèle final et la zone de signature ne sont pas approuvés par la direction. | **Partiel** |

**Décision de recette : non prononcée.** Tous les essais indispensables du cahier doivent être réussis pour accepter l'application; plusieurs restent non réalisés/partiels et aucun procès-verbal signé par la directrice n'a été produit pendant cette exécution.

## Performance sur 500 logements

Commande reproductible : `npm run qa:performance:500` avec le serveur front local lancé. Le script crée 500 logements synthétiques dans le `localStorage` d'un contexte Chrome Playwright isolé, ouvre le détail de la propriété et vérifie que les 500 lignes sont rendues. Résultats bruts : **4 017 ms**, **2 052 ms**, **2 577 ms**; les trois essais respectent le seuil d'ouverture de moins de 5 secondes. La taille sérialisée du jeu utilisé était de **115 402 octets**.

Cette mesure concerne uniquement le rendu local d'une liste synthétique. Le tableau des logements n'expose pas de filtre de recherche : la recherche sous 2 secondes n'est donc **pas réalisée**. Paiement-quittance sous 3 secondes, relevé d'une propriété sous 5 secondes, 10 ans d'historique et performance avec PostgreSQL sont également **non réalisés**.

## Sécurité et intégrité

- **Mots de passe :** le front de démonstration stocke des empreintes PBKDF2 et ses tests dédiés réussissent. Le back-end utilise `bcryptjs`; l'authentification et le verrouillage après échecs sont couverts par l'intégration sur `preuvileo_essais`.
- **Sessions et droits :** le back-end stocke le hash d'un jeton de session opaque, applique des droits par module et vérifie le périmètre utilisateur. Les tests couvrent les refus sans session/de droits; le contrôle des rôles et le blocage de connexion sont également exercés sur la base d'essais.
- **Journal :** les opérations sensibles du back-end écrivent dans `audit_log`; l'intégration PostgreSQL vérifie le comportement append-only. Les flux frontaux de correction et de restauration contrôlent séparément les traces locales.
- **Dépendances :** `npm audit` retourne un code de sortie non nul et **11 avis** (6 modérés, 2 élevés, 3 critiques). `npm audit --omit=dev` retourne **1 avis élevé**, relatif à la dépendance de production `xlsx`; l'audit indique qu'aucune mise à jour automatique n'est disponible. Les avis critiques/modérés restants concernent notamment la chaîne Vitest/Vite et la couverture. Aucun `npm audit fix` n'a été exécuté.
- **Conformité / données :** pas de données réelles ou de copies de pièces d'identité utilisées dans la recette; la sécurité d'un stockage serveur et les sauvegardes multi-support ne sont pas démontrées.

## Défauts historiques et ajustements de recette

Les titres du journal Git local attestent de corrections antérieures, sans permettre à eux seuls de conclure à l'absence d'autres défauts : `925b87c` (« Corrige l'impression des documents et ajoute un test PDF »), `4634676` (« Sécurise les mots de passe PBKDF2 et personnalise la matrice d'accès »), `94cf5ea` (« Calcule dynamiquement les versements et ajoute la confirmation de clôture ») et `1c610eb` (paiements atomiques et quittances).

Les essais Playwright ont révélé des sélecteurs/assertions de recette périmés (libellé de pièce d'identité, en-tête Excel après les lignes de titre, confirmation de clôture, champs requis pour créer un locataire et confirmation personnalisée de restauration). Les scripts ont été ajustés à l'interface actuelle; aucun de ces constats n'a été présenté comme défaut de logique financière de l'application.

La police **Plus Jakarta Sans** apparaît dans le build car `main.tsx`/`globals.css` l'importent et le token `--font-amount` l'applique aux chiffres tabulaires (`.tabular-nums`, `.amount`, montants de quittance et KPI). C'est une exception de typographie limitée aux montants; Inter reste la police générale, et le contrôle Playwright des pages de rapports/vacants observe « Inter Variable ». Les SVG de logo nomment aussi cette police dans leurs attributs de texte.

## Limites et risques de livraison

1. Les migrations, le seed et les tests d'intégration ont été exécutés sur `preuvileo_essais`; aucun test n'a été lancé contre `preuvileo`. Les tests intégrés couvrent notamment les quittances concurrentes, les paiements partiels/avances, doublons, annulations, rollback, droits, verrouillage de connexion et audit append-only. Les opérations du script de nettoyage et la sauvegarde `pg_dump` restent non réalisées.
2. Le back-end est compilé et ses parcours ciblés ont été testés sur la base d'essais, mais plusieurs routes de la spécification restent incomplètes ou non éprouvées (notamment documents/photos, import, exports, sauvegarde et certaines opérations de cautions/candidats).
3. Le front fonctionne localement par défaut, et l'authentification ainsi que certains modules passent à l'API quand `VITE_API_URL` est configurée. Les limites module par module, le hors-ligne multi-utilisateur, les sauvegardes sur second support, le déploiement et la validation juridique restent à réceptionner.
4. L'avis npm élevé sur `xlsx` est présent dans une dépendance de production; le rapport d'audit complet doit être examiné avant mise en production.
5. Les simulations n'utilisent ni le fichier Excel original ni des données métier anonymisées. Aucun seuil non mesuré n'est réputé conforme.

## Annexes de sorties brutes

Les sorties complètes des commandes et scénarios sont conservées dans [`docs/qa/`](./qa/), notamment :

- Tests/build : `frontend-tests-final.txt`, `frontend-build-final.txt`, `backend-tests-final.txt`, `backend-build-final.txt`.
- Couverture : `frontend-coverage-output.txt`, `backend-coverage-output.txt`, `coverage-frontend/coverage-summary.json`, `coverage-backend/coverage-summary.json`.
- Recettes navigateur/PDF : `playwright-print-output.txt`, `playwright-recette-verified-output.txt`, `playwright-lots5-6-verified-output.txt`.
- Performance, PostgreSQL, contrat/doc API : `performance-500-output.txt`, `postgres-precheck-final.txt`, `openapi-lint-final.txt`, `redoc-build-final.txt`.
- Validations finales front et scripts de phase 4 : `final-tsc.txt`, `final-frontend-tests.txt`, `final-frontend-build.txt`, `final-frontend-coverage.txt`, `phase4-script-syntax.txt`, `phase4-preuvileo-migration-seed-output.txt`.
- Sécurité et provenance : `npm-audit-output.json`, `npm-audit-production-output.json`, `git-history-output.txt`.

Les autres fichiers `playwright-*-output.txt` enregistrent aussi les premières tentatives et leurs erreurs; les journaux suffixés `verified` sont les exécutions finales réussies.

## Mise à jour phase 1 — validation backend sur base d'essais

### Cible et préconditions

La migration, le seed et tous les tests PostgreSQL de cette phase ont ciblé exclusivement `preuvileo_essais` avec le rôle `preuvileo`. Aucun accès à la base réelle `preuvileo` n'a été lancé. Avant chaque opération, la base de départ a été vérifiée comme `preuvileo` puis transformée en adresse de test uniquement via la variable d'environnement de processus `DATABASE_URL`; `backend/.env` n'a été ni lu ni affiché pour ses secrets ni modifié.

Pour les tests qui ont besoin d'une adresse indépendante, la variable attendue est **`DATABASE_URL`**. Dans ce tour, elle a été fournie au processus comme surcharge sans valeur secrète enregistrée ni affichée.

### Migration et seed

- Migration : succès, code de sortie 0.
- Migration `001_initial_schema.sql` déjà appliquée; `002_append_only_audit.sql` appliquée.
- Seed : succès, code de sortie 0, données fictives pour `admin.demo`.
- Sorties brutes : [`qa/phase1-migration-output.txt`](./qa/phase1-migration-output.txt) et [`qa/phase1-seed-output.txt`](./qa/phase1-seed-output.txt).

### Audit des routes

La liste détaillée des routes et écarts par rapport à `src/services` et `src/store/actions` est conservée dans [`qa/phase1-route-audit.txt`](./qa/phase1-route-audit.txt). Les principaux écarts sont les photos/pièces d'identité, l'import Excel en deux temps, les sauvegardes/restaurations, les rapports/exports HTTP, les modifications/suppressions CRUD complètes des entités principales et plusieurs parcours opérationnels restant à valider bout en bout sur données réelles.

### Défauts corrigés

- Détection du paiement en doublon normalisée pour les montants et dates PostgreSQL.
- Comparaison de blocage après échecs de connexion typée explicitement.
- Réinitialisation du mot de passe rendue atomique avec son journal.
- Journal `audit_log` rendu en ajout seul par déclencheurs PostgreSQL UPDATE/DELETE.

Détail des corrections : [`qa/phase1-defects-fixes.txt`](./qa/phase1-defects-fixes.txt).

### Résultats backend réels

| Commande | Résultat | Sortie brute |
|---|---|---|
| `npx tsc -p backend/tsconfig.json --noEmit` | Réussi, code 0 | [`qa/phase1-backend-tsc.txt`](./qa/phase1-backend-tsc.txt) |
| `npm run backend:build` | Réussi, code 0 | [`qa/phase1-backend-build.txt`](./qa/phase1-backend-build.txt) |
| `npm run backend:test` | 3 fichiers, 13 tests réussis, code 0 | [`qa/phase1-backend-tests-final.txt`](./qa/phase1-backend-tests-final.txt) |

La suite d'intégration sur `preuvileo_essais` couvre 20 paiements parallèles avec numéros de quittance uniques et consécutifs, paiement partiel puis complément, deux mois d'avance, avertissement doublon avec confirmation, annulation motivée, erreur volontaire dans une transaction sans écriture ni numéro consommé, refus de droits selon rôle, blocage après échecs de connexion et journal append-only.

### État restant

- Aucun test n'a été lancé sur la base réelle `preuvileo`.
- Les données réelles/import Excel direction, les pièces d'identité réelles, la recette multi-postes, les sauvegardes/restaurations PostgreSQL, les exports de rapports complets et l'acceptation formelle restent **non réalisés** ou **à poursuivre hors base d'essais**.
- Aucun commit ni push n'a été effectué pendant cette phase 1; les commits des phases 2 et 3 sont listés dans la mise à jour finale ci-dessous.

### Garde-fou de démarrage des tests DB

`backend/vitest.config.ts` exécute `backend/tests/databaseGuard.ts` comme `globalSetup`, avant de charger les suites. La garde valide `DATABASE_URL` issue de l'environnement effectif ou de `backend/.env`, le protocole PostgreSQL, la base `preuvileo_essais` et le rôle `preuvileo`; le message de refus ne révèle aucune valeur de connexion. `db.integration.test.ts` répète la vérification avant construction du pool. Le lancement sans surcharge est archivé dans [`qa/phase1-target-guard-refusal.txt`](./qa/phase1-target-guard-refusal.txt) : Vitest indique « no tests », puis refuse au `globalSetup`; aucune suite ni requête PostgreSQL n'a démarré.

## Mise à jour finale — branchement progressif et phase 4

### Phase 2 — authentification

Le client API reste désactivé si `VITE_API_URL` est vide; l'authentification API (connexion, déconnexion, changement forcé du mot de passe et jeton de session) a été intégrée. Commit local : `dd3df04` (`Branchement de l'authentification API`). Les validations finales postérieures aux modules sont archivées dans `qa/final-tsc.txt`, `qa/final-frontend-tests.txt` et `qa/final-frontend-build.txt`.

### Phase 3 — modules API

Les commits locaux sont : `6921cf0` propriétaires; `49e0a29` propriétés/logements; `a40f999` locataires; `2d864ac` baux; `ed6789f` paiements/quittances; `03342f0` versements; `050bb77` impayés; `43251b1` vacants/candidats; `1838461` rapports. Les fonctions branchées et les parties qui restent simulées ou absentes côté back-end sont décrites module par module dans [`Front_API.md`](./Front_API.md). La synthèse financière API a un test unitaire dédié inclus dans la suite finale de 109 tests.

### Phase 4 — scripts de données

`scripts/clear-demo-data.mjs` supprime uniquement les marqueurs seed `PROP-DEMO`, `BIEN-DEMO` et `DEMO-01`, et s'arrête si ces entités ont des références métier; il refuse toute base autre que `preuvileo`, exige deux options explicites et vérifie qu'un Administrateur actif est préservé. Les rôles, permissions, comptes, sessions et audit ne sont pas supprimés. `scripts/backup-preuvileo.mjs` produit un dump `pg_dump` personnalisé hors du dépôt par défaut, refuse une base autre que `preuvileo` et exige `pg_dump`.

Les deux scripts ont été vérifiés avec `node --check` (code 0; sortie dans `qa/phase4-script-syntax.txt`), mais **ni le nettoyage ni le script de sauvegarde n'ont été exécutés**. Aucun accès à la base n'a eu lieu pendant cette phase 4. La migration et le seed ont été exécutés séparément sur `preuvileo` à la demande explicite antérieure; leurs sorties brutes sans code de sortie capturé sont archivées dans [`qa/phase4-preuvileo-migration-seed-output.txt`](./qa/phase4-preuvileo-migration-seed-output.txt). Aucun test PostgreSQL n'a été lancé sur cette base.
