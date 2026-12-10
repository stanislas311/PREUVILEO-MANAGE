# Recette PREUVILEO-MANAGE

## Cadre

Cette recette reprend les critères de la section 11 du cahier des charges. À exécuter avec la direction sur un poste du bureau et des données anonymisées. Les scénarios automatisés sont dans [`scripts/recette-playwright.mjs`](../scripts/recette-playwright.mjs); les tests unitaires sont dans `src/tests/`.

`OK` signifie que le comportement est couvert par le code et une vérification automatisée ou manuelle reproductible. `À corriger` signifie que le critère n'est pas encore démontré complètement; ce statut ne vaut pas acceptation de la direction.

| Critère d'acceptation | Scénario de démonstration — étapes précises | Résultat attendu | État |
|---|---|---|---|
| Rejouer un mois réel (loyers, frais, travaux) | Se connecter comme directrice → **Versements** → choisir le mois de contrôle → ouvrir le relevé de chaque propriétaire → comparer loyers, taux, travaux et net aux lignes anonymisées du classeur de contrôle. | Montant à verser identique au calcul indépendant; anomalies de l'ancien classeur signalées. | À corriger — aucun jeu réel anonymisé ni procès-verbal de rapprochement fourni. |
| Paiement partiel puis complément | **Loyers** → enregistrer un premier montant partiel → vérifier l'échéance et la quittance → enregistrer le solde sur la même échéance. | Statut partiel puis soldé; reste et montants Avance/Reste exacts. | OK — `src/tests/paymentService.test.ts`. |
| Paiement de deux mois d'avance | **Dossier locataire** → saisir un paiement couvrant deux échéances futures → ouvrir la quittance. | Deux échéances sont soldées et la quittance indique les périodes couvertes. | OK — `src/tests/leaseService.test.ts`, `src/tests/paymentService.test.ts`. |
| Paiement en doublon | **Loyers** → enregistrer deux paiements de même locataire, date et montant → valider le second. | Avertissement de doublon affiché avant confirmation; aucune écriture sans validation explicite. | OK — `src/tests/paymentService.test.ts`. |
| Quittances émises depuis deux postes | Ouvrir la même base depuis deux postes et émettre simultanément plusieurs quittances. | Numéros uniques et consécutifs, sans collision ni trou. | À corriger — la persistance est locale à chaque poste; aucun service partagé / verrou transactionnel. |
| Coupure Internet | Charger l'application, couper le réseau, puis naviguer et saisir des opérations locales. | Les fonctions continuent de fonctionner hors ligne. | À corriger — l'application n'a pas encore de recette d'installation/offline complète sur un poste vierge. |
| Changer le taux d'un mandat | **Propriétaires** → mandat d'un propriétaire → modifier le taux à une date d'effet → comparer un ancien et un nouveau relevé. | Les anciens relevés gardent le taux figé; les nouveaux utilisent le nouveau taux. | À corriger — la conservation historique doit être démontrée sur un scénario de changement de mandat. |
| Entrée puis sortie d'un locataire | **Vacants** ou **Locataires** → créer locataire et bail → enregistrer caution/avance et quittance → clôturer le bail → joindre les travaux de remise en état terminés → restituer la caution. | Caution et avance conservées; restitution égale à la caution moins travaux admissibles; reçu produit. | À corriger — le parcours complet entrée-sortie n'est pas encore couvert par Playwright; les calculs unitaires sont testés. |
| Impayé simulé | Régler une tolérance dans **Paramètres** → avancer la date de référence après l'échéance → **Impayés** → envoyer/copier la relance → ouvrir le dossier après dépassement → enregistrer les étapes et clôturer par une issue. | Retard dynamique, garde-fou de tolérance, étapes et issue historisées. | OK — `src/tests/echeanceRetard.test.ts`, `src/tests/lot4ArrearsAndExcel.test.ts`. |
| Import Excel fourni | **Administration** → importer le classeur anonymisé → examiner les anomalies → corriger les choix → confirmer → annuler le lot importé. | Rapport d'anomalies avant écriture; import journalisé puis annulation en bloc restaure l'état. | OK — `src/tests/lot4ArrearsAndExcel.test.ts`. |
| Utilisateurs, rôles et limites | Se connecter comme directrice, gestionnaire puis Agent → comparer la navigation → tenter une action hors périmètre. | La navigation est limitée selon le rôle; une action non autorisée est refusée par le store. | Partiel — `scripts/recette-playwright.mjs` vérifie les trois menus et `src/tests/disbursementService.test.ts` les contrôles versement/clôture; il reste à couvrir toutes les mutations par rôle. |
| Sauvegarde et restauration | **Paramètres** → créer une sauvegarde → la télécharger → modifier un logement → restaurer la sauvegarde avec le mot de passe de la directrice et la saisie `RESTAURER`. Répéter avec **Restaurer depuis un fichier**. | L'archive est contrôlée avant remplacement, une sauvegarde de sécurité est créée, les données restaurées sont identiques à la sauvegarde et l'opération est auditée. | Partiel — contrôle d'archive et restauration du service validés sur `preuvileo_essais`; le parcours complet dans l'interface reste à confirmer sur poste. |
| Sauvegarde automatique et rétention | **Paramètres** → régler l'heure à 20:00 et conserver 30 sauvegardes → laisser passer l'heure ou redémarrer l'application après l'heure prévue. | Une seule sauvegarde automatique est créée par jour; au-delà de 30 sauvegardes manuelles et automatiques, les plus anciennes sont supprimées; les sauvegardes de sécurité sont conservées. | Partiel — planificateur et rotation couverts par les tests; le rattrapage au démarrage reste à vérifier sur poste. |
| Restauration refusée | **Paramètres** → choisir un fichier qui n'est pas une sauvegarde de l'application → saisir le mot de passe et `RESTAURER` → confirmer. | Le fichier est refusé avec un message simple; aucune donnée n'est remplacée et le dossier temporaire est supprimé. | OK — `backend/tests/backupArchive.test.ts` couvre l'archive invalide, l'empreinte incorrecte et le fichier inattendu. |
| Alerte de sauvegarde | Se connecter comme directrice avec une dernière sauvegarde de plus de 24 heures ou sans sauvegarde. | Le tableau de bord affiche « Aucune sauvegarde depuis hier. Sauvegardez maintenant. » et le bouton crée une sauvegarde puis masque l'alerte. | Partiel — affichage et action branchés; vérification visuelle sur poste à faire. |
| Performance sur 500 logements | Charger un jeu anonymisé de 500 logements, mesurer les écrans et opérations cibles sur le poste du bureau. | Seuils de performance de la section 7.1 respectés. | À corriger — aucun jeu de charge ni mesure de performance enregistrée. |
| Relevé propriétaire imprimé / PDF | **Versements** → choisir une période → ouvrir un relevé → imprimer en PDF → comparer au modèle approuvé et vérifier la zone de signature. | PDF conforme au modèle validé, chiffres cohérents, zone de signature présente. | À corriger — la fiche de caisse A4 est produite; le relevé propriétaire nécessite validation visuelle signée. |

