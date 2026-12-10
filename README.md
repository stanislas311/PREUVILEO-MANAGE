# PREUVILEO-MANAGE

Application de gestion immobilière de RAMIA GROUP SARLU (frontend React + API Express/PostgreSQL) : propriétaires, logements, baux, loyers, quittances, versements, impayés, rapports et candidats.

## Installation et démarrage

Prérequis : Node.js 20 ou plus récent, npm et PostgreSQL (rôle et base déjà provisionnés).

L’application fonctionne uniquement avec l’API : sans `VITE_API_URL`, elle affiche « API non configurée » et ne propose aucun état métier local.

1. Configurer `backend/.env` depuis `backend/.env.example` (`DATABASE_URL`, `CORS_ORIGIN`, `PORT`, `PREUVILEO_SEED_PASSWORD`).
2. Configurer `.env.local` (ou `.env`) depuis `.env.example` (`VITE_API_URL=http://localhost:4000/api`).
3. Installer, migrer et créer le compte serveur :

```powershell
npm ci
npm run backend:migrate
npm run backend:seed
```

4. Démarrer l’API puis le front, dans deux terminaux :

```powershell
npm run backend:dev
npm run dev
```

Vite indique l’adresse locale à ouvrir (port configuré : `http://localhost:3000`) et l’API écoute sur `http://localhost:4000`.

## Commandes

| Commande | Fonction |
|---|---|
| `npm run dev` | Démarre l'application en développement. |
| `npm test` | Exécute les tests Vitest une fois. |
| `npm run test:watch` | Exécute Vitest en mode surveillance. |
| `npm run test:print` | Vérifie les documents imprimables (quittances, relevés). |
| `npx tsc --noEmit` | Vérifie les types sans produire de build. |
| `npm run build` | Lance TypeScript puis produit le build Vite dans `dist/`. |
| `npm run preview` | Sert localement le build déjà produit. |
| `node scripts/capture-lots5-6.mjs` | Lance la recette/capture Playwright des lots 5 et 6 (Chrome requis). |
| `node scripts/recette-playwright.mjs` | Lance les scénarios Playwright de recette (Chrome requis). |
| `node scripts/audit-ui-pages.mjs` | Capture 16 écrans en thème clair et sombre à 1440×900 (Chrome requis). |

## Dépendances ajoutées pour la rédaction de documents (Bloc 6)

Toutes les versions ci-dessous étaient publiées depuis plus de 14 jours au moment de l’ajout et sont sous licence MIT. Aucun service externe n’est appelé à l’exécution.

| Paquet | Version | Licence | Usage |
|---|---|---|---|
| `@tiptap/core` | 3.35.0 | MIT | Éditeur de texte riche. |
| `@tiptap/extension-image` | 3.35.0 | MIT | Insertion d’images dans les modèles. |
| `@tiptap/extension-table` | 3.35.0 | MIT | Tableaux des modèles. |
| `@tiptap/pm` | 3.35.0 | MIT | Socle ProseMirror de l’éditeur. |
| `@tiptap/react` | 3.35.0 | MIT | Intégration React de l’éditeur. |
| `@tiptap/starter-kit` | 3.35.0 | MIT | Commandes de base (titres, gras, listes). |
| `docx` | 9.16.0 | MIT | Génération des fichiers Word. |
| `htmlparser2` | 12.0.0 | MIT | Analyse du texte enrichi pour le rendu PDF. |
| `pdfkit` | 0.21.0 | MIT | Génération des PDF A4 hors ligne. |
| `sanitize-html` | 2.18.2 | MIT | Nettoyage du texte enrichi avant enregistrement. |
| `@types/pdfkit` | 0.17.7 | MIT | Types TypeScript de `pdfkit` (développement). |
| `@types/sanitize-html` | 2.16.2 | MIT | Types TypeScript de `sanitize-html` (développement). |
| `pdf-parse` | 1.1.4 | MIT | Vérification du texte des PDF dans les tests (développement). |

Des versions transitives sont fixées dans `overrides` de `package.json` (`fflate`, `fast-equals`, `use-sync-external-store`, `linebreak`, `@noble/hashes`, `@noble/ciphers`, `fontkit`, `png-js`, `nanoid`, `prosemirror-*` et `@types/node` de `docx`), toutes sous licence MIT. La police Source Sans 3 utilisée par les PDF est embarquée dans `backend/assets/fonts/` sous licence OFL.

## Comptes et connexion (API)

L’authentification est vérifiée par l’API dans la table `users` : le compte doit exister en base avant la connexion.

