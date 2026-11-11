# PREUVILEO-MANAGE

Application locale de gestion immobilière de RAMIA GROUP SARLU : propriétaires, logements, baux, loyers, quittances, versements, impayés, rapports et candidats.

## Installation et démarrage

Prérequis : Node.js 20 ou plus récent et npm.

```powershell
npm ci
npm run dev
```

Vite indique ensuite l’adresse locale à ouvrir (par défaut `http://localhost:5173`).

## Commandes

| Commande | Fonction |
|---|---|
| `npm run dev` | Démarre l'application en développement. |
| `npm test -- --run` | Exécute les tests Vitest une fois. |
| `npm run test:watch` | Exécute Vitest en mode surveillance. |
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
| `src/pages/` | Écrans par fonction, chargés à la demande depuis `src/App.tsx`. |
| `src/components/` | Composants communs, formulaires, modales et aperçus imprimables. |
| `src/services/` | Règles métier et transitions de données, prévues comme frontière d'accès aux données. |
| `src/store/` | État applicatif et persistance locale dans le navigateur. |
| `src/types/` | Modèles métier TypeScript. |
| `src/data/` | Données fictives de démonstration. |
| `src/tests/` | Tests Vitest des services, calculs et cohérences. |
| `scripts/` | Génération d'exemple, captures et scénarios Playwright. |
| `docs/` | Recette, documentation de conception et modèles publiables. |
| `captures/` | Preuves visuelles et PDF générés. |
| `Cadrage/` | Cahier des charges et pièces de travail; les pièces sensibles sont exclues par `.gitignore`. |

## Limites connues

- Cette version est locale : l'état est conservé dans `localStorage`, sans serveur Express, PostgreSQL, comptes distants ni synchronisation multi-postes.
- Les fichiers justificatifs de travaux et de procédure sont des références locales saisies, pas des fichiers téléversés vers un stockage central.
- Les relances sont proposées/copier-coller; aucun SMS, WhatsApp ou courriel n'est envoyé automatiquement.
- La récupération de mot de passe est une simulation locale. Les comptes de démonstration et leurs mots de passe ne constituent pas une configuration de production.
- La restauration reconnaît le format courant `PREUVILEO_BACKUP_V1`; la migration de sauvegardes historiques n'est pas garantie.
- Les exports Excel sont générés localement. Les PDF sont produits par l'impression du navigateur.
- La recette des critères de performance sur 500 logements et des essais concurrents sur plusieurs postes doit être réalisée avec la direction.
- Le déroulé de présentation en 10 minutes est décrit dans [`docs/Demo.md`](./docs/Demo.md).

## Préparer un back-end Express et PostgreSQL

Les écrans doivent continuer à appeler les opérations typées de `src/services/` plutôt que d'accéder directement à la base. Pour brancher un serveur :

1. Définir les contrats d'API et les schémas de validation en reprenant les types de `src/types/`.
2. Créer un client HTTP typé et remplacer progressivement les implémentations locales des services par des appels `fetch` vers l'API Express; remonter les erreurs sans valeurs de repli silencieuses.
3. Implémenter les mêmes règles atomiques côté serveur, notamment l'allocation FIFO des paiements, l'unicité des numéros de quittance, les droits et l'audit.
4. Ajouter migrations PostgreSQL, clés étrangères, contraintes d'unicité et transactions pour paiements, annulations, versements et restauration.
5. Ajouter authentification serveur et autorisation sur chaque route. Ne pas envoyer les mots de passe de démonstration ni considérer les contrôles d'interface comme une frontière de sécurité.
6. Garder le mode local comme adaptateur de développement/test jusqu'à la validation des réponses API et des migrations.

La couche `src/services/` est la frontière à conserver; le store orchestre actuellement ces services et persiste l'état local. L'évolution vers l'API doit donc remplacer l'adaptateur de persistance du store/service, pas déplacer les règles métier dans les composants React.