## Parcours automatisés demandés

Le script Playwright a exécuté les 11 parcours sur le jeu de démonstration (11 réussis, arrêt au premier échec et capture par scénario). Aucun de ces parcours ne remplace la recette signée de la direction.

1. Connexion et autorisations Directrice / Gestionnaire / Agent.
2. Entrée d'un locataire : bail, caution, avance et quittance.
3. Paiement partiel puis complément et cohérence de la quittance.
4. Paiement doublon et contrôle de l'avertissement.
5. Annulation avec motif obligatoire.
6. Relevé propriétaire et validation du versement.
7. Clôture de mois, blocage d'une écriture directe et correction auditée.
8. Retard, relance, ouverture du dossier après tolérance, passage d'étape, règlement et issue.
9. Import Excel avec anomalies puis annulation du lot.
10. Création, téléchargement et restauration contrôlée d'une sauvegarde.
11. Logement vacant, visite, accord, frais puis transformation en locataire et bail prérempli.

## Limites de validation

- L'acceptation de production reste conditionnée à la réussite de tous les tests des exigences indispensables, à la validation par la direction et au procès-verbal de recette.
- Les données et comptes de démonstration sont fictifs; ne pas les utiliser comme données de production.
- La persistance locale ne permet ni synchronisation ni unicité transactionnelle inter-postes.

## Fenêtres et tiroirs

### Cause racine et règle de placement

