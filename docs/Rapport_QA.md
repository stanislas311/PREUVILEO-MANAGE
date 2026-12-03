# Rapport qualité — PREUVILEO-MANAGE

**État au 2 décembre 2026.** Ce rapport décrit les vérifications réellement exécutées. Les résultats du front de démonstration, les tests HTTP avec base simulée et les essais sur PostgreSQL sont distingués; aucun résultat non mesuré n'est présenté comme validé. Aucun commit, push ni changement GitHub n'a été effectué.

## Stratégie et périmètre

La recette combine les tests Vitest du front, les tests Vitest/Supertest de l'API, des scénarios Playwright sur le front local, l'extraction de texte des PDF générés, la validation OpenAPI Redocly et un benchmark navigateur sur un jeu synthétique de 500 logements. Les tests de l'API utilisent un pool PostgreSQL simulé. Le front conserve son stockage local et `src/api/client.ts` reste désactivé.

Les critères de réception ont été extraits de la section 11 du cahier des charges; les seuils de performance proviennent de sa section 7.1. Les extractions brutes sont conservées dans [`qa/acceptance-criteria-extraction.txt`](./qa/acceptance-criteria-extraction.txt) et [`qa/performance-threshold-extraction.txt`](./qa/performance-threshold-extraction.txt).

## Résultats des commandes

| Vérification | Résultat observé |
|---|---|
| `npm test` | 20 fichiers, 97 tests réussis. |
| `npm run build` | Réussi; TypeScript et Vite terminent sans erreur. Plus gros chunk JavaScript : `xlsx`, 424,72 kB (gzip 141,75 kB); l'entrée principale fait 144,72 kB. |
| `npm run backend:build` | Réussi. |
| `npm run backend:test` | 2 fichiers, 8 tests réussis; tests HTTP avec Pool simulé. |
| `npm run test:coverage` | 97 tests réussis; lignes 22,47 %, fonctions 49,44 %, branches 73,42 %. |
| `npm run backend:test:coverage` | 8 tests réussis; lignes 26,80 %, fonctions 54,05 %, branches 62,50 %. |
| `npm run test:print` | 5/5 documents ont le texte attendu : quittance, relevé propriétaire, courrier d'impayé, fiche de caisse et liste exportée. MiKTeX affiche un avertissement de compatibilité, mais la commande se termine avec succès. |
| `node scripts/recette-playwright.mjs` | Tous les 12 scénarios finaux réussissent : accès par rôle, entrée locataire/bail/caution/avance, paiement partiel, doublon, annulation, relevé/versement, clôture/correction auditée, impayés, import, sauvegarde/restauration, candidat et cycle logement. |
| `node scripts/capture-lots5-6.mjs` | Réussi aux échelles 1x et 2x; exports Excel numériques, fiche A4, sauvegarde/restauration locale et captures clair/sombre vérifiés. |
| `npm run api:lint` | `docs/openapi.yaml` validé par Redocly; Swagger UI est servi par le back-end sur `/api/docs`. |
| `npm run api:docs` | Documentation autonome générée dans `docs/api.html` (420 KiB). |
| `psql --version` / `pg_isready` | PostgreSQL client 17.7; le serveur local accepte les connexions sur `127.0.0.1:5432`. |
| Connexion à la base `postgres` | Échec : `FATAL: le rôle « DELL » n'existe pas`. Aucun rôle/base n'a été créé et aucune migration/seed n'a été lancée. |

### Couverture

La couverture est mesurée par `@vitest/coverage-v8` (dépendance de développement), avec des périmètres séparés : `src/**/*.ts(x)` pour le front et `backend/src/**/*.ts` pour le back-end. Les résumés JSON et les sorties texte sont dans [`qa/coverage-frontend/`](./qa/coverage-frontend/) et [`qa/coverage-backend/`](./qa/coverage-backend/). Les pourcentages faibles de lignes indiquent que les tests actuels ne couvrent pas encore une grande partie des composants et services; les branches testées sont plus nombreuses que les lignes.

## Matrice des 66 user stories

La matrice détaillée, avec identifiant, statut, preuve dans le code et référence de test, reste dans [`Tableau_couverture.md`](../Tableau_couverture.md). Comptage recalculé depuis ses lignes `US-001` à `US-066` : **48 Fait, 14 Partiel, 4 Simulé**. « Fait » dans cette matrice décrit l'état fonctionnel indiqué par le document; il ne signifie pas que chaque exigence a été validée sur PostgreSQL ou en recette direction.

## Critères d'acceptation — section 11

