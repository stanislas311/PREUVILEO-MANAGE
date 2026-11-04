# Backlog produit : PREUVILEO-MANAGE

Application de bureau de gestion de biens immobiliers pour RAMIA GROUP SARLU. Projet de l'Atelier du Génie Logiciel, Licence 3, IIT, année 2026-2027.

## Comment lire ce backlog

- **User story** : une fonction écrite du point de vue de l'utilisateur, au format « En tant que directrice, je veux [quoi], afin de [pourquoi] ». La directrice est l'unique utilisateur à la livraison (voir les sections 4.2 et 6.8 du cahier des charges).
- **Priorité** : reprise du cahier des charges, **Indispensable** ou **Important**. Les stories techniques de l'épopée E11 ont une priorité proposée, car la section 7.1 du cahier ne leur en donne pas.
- **Critères d'acceptation** : ce qui doit être vrai pour que la story soit terminée. Ils sont tirés des exigences et des scénarios de référence (section 6.11) du cahier des charges.
- **Lot** : l'ordre de réalisation du développement back-end, celui de la section 10 du cahier des charges.
- **Réf.** : la section du cahier des charges dont la story est tirée.

## Épopées et lots

| Épopée | Lot | Stories | Indispensables | Importantes |
| --- | --- | --- | --- | --- |
| E1 Référentiels | Lot 1 | 9 | 7 | 2 |
| E2 Utilisateurs et sécurité | Lot 1 | 8 | 5 | 3 |
| E3 Loyers, paiements et quittances | Lot 2 | 12 | 9 | 3 |
| E4 Cautions et avances | Lot 2 | 4 | 2 | 2 |
| E5 Frais d'agence, versements et relevés | Lot 3 | 8 | 5 | 3 |
| E6 Travaux | Lot 3 | 3 | 2 | 1 |
| E7 Impayés | Lot 4 | 9 | 5 | 4 |
| E8 Reprise des données | Lot 4 | 1 | 1 | 0 |
| E9 Tableau de bord, exports et sauvegardes | Lot 5 | 4 | 1 | 3 |
| E10 Logements vacants et candidats | Lot 6 | 5 | 0 | 5 |
| E11 Qualité transversale (stories techniques) | Transversal | 3 | 2 | 1 |
| **Total** | | **66** | **39** | **27** |

Ordre des lots : **Lot 1** Référentiels et comptes utilisateurs ; **Lot 2** Loyers, paiements, quittances et cautions ; **Lot 3** Frais, travaux, versements et relevés ; **Lot 4** Impayés et reprise du fichier Excel ; **Lot 5** Tableau de bord, exports et sauvegardes ; **Lot 6** Logements vacants et candidats.

## Définition de « terminé »

Une story est terminée quand :
1. tous ses critères d'acceptation sont vérifiés ;
2. ses calculs sont couverts par des tests automatiques ;
3. l'interface est en français, avec des montants en FCFA sans décimales et des dates au format JJ/MM/AAAA ;
4. le code est versionné sur le dépôt GitHub du projet.

## E1 Référentiels

