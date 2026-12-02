# Démonstration PREUVILEO-MANAGE — 10 minutes

## Préparation

- Démarrer l'application locale avec `npm run dev`, puis se connecter au compte indiqué dans chaque étape.
- Les trois comptes ci-dessous sont réservés au jeu fictif de démonstration; leurs mots de passe ne doivent pas être réutilisés en production.
- Garder la date de simulation au **28/10/2026** et utiliser uniquement des données de démonstration.
- Montrer le thème clair par défaut. Ne pas saisir de données réelles pendant la présentation.

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Directrice / Administrateur | `direction.demo` | `direction2026` |
| Gestionnaire | `gestionnaire.demo` | `gestion2026` |
| Agent | `agent.bonoua` | `bonoua2026` |

## Déroulé minuté

| Temps | Lot | Étapes dans l'application | À montrer |
|---|---|---|---|
| 0:00–0:45 | Accès | Ouvrir PREUVILEO et se connecter avec `direction.demo`. | Écran d'accueil, date simulée, rôle Administrateur et navigation principale. |
| 0:45–1:45 | Lot 1 — Référentiels | **Propriétaires** → ouvrir une propriété → **Locataires** → ouvrir un dossier locataire. | Lien propriétaire / propriété / logement, bail, identité fictive et situation locative. |
| 1:45–3:00 | Lot 2 — Loyers et quittances | **Loyers** → consulter l'échéance → **Enregistrer un paiement** → afficher la quittance. | Aperçu de répartition, reçu numéroté, montant en lettres, Avance/Reste et impression. Rappeler que l'annulation requiert un motif et conserve le numéro. |
| 3:00–4:00 | Lot 3 — Versements et travaux | **Versements** → ouvrir un relevé → montrer l'échéance avant le 15; **Travaux** → montrer l'imputation et le justificatif de démonstration. | Totaux cohérents, autorisation de la directrice et distinction travaux courants / remise en état. Les références de pièces sont locales, pas téléversées. |
| 4:00–5:00 | Lot 4 — Impayés et reprise | **Impayés** → voir le retard et une relance; **Administration** → **Import Excel** → parcourir l'analyse et les anomalies sans confirmer un import durant la démo. | Tolérance avant ouverture d'un dossier, étapes et limites des messages/documents simulés. L'import d'essai utilise un classeur fictif. |
| 5:00–6:15 | Lot 5 — Rapports | **Rapports** → changer la date du rapport → comparer total journalier et lignes → montrer la ventilation espèces / Mobile Money → lancer **Excel** et **Imprimer fiche A4**. | État de caisse, cumul mensuel et export local avec montants numériques. PDF/fiche via l'impression du navigateur. |
| 6:15–7:00 | Lot 5 — Sauvegardes | Sur **Rapports**, télécharger une sauvegarde; la restauration en direct est facultative et exige la confirmation solennelle. Montrer le journal filtrable. | Sauvegarde locale, événement d'audit et actualisation sans rechargement. Ne pas exporter ni projeter de sauvegarde contenant des données réelles. |
| 7:00–8:15 | Lot 6 — Vacants et candidats | Se déconnecter, ouvrir une session `agent.bonoua` → **Vacants** → planifier une visite → montrer son suivi. | Le menu Agent est limité à Vacants; logements, statut, canal, date, accord et frais après accord. |
| 8:15–9:15 | Lot 6 — Conversion | Dans le suivi d'une visite fictive acceptée et réglée, choisir **Attribuer ce logement à ce candidat**; parcourir les trois étapes du tiroir sans confirmer. | Coordonnées reprises une seule fois, logement prérempli et passage candidat → locataire → bail → quittances. |
| 9:15–10:00 | Conclusion et limites | Se reconnecter en Directrice; ouvrir **Paramètres** puis **Rapports**. | Identité agence modifiable, permissions, fonctionnement local; préciser l'absence de serveur partagé et de synchronisation multi-postes. |

## Points à annoncer clairement

- Toutes les données et personnes visibles sont fictives.
- Les comptes sont des comptes de démonstration locaux, non des identités de production.
- Les exports et sauvegardes peuvent contenir des données sensibles une fois l'application alimentée : stocker ces fichiers de façon protégée.
- Les messages de relance, pièces justificatives, import/export et persistance sont locaux ou simulés; la synchronisation, les envois externes et l'authentification serveur ne sont pas inclus.
- Une démonstration ne vaut pas recette métier : les cas réels anonymisés et les choix encore indiqués dans [`Recette.md`](./Recette.md) doivent être validés par la direction.
