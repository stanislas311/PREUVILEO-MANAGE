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
| Sauvegarde et restauration | **Rapports** → télécharger une sauvegarde → modifier un logement → restaurer le fichier et confirmer le dialogue solennel → ouvrir **Vacants** sans recharger. | État restauré identique à la sauvegarde (hors entrée d'audit), écran actualisé et navigation inchangée. | OK — `scripts/recette-playwright.mjs` compare l'état complet et confirme l'absence de navigation; `scripts/capture-lots5-6.mjs` vérifie la mise à jour des écrans. |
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
10. Sauvegarde, modification puis restauration sans rechargement.
11. Logement vacant, visite, accord, frais puis transformation en locataire et bail prérempli.

## Limites de validation

- L'acceptation de production reste conditionnée à la réussite de tous les tests des exigences indispensables, à la validation par la direction et au procès-verbal de recette.
- Les données et comptes de démonstration sont fictifs; ne pas les utiliser comme données de production.
- La persistance locale ne permet ni synchronisation ni unicité transactionnelle inter-postes.