Lot : 1, Référentiels et comptes utilisateurs. Section du cahier des charges : 6.1.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-001 | En tant que directrice, je veux créer, modifier et archiver un propriétaire, afin de tenir à jour la liste des propriétaires dont je gère les biens. | Indispensable | Nom, téléphone, pièce d'identité et coordonnées de paiement (Mobile Money ou banque) sont enregistrables. Un propriétaire archivé disparaît des listes de travail mais son historique reste consultable. | 6.1 |
| US-002 | En tant que directrice, je veux enregistrer le mandat d'un propriétaire (dates, taux de frais d'agence, copie du contrat), afin d'appliquer le bon taux de frais à chaque période. | Indispensable | Un mandat porte des dates, un taux et la copie du contrat. Un nouveau taux s'ajoute à l'historique sans effacer l'ancien. | 6.1 |
| US-003 | En tant que directrice, je veux créer une propriété rattachée à un propriétaire, y compris celles de RAMIA GROUP, afin de regrouper les logements par immeuble, cour ou maison. | Indispensable | Adresse précise, localité et état général sont saisissables. Une propriété appartient à un seul propriétaire, et RAMIA GROUP peut être choisi comme propriétaire. | 6.1 |
| US-004 | En tant que directrice, je veux créer, sans limite de nombre, les logements d'une propriété, afin de gérer chaque unité louable séparément. | Indispensable | Chaque logement a un type, un loyer de base, ses compteurs d'eau et d'électricité et un état. Aucune limite de nombre n'est imposée. | 6.1 |
| US-005 | En tant que directrice, je veux créer et modifier un locataire, afin de disposer de ses coordonnées pour les baux et les relances. | Indispensable | Nom, téléphone, pièce d'identité, profession ou employeur sont enregistrables et modifiables. | 6.1 |
| US-006 | En tant que directrice, je veux créer un bail, le renouveler et le clôturer à la sortie du locataire, afin de relier chaque locataire à son logement. | Indispensable | Un bail relie un locataire et un logement avec date d'entrée, durée, loyer, caution et avance. Le renouvellement conserve l'historique. La clôture enregistre la date de sortie. | 6.1 |
| US-007 | En tant que directrice, je veux enregistrer l'état des lieux d'entrée et de sortie et le rattacher au bail, afin de justifier les retenues sur la caution. | Important | L'état des lieux porte une date, des observations et des photos, et s'affiche depuis le bail. | 6.1 |
| US-008 | En tant que directrice, je veux modifier le loyer d'un bail sans toucher aux échéances déjà générées, afin de ne pas fausser l'historique. | Important | Après un changement de loyer, les échéances passées gardent leur ancien montant ; seules les suivantes utilisent le nouveau. | 6.1 |
| US-009 | En tant que directrice, je veux rechercher et filtrer par nom, téléphone, propriété, localité ou statut, afin de retrouver rapidement une fiche. | Indispensable | Chacun de ces cinq critères permet de retrouver une fiche. La situation d'un locataire s'affiche en moins de 30 secondes. | 6.1 |

## E2 Utilisateurs et sécurité

