# PREUVILEO-MANAGE

Application locale de gestion immobilière de RAMIA GROUP SARLU : propriétaires, logements, baux, loyers, quittances, versements, impayés, rapports et candidats.

## Installation et démarrage

Prérequis : Node.js 20 ou plus récent et npm.

```powershell
npm ci
npm run dev
```

Vite indique ensuite l’adresse locale à ouvrir (port configuré : `http://localhost:3000`).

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

## Comptes de démonstration

Les identifiants sont fournis uniquement pour le jeu local de démonstration. Changez-les avant tout usage réel.

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Directrice / Administrateur | `direction.demo` | `direction2026` |
| Gestionnaire | `gestionnaire.demo` | `gestion2026` |
| Agent | `agent.bonoua` | `bonoua2026` |

Le compte Agent est limité à la fonction Vacants (logements, demandes de visite et candidats). Les fonctions et données accessibles sont contrôlées par les droits et le périmètre de biens.

## Structure du dépôt

| Dossier | Contenu |
|---|---|
| `src/pages/` | Écrans par fonction, chargés à la demande depuis `src/App.tsx`. Les gros écrans délèguent leurs sous-vues et modèles à des fichiers voisins (ex. `reports/reportDatasets.ts`, `settings/forms/`). |
| `src/components/` | Composants communs, formulaires, modales et aperçus imprimables. Les tiroirs complexes sont découpés (ex. `propertyDrawer/`, `unitAttribution/`). |
| `src/services/` | Règles métier et transitions de données, prévues comme frontière d'accès aux données. `unitLifecycleModel.ts` contient les types et helpers du cycle de vie des logements. |
| `src/store/` | État applicatif et persistance locale dans le navigateur. `useAppStore.ts` est un façade mince ; les actions sont réparties dans `src/store/actions/`. |
| `src/types/` | Modèles métier TypeScript. |
| `src/data/` | Données fictives de démonstration. |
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

- Sans `VITE_API_URL`, le front reste en mode local : l'état est conservé dans `localStorage` et IndexedDB, sans synchronisation multi-postes. En mode API, l’authentification et certains modules sont branchés; consulter [`docs/Front_API.md`](./docs/Front_API.md) pour les limites module par module.
- Le serveur Express/PostgreSQL fournit les routes et migrations décrites par le contrat API; les migrations et scénarios nécessitant PostgreSQL doivent être exécutés avec un rôle de base configuré.
- Les fichiers justificatifs de travaux et de procédure sont des références locales saisies, pas des fichiers téléversés vers un stockage central.
- Les relances sont proposées/copier-coller; aucun SMS, WhatsApp ou courriel n'est envoyé automatiquement.
- La récupération de mot de passe est une simulation locale. Les comptes de démonstration et leurs mots de passe ne constituent pas une configuration de production.
- La restauration reconnaît le format courant `PREUVILEO_BACKUP_V1`; la migration de sauvegardes historiques n'est pas garantie.
- Les exports Excel sont générés localement. Les PDF sont produits par l'impression du navigateur.
- La recette des critères de performance sur 500 logements et des essais concurrents sur plusieurs postes doit être réalisée avec la direction.
- Le déroulé de présentation en 10 minutes est décrit dans [`docs/Demo.md`](./docs/Demo.md).

## Back-end et documentation API

Le contrat OpenAPI est dans [`docs/openapi.yaml`](./docs/openapi.yaml); Swagger UI est servi localement sur `/api/docs` et le rendu Redoc est généré dans [`docs/api.html`](./docs/api.html). Le front utilise le stockage local par défaut; l’authentification et les modules actuellement branchés passent à l’API lorsque `VITE_API_URL` est renseignée.

Pour démarrer le serveur, créer `backend/.env` depuis `backend/.env.example` et configurer `DATABASE_URL` avec un rôle PostgreSQL déjà provisionné. Pour le front, créer `.env` depuis `.env.example`. Puis :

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

Les scripts PostgreSQL ne créent pas le rôle ni la base de données. Le compte de démonstration serveur est distinct des comptes de démonstration du front local. `npm run db:clear-demo -- --execute --confirm=EFFACER_DEMO_PREUVILEO` ne supprime que les marqueurs seed `PROP-DEMO`, `BIEN-DEMO` et `DEMO-01`; le script refuse toute autre base et s’arrête si les données sont référencées. Il conserve tous les rôles, comptes, permissions, sessions et journaux, et exige qu’un compte Administrateur actif existe. Ne l’exécutez qu’après une confirmation explicite et une sauvegarde vérifiée. `npm run db:backup` exige `pg_dump`, cible uniquement `preuvileo` et refuse un dossier de sauvegarde situé dans le dépôt; `PREUVILEO_BACKUP_DIR` peut choisir un autre dossier hors dépôt.