| Test demandé | Résultat fondé sur les preuves | État |
|---|---|---|
| Rejouer un mois réel du fichier Excel | Un scénario d'import de démonstration passe, mais aucun mois du fichier réel ni calcul de contrôle de la direction n'a été rejoué. | **Non réalisé** |
| Paiement partiel puis complément le mois suivant | Playwright vérifie le passage partiel → soldé; les deux saisies utilisent la même date de simulation, pas le mois suivant. | **Partiel** |
| Paiement de deux mois de loyer d'avance | La logique d'allocation est testée au niveau service; le parcours d'acceptation de deux échéances futures et de la quittance n'a pas été validé de bout en bout contre PostgreSQL. | **Partiel** |
| Avertissement de paiement en doublon | Playwright vérifie l'avertissement et l'absence d'écriture avant confirmation explicite. | **Réussi sur le front local** |
| Quittances simultanées depuis deux postes | Pas d'essai concurrent contre une base réelle; l'unicité SQL et le verrou du compteur ne sont donc pas validés en concurrence. | **Non réalisé** |
| Coupure d'Internet, fonctions utilisables | Le front local est autonome, mais aucune coupure réseau n'a été injectée pendant une recette. | **Non réalisé** |
| Changement du taux de frais d'un mandat | Aucun scénario mesurant le gel des anciens relevés et le nouveau calcul. | **Non réalisé** |
| Entrée et sortie d'un locataire | L'entrée, le bail, la caution, l'avance et la quittance combinée passent; la restitution de caution après travaux n'a pas été testée. | **Partiel** |
| Impayé simulé jusqu'à l'issue | Le scénario Playwright de retard, relance et dossier simulé passe sur l'état local. | **Réussi sur le front local** |
| Import du fichier Excel fourni | Le scénario de détection d'anomalies et d'annulation d'un lot de démonstration passe; le classeur fourni par l'entreprise et une reprise validée ne sont pas disponibles ici. | **Partiel** |
| Utilisateurs, rôles et limites | Les scénarios de rôles du front passent et l'API simulée vérifie l'absence de session et les droits. Les comptes de démonstration front sont multiples et l'authentification DB n'a pas été éprouvée. | **Partiel** |
| Sauvegarde et restauration après perte simulée | Les scénarios locaux vérifient le retour de l'état sans rechargement; aucune restauration d'une base PostgreSQL n'a eu lieu. | **Réussi pour le front local uniquement** |
| Performance sur 500 logements | Le rendu du détail d'une propriété avec 500 logements synthétiques est mesuré trois fois (voir ci-dessous); recherche, paiement, relevé et historique de dix ans ne sont pas mesurés. | **Partiel** |
| Relevé propriétaire imprimé/exporté en PDF | Génération PDF A4 et présence du texte vérifiées; le modèle final et la zone de signature ne sont pas approuvés par la direction. | **Partiel** |

**Décision de recette : non prononcée.** Tous les essais indispensables du cahier doivent être réussis pour accepter l'application; plusieurs restent non réalisés/partiels et aucun procès-verbal signé par la directrice n'a été produit pendant cette exécution.

## Performance sur 500 logements

Commande reproductible : `npm run qa:performance:500` avec le serveur front local lancé. Le script crée 500 logements synthétiques dans le `localStorage` d'un contexte Chrome Playwright isolé, ouvre le détail de la propriété et vérifie que les 500 lignes sont rendues. Résultats bruts : **4 017 ms**, **2 052 ms**, **2 577 ms**; les trois essais respectent le seuil d'ouverture de moins de 5 secondes. La taille sérialisée du jeu utilisé était de **115 402 octets**.

Cette mesure concerne uniquement le rendu local d'une liste synthétique. Le tableau des logements n'expose pas de filtre de recherche : la recherche sous 2 secondes n'est donc **pas réalisée**. Paiement-quittance sous 3 secondes, relevé d'une propriété sous 5 secondes, 10 ans d'historique et performance avec PostgreSQL sont également **non réalisés**.

## Sécurité et intégrité

- **Mots de passe :** le front de démonstration stocke des empreintes PBKDF2 et ses tests dédiés réussissent. Le back-end utilise `bcryptjs` et le hachage/vérification de mot de passe; le code a été compilé, mais les opérations DB n'ont pas été exercées.
- **Sessions et droits :** le back-end stocke le hash d'un jeton de session opaque, applique des droits par module et vérifie le périmètre utilisateur. Les routes/API de test vérifient les cas sans session et les refus de droits avec une base simulée.
- **Journal :** les opérations sensibles du back-end écrivent dans `audit_log`; les flux frontaux de correction et de restauration ont des scénarios qui contrôlent les traces locales. L'écriture transactionnelle réelle du journal n'est pas vérifiée tant que PostgreSQL n'est pas accessible.
- **Dépendances :** `npm audit` retourne un code de sortie non nul et **11 avis** (6 modérés, 2 élevés, 3 critiques). `npm audit --omit=dev` retourne **1 avis élevé**, relatif à la dépendance de production `xlsx`; l'audit indique qu'aucune mise à jour automatique n'est disponible. Les avis critiques/modérés restants concernent notamment la chaîne Vitest/Vite et la couverture. Aucun `npm audit fix` n'a été exécuté.
- **Conformité / données :** pas de données réelles ou de copies de pièces d'identité utilisées dans la recette; la sécurité d'un stockage serveur et les sauvegardes multi-support ne sont pas démontrées.