Lot : 1, Référentiels et comptes utilisateurs. Section du cahier des charges : 6.8.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-010 | En tant que directrice, je veux disposer, à l'installation, d'un compte unique avec l'accès complet, afin de créer ensuite moi-même les comptes des personnes de mon choix. | Indispensable | Au départ, seul le compte de la directrice existe. Personne d'autre ne peut se connecter avant la création de son compte. | 6.8 |
| US-011 | En tant que directrice, je veux m'authentifier avec un identifiant et un mot de passe, afin que personne d'autre n'accède aux données. | Indispensable | L'accès est refusé sans identifiants valides. Après plusieurs échecs, le compte est bloqué temporairement (nombre d'échecs et durée fixés en conception). Les mots de passe sont stockés hachés et salés. | 6.8 |
| US-012 | En tant que directrice, je veux créer, modifier, désactiver et supprimer un utilisateur, afin de donner ou retirer l'accès à mes collaborateurs. | Indispensable | Un utilisateur a un nom, un identifiant, un mot de passe initial et un rôle. Un utilisateur désactivé ne peut plus se connecter ; l'historique de ses actions est conservé. | 6.8 |
| US-013 | En tant que directrice, je veux créer et modifier des rôles, afin de choisir ce que chaque utilisateur peut faire. | Indispensable | Pour chaque fonction de l'application, le droit est : aucun accès, lecture seule, ou lecture et modification. | 6.8 |
| US-014 | En tant que directrice, je veux restreindre un utilisateur à certaines propriétés et ajuster ses droits sans changer son rôle, afin d'adapter les accès à chaque personne. | Important | Un utilisateur restreint ne voit que les propriétés autorisées. Un droit individuel modifié ne change pas le rôle. | 6.8 |
| US-015 | En tant que directrice, je veux garder mon compte protégé et pouvoir récupérer mon mot de passe, afin de ne jamais perdre la main sur l'application. | Indispensable | Aucun autre utilisateur ne peut supprimer mon compte ni réduire ses droits. Une procédure de récupération du mot de passe existe (à définir en conception). | 6.8 |
| US-016 | En tant que directrice, je veux consulter un journal des opérations sensibles, afin de savoir qui a fait quoi et quand. | Important | Sont tracés : paiements, annulations, validations, changements de taux, restitutions, gestion des utilisateurs et des rôles. | 6.8 |
| US-017 | En tant que directrice, je veux régler les paramètres de l'application, afin d'adapter les règles à ma pratique. | Important | Sont paramétrables : taux par défaut, date limite de paiement, durée de tolérance, modèles de documents. | 6.8 |

## E3 Loyers, paiements et quittances

Lot : 2, Loyers, paiements, quittances et cautions. Section du cahier des charges : 6.2.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-018 | En tant que directrice, je veux que l'application génère chaque mois une échéance par bail actif, afin de savoir ce qui est dû sans le calculer à la main. | Indispensable | Chaque bail actif reçoit une échéance par mois, avec le montant du loyer en vigueur et la date limite. | 6.2 |
| US-019 | En tant que directrice, je veux enregistrer un paiement, afin de garder la trace de chaque encaissement. | Indispensable | Un paiement porte une date, un montant, un moyen (espèces ou Mobile Money), une référence éventuelle, le locataire et le bail. | 6.2 |
| US-020 | En tant que directrice, je veux enregistrer un paiement partiel, multiple ou en avance, afin de savoir exactement ce qu'il reste à payer. | Indispensable | Un paiement partiel passe l'échéance à « partielle » avec le reste dû correct. Un paiement couvrant plusieurs mois les solde de la plus ancienne à la plus récente. Un surplus est imputé en avance sur les mois suivants. | 6.2 |
| US-021 | En tant que directrice, je veux être avertie d'un doublon probable avant de valider un paiement, afin d'éviter une double saisie. | Important | Un avertissement apparaît quand le locataire, le montant et le jour sont identiques à un paiement existant ; je peux confirmer ou annuler. | 6.2 |
| US-022 | En tant que directrice, je veux consulter la situation d'un locataire, afin de répondre à ses questions sur ce qu'il doit. | Indispensable | Sont affichés : échéances payées, partielles et impayées, solde et avances. | 6.2 |
| US-023 | En tant que directrice, je veux annuler un paiement saisi par erreur, avec un motif, afin de corriger une erreur sans effacer l'historique. | Important | Le paiement reste visible, marqué annulé, avec son motif. Les échéances concernées retrouvent leur état. | 6.2 |
| US-024 | En tant que directrice, je veux afficher le tableau des loyers d'un mois par propriété, afin de retrouver, en mieux, la vue de mon fichier Excel. | Indispensable | Le tableau montre, pour chaque logement de la propriété choisie, le loyer dû et l'état du paiement du mois. | 6.2 |
| US-025 | En tant que directrice, je veux éditer une quittance pour chaque encaissement (loyer, avance, caution, frais), afin de remettre un reçu au locataire. | Indispensable | La quittance reprend les champs du modèle actuel décrits en annexe B du cahier des charges. | 6.2 |
| US-026 | En tant que directrice, je veux que le montant de la quittance soit écrit en chiffres et en lettres françaises, afin d'éviter toute contestation. | Indispensable | Le montant 80 000 FCFA s'écrit automatiquement « quatre-vingt mille francs CFA ». | 6.2 |
| US-027 | En tant que directrice, je veux que les numéros de quittance se suivent sans doublon ni trou, afin de garder un registre fiable. | Indispensable | Deux postes qui émettent en même temps n'obtiennent jamais le même numéro. La numérotation peut démarrer à un numéro choisi pour continuer le carnet papier. | 6.2 |
| US-028 | En tant que directrice, je veux imprimer la quittance en A4 ou l'exporter en PDF, afin de la remettre ou de l'envoyer. | Indispensable | La quittance contient une zone de signature. Un duplicata peut être réédité. | 6.2 |
| US-029 | En tant que directrice, je veux annuler une quittance, afin de corriger une émission erronée. | Important | Le numéro de la quittance annulée est conservé et marqué annulé. | 6.2 |

## E4 Cautions et avances

Lot : 2, Loyers, paiements, quittances et cautions. Section du cahier des charges : 6.3.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-030 | En tant que directrice, je veux enregistrer la caution et l'avance à l'entrée d'un locataire, afin de suivre ce qu'il a versé à son arrivée. | Indispensable | Les montants et les mois couverts sont enregistrés, et les quittances correspondantes sont éditées. | 6.3 |
| US-031 | En tant que directrice, je veux consulter le solde et l'historique de la caution de chaque bail, afin de savoir ce que je dois restituer. | Indispensable | Le solde et chaque mouvement de la caution s'affichent par bail. | 6.3 |
| US-032 | En tant que directrice, je veux que les mois d'avance soient imputés automatiquement aux échéances concernées, afin de ne pas les compter deux fois. | Important | Les échéances couvertes par l'avance passent à « soldée » sans nouvelle saisie. | 6.3 |
| US-033 | En tant que directrice, je veux calculer la caution à restituer à la sortie et éditer le reçu de restitution, afin de clôturer le bail proprement. | Important | Caution à restituer = caution − travaux de remise en état. Un reçu de restitution est édité. | 6.3 |

## E5 Frais d'agence, versements et relevés

Lot : 3, Frais, travaux, versements et relevés. Section du cahier des charges : 6.4.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-034 | En tant que directrice, je veux que l'application calcule les frais d'agence d'un propriétaire pour une période, afin de ne plus les calculer à la main. | Indispensable | Frais = taux du mandat applicable × loyers encaissés sur la période. | 6.4 |
| US-035 | En tant que directrice, je veux que le taux appliqué soit conservé sur chaque versement, afin qu'un changement de taux ne modifie jamais un ancien relevé. | Indispensable | Après un changement de taux, les relevés déjà produits affichent toujours leur taux d'origine. | 6.4 |
| US-036 | En tant que directrice, je veux enregistrer les frais d'entrée et les répartir entre 2 ou 3 parties, afin de partager le mois de loyer selon la clé choisie. | Important | Les frais d'entrée valent 1 mois de loyer. La répartition suit la clé choisie entre 2 ou 3 parties. | 6.4 |
| US-037 | En tant que directrice, je veux que l'application calcule le montant à verser au propriétaire, afin de verser le bon montant. | Indispensable | Montant à verser = loyers encaissés − frais d'agence − travaux. Exemple de contrôle : 615 000 − 61 500 − 58 000 = 495 500 FCFA. | 6.4 |
| US-038 | En tant que directrice, je veux générer le relevé d'un propriétaire pour une période, afin de lui rendre compte de sa gestion. | Indispensable | Le relevé détaille chaque logement, le total, les frais, les travaux, le montant à verser, la date et une zone de signature. Il s'imprime et s'exporte en PDF. | 6.4 |
| US-039 | En tant que directrice, je veux enregistrer le versement effectué au propriétaire, afin de suivre ce qui a été payé. | Indispensable | Le versement porte une date, un moyen et une référence. Son état passe de « à verser » à « versé ». | 6.4 |
| US-040 | En tant que directrice, je veux valider un mois, afin de figer les chiffres une fois contrôlés. | Important | Après validation, les chiffres du mois ne changent plus. Toute correction ultérieure est tracée. | 6.4 |
| US-041 | En tant que directrice, je veux voir la liste des versements à effectuer à l'approche du 15 du mois, afin de ne pas oublier un propriétaire. | Important | La liste affiche les versements à effectuer à l'approche du 15. | 6.4 |

## E6 Travaux

Lot : 3, Frais, travaux, versements et relevés. Section du cahier des charges : 6.5.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-042 | En tant que directrice, je veux enregistrer des travaux sur une propriété ou un logement, afin de les déduire du versement du propriétaire. | Indispensable | Les travaux portent la date, la nature, le montant et l'accord du propriétaire. | 6.5 |
| US-043 | En tant que directrice, je veux joindre les justificatifs des travaux, afin de prouver les dépenses au propriétaire. | Important | Devis, facture et photos peuvent être joints à des travaux. | 6.5 |
| US-044 | En tant que directrice, je veux que les travaux soient déduits automatiquement du versement ou de la restitution de caution, afin de ne pas faire la déduction à la main. | Indispensable | Des travaux rattachés à un versement réduisent son montant à verser. Rattachés à une restitution, ils réduisent la caution restituée. | 6.5 |

## E7 Impayés

Lot : 4, Impayés et reprise du fichier Excel. Section du cahier des charges : 6.6.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-045 | En tant que directrice, je veux que l'application repère chaque jour les échéances non soldées après la date limite, afin de ne dépendre d'aucune vérification manuelle. | Indispensable | Le lendemain de la date limite, 100 % des échéances en retard sont signalées. | 6.6 |
| US-046 | En tant que directrice, je veux afficher la liste des retards, afin de savoir qui relancer. | Indispensable | La liste indique le locataire, la propriété, l'ancienneté et le montant dû. | 6.6 |
| US-047 | En tant que directrice, je veux que l'application propose une relance dès 1 jour de retard, afin de relancer sans rien oublier. | Important | Un message ou un courrier pré-rempli est proposé. L'application enregistre que la relance a été faite. | 6.6 |
| US-048 | En tant que directrice, je veux que l'application propose d'ouvrir un dossier d'impayé quand la tolérance est dépassée, afin de passer à la procédure au bon moment. | Indispensable | La proposition apparaît quand la durée de tolérance paramétrée est dépassée. | 6.6 |
| US-049 | En tant que directrice, je veux faire avancer le dossier d'impayé d'étape en étape, afin de suivre toute la procédure au même endroit. | Indispensable | Les étapes sont : relance, sommation, mise en demeure, huissier, issue. Chaque étape enregistre une date, un document et un responsable. | 6.6 |
| US-050 | En tant que directrice, je veux produire des courriers pré-remplis de relance, de sommation et de mise en demeure, afin de gagner du temps à chaque étape. | Important | Les courriers sont générés à partir des modèles fournis par la direction, avec les informations du dossier. | 6.6 |
| US-051 | En tant que directrice, je veux enregistrer les frais de procédure, afin de les imputer au propriétaire. | Important | Les frais (par exemple d'huissier) sont enregistrés sur le dossier et imputés au propriétaire. | 6.6 |
| US-052 | En tant que directrice, je veux enregistrer l'issue choisie par le propriétaire, afin de clôturer le dossier. | Indispensable | Les issues possibles sont : expulsion sans recouvrement des arriérés, ou poursuite en justice. Si le locataire règle avant, le dossier est clôturé et la dette soldée. | 6.6 |
| US-053 | En tant que directrice, je veux paramétrer une pénalité de retard facultative, afin de l'appliquer seulement si je le décide. | Important | Le taux, la base de calcul et la périodicité sont paramétrables. Sans paramétrage, aucune pénalité n'est appliquée. | 6.6 |

## E8 Reprise des données

Lot : 4, Impayés et reprise du fichier Excel. Section du cahier des charges : 6.7 et 8.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-054 | En tant que directrice, je veux importer le fichier Excel actuel après un contrôle des anomalies, afin de ne pas ressaisir mon historique. | Indispensable | L'import se fait en deux temps : analyse sans écriture avec rapport d'anomalies, puis écriture après ma validation. Un import peut être annulé en bloc et les fichiers sources sont conservés. L'historique repris couvre 2024, 2025 et 2026. | 6.7, 8 |

## E9 Tableau de bord, exports et sauvegardes

Lot : 5, Tableau de bord, exports et sauvegardes. Section du cahier des charges : 6.9 et 6.8.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-055 | En tant que directrice, je veux consulter un tableau de bord du mois en cours, afin d'avoir une vue d'ensemble de mon activité. | Important | Le tableau affiche les loyers attendus, les loyers encaissés, les impayés et les versements à faire. | 6.9 |
| US-056 | En tant que directrice, je veux exporter les listes et les relevés en PDF ou en Excel, afin de les partager ou de les archiver. | Important | Chaque liste et chaque relevé propose un export PDF et un export Excel. | 6.9 |
| US-057 | En tant que directrice, je veux obtenir un état journalier des encaissements, afin de contrôler les paiements en espèces. | Important | L'état liste les encaissements du jour par moyen de paiement. | 6.9 |
| US-058 | En tant que directrice, je veux lancer une sauvegarde et restaurer une sauvegarde depuis l'application, afin de ne jamais perdre mon historique. | Indispensable | La sauvegarde manuelle et la restauration fonctionnent depuis l'application. Une sauvegarde automatique quotidienne est faite sur un second support. La restauration est testée avant la livraison. | 6.8, 7.1 |

## E10 Logements vacants et candidats

Lot : 6, Logements vacants et candidats. Section du cahier des charges : 6.10.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-059 | En tant que directrice, je veux marquer un logement comme vacant, afin de suivre les logements à relouer. | Important | Le logement porte une date de libération et un loyer demandé. | 6.10 |
| US-060 | En tant que directrice, je veux enregistrer une demande de visite, afin de ne perdre aucun candidat. | Important | La demande porte le candidat, son téléphone, le canal (WhatsApp ou téléphone), le logement, l'agent et la date. | 6.10 |
| US-061 | En tant que directrice, je veux suivre un candidat jusqu'à la décision, afin de savoir où en est chaque dossier. | Important | Le suivi indique : visite faite, frais de visite encaissés après accord, décision. | 6.10 |
| US-062 | En tant que directrice, je veux transformer un candidat retenu en locataire avec un bail, afin de ne pas ressaisir ses informations. | Important | Le locataire et le bail sont créés à partir de la fiche du candidat, sans ressaisie. | 6.10 |
| US-063 | En tant que directrice, je veux voir la durée de vacance de chaque logement, afin de relancer la recherche de locataires. | Important | La durée s'affiche pour chaque logement vacant. | 6.10 |

## E11 Qualité transversale (stories techniques)

Lot : Transversal : tout au long du développement. Section du cahier des charges : 7.1.

| ID | User story | Priorité | Critères d'acceptation | Réf. |
| --- | --- | --- | --- | --- |
| US-064 | En tant que directrice, je veux que tous les montants soient calculés en nombres entiers de FCFA et couverts par des tests automatiques, afin que les calculs de frais, de versement et d'affectation soient fiables. | Indispensable | Aucun calcul n'utilise de nombres à virgule flottante. Les calculs de frais, de versement et d'affectation ont des tests automatiques. | 7.1 |
| US-065 | En tant que directrice, je veux qu'aucune donnée financière ne soit supprimée physiquement, afin de corriger une erreur par une annulation tracée. | Indispensable | Un paiement, une quittance ou un versement erroné se corrige par une annulation visible dans l'historique. | 7.1 |
| US-066 | En tant que directrice, je veux installer l'application sur un poste en moins de 30 minutes, afin de déployer l'application sans informaticien. | Important | L'installation se fait à partir d'un installateur et d'un guide. | 7.1 |