`npm run backend:seed` crée un unique compte Administrateur :

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Administrateur | `admin.demo` | valeur de `PREUVILEO_SEED_PASSWORD` dans `backend/.env` |

Le mot de passe doit contenir au moins 10 caractères. Relancer `npm run backend:seed` réinitialise le mot de passe de `admin.demo` à la valeur courante de `PREUVILEO_SEED_PASSWORD`. Les anciens comptes locaux (`direction.demo`, `gestionnaire.demo`, `agent.bonoua`) ne sont plus créés et ne permettent pas de se connecter en mode API.

Les fonctions et données accessibles sont contrôlées par les droits du rôle et le périmètre de biens.

## Structure du dépôt

| Dossier | Contenu |
|---|---|
| `src/pages/` | Écrans par fonction, chargés à la demande depuis `src/App.tsx`. Les gros écrans délèguent leurs sous-vues et modèles à des fichiers voisins (ex. `reports/reportDatasets.ts`, `settings/forms/`). |
| `src/components/` | Composants communs, formulaires, modales et aperçus imprimables. Les tiroirs complexes sont découpés (ex. `propertyDrawer/`, `unitAttribution/`). |
| `src/services/` | Règles métier et transitions de données, prévues comme frontière d'accès aux données. `unitLifecycleModel.ts` contient les types et helpers du cycle de vie des logements. |
| `src/store/` | État applicatif chargé depuis l’API (seules les préférences de thème et le jeton de session restent dans le navigateur). `useAppStore.ts` est une façade mince ; les actions sont réparties dans `src/store/actions/`. |
| `src/types/` | Modèles métier TypeScript. |
| `src/data/` | Médias et données fictives résiduelles ; non utilisées comme état métier en mode API. |
| `src/tests/` | Tests Vitest des services, calculs et cohérences. |
| `scripts/` | Génération d'exemple, captures et scénarios Playwright. |
| `docs/` | Recette, documentation de conception, contrats de services et modèles publiables. |
| `captures/` | Preuves visuelles et PDF générés. |
| `Cadrage/` | Cahier des charges et pièces de travail; les pièces sensibles sont exclues par `.gitignore`. |

## Design System de développement

La page `src/pages/design-system/DesignSystemPage.tsx` reste disponible en développement via `?screen=design-system` ou `#design-system`. Elle est exclue du build de production : le chunk n'est pas généré et la route retombe sur le tableau de bord.

## Typographie

- L'interface utilise **Inter Variable** (`--font-sans`) pour les textes, libellés et tableaux.
- **Plus Jakarta Sans Variable** est conservée uniquement pour les montants et valeurs numériques (`.font-amount`, `.amount`, `[data-amount]`, `.rent-kpi-amount`) afin de garantir des chiffres tabulaires homogènes sur les FCFA, ainsi que pour les logos SVG qui la référencent explicitement.
- En impression A4, les deux variables basculent sur une police système (`Arial`) pour éviter toute dépendance de rendu.

## Build et découpage

Le build Vite découpe les dépendances lourdes (`react-vendor`, `motion`, `charts`, `icons`, `xlsx`, `vendor`) via `build.rollupOptions.output.manualChunks` dans `vite.config.ts`. Le chunk applicatif principal reste sous le seuil d'alerte de 500 kB ; les pages sont chargées à la demande.

## Développement assisté par IA

Une partie du code, des tests et de la documentation a été produite avec l'assistance d'outils d'IA, puis relue, corrigée et validée par des vérifications humaines et automatiques (`npx tsc --noEmit`, `npm test`, `npm run build`, recette Playwright). Les choix métier, les règles de gestion et les validations finales restent sous la responsabilité de l'équipe projet.

## Limites connues