## Défauts historiques et ajustements de recette

Les titres du journal Git local attestent de corrections antérieures, sans permettre à eux seuls de conclure à l'absence d'autres défauts : `925b87c` (« Corrige l'impression des documents et ajoute un test PDF »), `4634676` (« Sécurise les mots de passe PBKDF2 et personnalise la matrice d'accès »), `94cf5ea` (« Calcule dynamiquement les versements et ajoute la confirmation de clôture ») et `1c610eb` (paiements atomiques et quittances).

Les essais Playwright ont révélé des sélecteurs/assertions de recette périmés (libellé de pièce d'identité, en-tête Excel après les lignes de titre, confirmation de clôture, champs requis pour créer un locataire et confirmation personnalisée de restauration). Les scripts ont été ajustés à l'interface actuelle; aucun de ces constats n'a été présenté comme défaut de logique financière de l'application.

La police **Plus Jakarta Sans** apparaît dans le build car `main.tsx`/`globals.css` l'importent et le token `--font-amount` l'applique aux chiffres tabulaires (`.tabular-nums`, `.amount`, montants de quittance et KPI). C'est une exception de typographie limitée aux montants; Inter reste la police générale, et le contrôle Playwright des pages de rapports/vacants observe « Inter Variable ». Les SVG de logo nomment aussi cette police dans leurs attributs de texte.

## Limites et risques de livraison

1. Le client PostgreSQL 17.7 et le serveur répondent, mais le rôle local implicite `DELL` est absent. Schéma, migrations, seed, transactions et tests d'intégration PostgreSQL restent **non réalisés**; les tests API avec Pool simulé ne prouvent pas le comportement SQL, notamment la numérotation atomique en parallèle.
2. Le back-end est une fondation compilée et testée en mémoire, pas une livraison prête pour la production. Plusieurs parcours de la spécification OpenAPI restent incomplets ou non éprouvés (notamment documents/photos, import, sauvegarde et certaines opérations de cautions/candidats).
3. Le front fonctionne encore avec stockage local et données de démonstration. La connexion à l'API n'est pas activée; la synchronisation multi-postes, le hors-ligne multi-utilisateur, les sauvegardes sur second support, le déploiement et la validation juridique restent à réceptionner.
4. L'avis npm élevé sur `xlsx` est présent dans une dépendance de production; le rapport d'audit complet doit être examiné avant mise en production.
5. Les simulations n'utilisent ni le fichier Excel original ni des données métier anonymisées. Aucun seuil non mesuré n'est réputé conforme.

## Annexes de sorties brutes

Les sorties complètes des commandes et scénarios sont conservées dans [`docs/qa/`](./qa/), notamment :

- Tests/build : `frontend-tests-final.txt`, `frontend-build-final.txt`, `backend-tests-final.txt`, `backend-build-final.txt`.
- Couverture : `frontend-coverage-output.txt`, `backend-coverage-output.txt`, `coverage-frontend/coverage-summary.json`, `coverage-backend/coverage-summary.json`.
- Recettes navigateur/PDF : `playwright-print-output.txt`, `playwright-recette-verified-output.txt`, `playwright-lots5-6-verified-output.txt`.
- Performance, PostgreSQL, contrat/doc API : `performance-500-output.txt`, `postgres-precheck-final.txt`, `openapi-lint-final.txt`, `redoc-build-final.txt`.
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
- Aucun commit, aucun push et aucune modification GitHub distante n'a été effectué.

### Garde-fou de démarrage des tests DB

`backend/vitest.config.ts` exécute `backend/tests/databaseGuard.ts` comme `globalSetup`, avant de charger les suites. La garde valide `DATABASE_URL` issue de l'environnement effectif ou de `backend/.env`, le protocole PostgreSQL, la base `preuvileo_essais` et le rôle `preuvileo`; le message de refus ne révèle aucune valeur de connexion. `db.integration.test.ts` répète la vérification avant construction du pool. Le lancement sans surcharge est archivé dans [`qa/phase1-target-guard-refusal.txt`](./qa/phase1-target-guard-refusal.txt) : Vitest indique « no tests », puis refuse au `globalSetup`; aucune suite ni requête PostgreSQL n'a démarré.