Les fenêtres étaient rendues dans l'arbre de la page, sous `PageTransition`. Cette transition anime le déplacement vertical (transform CSS) et le flou (filter CSS) ; un tel ancêtre peut devenir le bloc contenant d'un élément `position: fixed`. Le défilement interne de `AppLayout` rendait alors possible un décalage et un rognage des fenêtres. La coque `DesktopShell` et `AppLayout` conservent leurs conteneurs de défilement, mais ne sont plus ancêtres des fenêtres ouvertes.

La règle unique est désormais : les fenêtres passent par le `Portal` Radix vers `document.body`, puis sont centrées dans la fenêtre visible avec une marge de 16 px et `max-height: calc(100dvh - 32px)` ; leur en-tête et pied restent fixes et le corps seul défile. Les tiroirs passent par le même Portal Radix, sont ancrés à droite sur `100dvh`, avec en-tête et pied fixes. Radix gère le piège de focus et le verrouillage du défilement arrière ; à la fermeture, le focus revient au contrôle d'ouverture. La hiérarchie des couches est centralisée dans `src/lib/surfaceLayers.ts`, avec une échelle commune aux `Modal` et `Sheet` qui place automatiquement une surface ouverte au-dessus de la précédente ; les notifications restent au-dessus via `--z-notification` dans `src/styles/globals.css`.

Les formulaires et aperçus utilisent le composant commun `Modal` ; le formulaire de paiement utilise le `Sheet` commun. Les confirmations de fermeture avec modifications, restauration, clôture, réinitialisation, fermeture de l'application et annulation de lot passent aussi par un dialogue basé sur le `Modal` partagé. Les notifications ponctuelles utilisent les toasts plutôt que les alertes bloquantes du navigateur. Le panneau d'import Excel est une section intégrée à la page Administration, pas une fenêtre ni un tiroir, et est donc contrôlé séparément.

### Preuves automatisées

Lancer l'application sur `http://127.0.0.1:3000`, puis `node scripts/test-dialog-layout.mjs`. Le test ouvre Nouveau locataire, Création de bail, Enregistrer un paiement (tiroir), aperçu de quittance, relevé et panneau d'analyse Excel. Il vérifie la géométrie des fenêtres/tiroir, le centrage des fenêtres courtes, les limites du pied, la visibilité et l'interaction possible des boutons, le cycle du focus avec Tab/Shift+Tab, le verrouillage puis le rétablissement du défilement sans saut de position et le retour du focus au contrôle d'ouverture. Il vérifie également la fermeture par Échap et, pour une fenêtre et un tiroir, par clic sur l'overlay. Pour le formulaire locataire, il vérifie qu'un changement non enregistré demande confirmation et que le refus garde le formulaire ouvert.

Résultat vérifié : 48 cas principaux (6 surfaces × 4 tailles × 2 thèmes), dont 40 vérifications géométriques de fenêtres/tiroir et 8 vérifications d'ouverture/capture du panneau d'import. S'y ajoutent les 8 contrôles géométriques de confirmation de formulaire modifié et 16 fermetures par clic sur l'overlay (fenêtre et tiroir, toutes tailles et thèmes). Les dimensions demandées sont simulées comme un viewport de mise en page réduit à 80 % et un `deviceScaleFactor` de 1,25 afin de reproduire la zone CSS effective à un zoom navigateur de 125 % ; ce n'est pas un réglage natif du zoom Chrome. Les captures sont dans `captures/dialog-layout/` ; `summary.json` distingue le viewport demandé du viewport de mise en page.

Le mode inventaire (`DIALOG_INVENTORY_ONLY=1 node scripts/test-dialog-layout.mjs`) parcourt les pages et ouvre les surfaces détectées. Il vérifie aussi l'imbrication Propriétaires → Nouvelle propriété → Créer un nouveau propriétaire : la fenêtre reste au-dessus du tiroir, son centre est cliquable et son empilement est supérieur. Résultat vérifié : 140 surfaces réellement ouvertes, dont 1 fenêtre imbriquée.

Ce contrôle couvre des fenêtres représentatives du composant partagé et ne remplace pas l'ouverture individuelle de chaque formulaire métier ni une recette sur postes réels. L'import Excel ne passe pas par un Modal/Sheet.