- Le front fonctionne uniquement en mode API : sans `VITE_API_URL`, il affiche « API non configurée » et aucun état métier local n’est utilisé. L’authentification et une partie des modules sont branchés ; consulter [`docs/Front_API.md`](./docs/Front_API.md) pour les limites module par module.
- Le serveur Express/PostgreSQL fournit les routes et migrations décrites par le contrat API; les migrations et scénarios nécessitant PostgreSQL doivent être exécutés avec un rôle de base configuré.
- Les photos, pièces d’identité, états des lieux, justificatifs de travaux et documents versionnés sont téléversés et stockés sur le disque du serveur (pas encore sur un stockage objet externe). Les anciennes références textuelles restent affichées à côté des fichiers joints.
- Les relances sont proposées/copier-coller; aucun SMS, WhatsApp ou courriel n'est envoyé automatiquement.
- La réinitialisation/déverrouillage de mot de passe n’est pas exposée dans l’interface en mode API. Le compte de démonstration et son mot de passe ne constituent pas une configuration de production.
- La restauration reconnaît le format courant `PREUVILEO_BACKUP_V1`; la migration de sauvegardes historiques n'est pas garantie.
- Les exports Excel sont générés localement. Les quittances et états imprimables passent par l’impression du navigateur ; les documents rédigés du Bloc 6 sont exportés en Word et en PDF A4 par le serveur, sans accès réseau.
- Le Bloc 6 étend le périmètre au-delà du cahier des charges initial : rédaction et versionnement des baux, avenants et mandats de gestion, génération de documents libres, export Word/PDF hors ligne et rebranchement du courrier d’impayé. Ces documents restent des modèles de travail à faire valider par la directrice avant signature ; aucune signature électronique n’est produite. Le détail est consigné dans [`Ecarts_maquette.md`](./Ecarts_maquette.md).
- La recette des critères de performance sur 500 logements et des essais concurrents sur plusieurs postes doit être réalisée avec la direction.
- Le déroulé de présentation en 10 minutes est décrit dans [`docs/Demo.md`](./docs/Demo.md).

## Back-end et documentation API

Le contrat OpenAPI est dans [`docs/openapi.yaml`](./docs/openapi.yaml); Swagger UI est servi localement sur `/api/docs` et le rendu Redoc est généré dans [`docs/api.html`](./docs/api.html). Le front consomme l’API configurée par `VITE_API_URL`; l’authentification et les modules branchés passent par les routes du serveur.

Pour démarrer le serveur, créer `backend/.env` depuis `backend/.env.example` et configurer `DATABASE_URL` avec un rôle PostgreSQL déjà provisionné, ainsi que `PREUVILEO_SEED_PASSWORD`. Pour le front, créer `.env` depuis `.env.example` avec `VITE_API_URL`. Puis :

| Commande | Fonction |
|---|---|
| `npm run backend:build` | Vérifie et compile le serveur TypeScript. |
| `npm run backend:migrate` | Applique les migrations SQL non encore enregistrées. |
| `npm run backend:seed` | Crée des données fictives; exige `PREUVILEO_SEED_PASSWORD`. |
| `npm run backend:dev` | Démarre l'API locale. |
| `npm run backend:test` | Exécute les tests Vitest du serveur. |
| `npm run test:coverage` | Exécute les tests front avec couverture V8 dans `docs/qa/coverage-frontend/`. |
| `npm run backend:test:coverage` | Exécute les tests serveur avec couverture V8 dans `docs/qa/coverage-backend/`. |
| `npm run db:clear-demo` | Affiche l’avertissement et n’effectue aucune connexion sans les options de confirmation explicites. |
| `npm run db:backup` | Produit avec `pg_dump` une sauvegarde personnalisée de `preuvileo`, hors du dépôt par défaut. |
| `npm run qa:performance:500` | Mesure le rendu local d'une propriété de 500 logements synthétiques; nécessite le front lancé et Chrome. |
| `npm run api:lint` | Valide `docs/openapi.yaml` avec Redocly. |
| `npm run api:docs` | Génère la documentation Redoc autonome dans `docs/api.html`. |

Le rapport qualité et les sorties brutes des recettes sont conservés dans [`docs/Rapport_QA.md`](./docs/Rapport_QA.md) et [`docs/qa/`](./docs/qa/). Le benchmark de 500 logements utilise des données synthétiques dans un navigateur isolé; il ne mesure ni la recherche fonctionnelle ni les parcours de paiement et de relevé.

Les scripts PostgreSQL ne créent pas le rôle ni la base de données. Le compte de démonstration serveur est `admin.demo`, créé par `backend:seed` avec `PREUVILEO_SEED_PASSWORD`; il n’existe plus de comptes de démonstration côté front local. `npm run db:clear-demo -- --execute --confirm=EFFACER_DEMO_PREUVILEO` ne supprime que les marqueurs seed `PROP-DEMO`, `BIEN-DEMO` et `DEMO-01`; le script refuse toute autre base et s’arrête si les données sont référencées. Il conserve tous les rôles, comptes, permissions, sessions et journaux, et exige qu’un compte Administrateur actif existe. Ne l’exécutez qu’après une confirmation explicite et une sauvegarde vérifiée. `npm run db:backup` exige `pg_dump`, cible uniquement `preuvileo` et refuse un dossier de sauvegarde situé dans le dépôt; `PREUVILEO_BACKUP_DIR` peut choisir un autre dossier hors dépôt.
