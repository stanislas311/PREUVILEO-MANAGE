import {
  Proprietaire,
  Mandat,
  Propriete,
  Logement,
  Locataire,
  Bail,
  Echeance,
  Paiement,
  Quittance,
  Utilisateur,
  Role,
} from '@/types';

/* ==========================================================================
   1. RÔLES & UTILISATEURS INITIAUX
   ========================================================================== */

export const SEED_ROLES: Role[] = [
  {
    id: 1,
    nom: 'Administrateur',
    protege: true,
    droits: [
      { fonction: 'PROPRIETAIRES', niveau: 'MODIFICATION' },
      { fonction: 'LOGEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'LOCATAIRES', niveau: 'MODIFICATION' },
      { fonction: 'PAIEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'VERSEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'TRAVAUX', niveau: 'MODIFICATION' },
      { fonction: 'IMPAYES', niveau: 'MODIFICATION' },
      { fonction: 'ADMINISTRATION', niveau: 'MODIFICATION' },
    ],
  },
  {
    id: 2,
    nom: 'Gestionnaire',
    protege: false,
    droits: [
      { fonction: 'PROPRIETAIRES', niveau: 'LECTURE' },
      { fonction: 'LOGEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'LOCATAIRES', niveau: 'MODIFICATION' },
      { fonction: 'PAIEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'VERSEMENTS', niveau: 'LECTURE' },
      { fonction: 'TRAVAUX', niveau: 'MODIFICATION' },
      { fonction: 'IMPAYES', niveau: 'MODIFICATION' },
      { fonction: 'ADMINISTRATION', niveau: 'AUCUN' },
    ],
  },
  {
    id: 3,
    nom: 'Agent',
    protege: false,
    droits: [
      { fonction: 'PROPRIETAIRES', niveau: 'LECTURE' },
      { fonction: 'LOGEMENTS', niveau: 'LECTURE' },
      { fonction: 'LOCATAIRES', niveau: 'LECTURE' },
      { fonction: 'PAIEMENTS', niveau: 'AUCUN' },
      { fonction: 'VERSEMENTS', niveau: 'AUCUN' },
      { fonction: 'TRAVAUX', niveau: 'AUCUN' },
      { fonction: 'IMPAYES', niveau: 'LECTURE' },
      { fonction: 'ADMINISTRATION', niveau: 'AUCUN' },
    ],
  },
];

export const SEED_USERS: Utilisateur[] = [
  {
    id: 1,
    nom: 'Guei',
    prenom: 'Mme',
    identifiant: 'mme.guei',
    motDePasse: 'direction2026',
    role: SEED_ROLES[0],
    questionSecrete: 'Nom de votre première agence ?',
    reponseSecrete: 'RAMIA',
    actif: true,
    echecsConnexion: 0,
    bloque: false,
    derniereConnexion: '2026-10-28T08:30:00Z',
  },
  {
    id: 2,
    nom: 'Kouamé',
    prenom: 'Alain',
    identifiant: 'alain.k',
    motDePasse: 'gestion2026',
    role: SEED_ROLES[1],
    questionSecrete: 'Votre ville natale ?',
    reponseSecrete: 'Bonoua',
    actif: true,
    echecsConnexion: 0,
    bloque: false,
    derniereConnexion: '2026-10-28T09:15:00Z',
    proprietesAutorisees: [1, 2, 3, 4, 5], // 5 propriétés autorisées comme dans Administration.png
  },
];

/* ==========================================================================
   2. PROPRIÉTAIRES (10 TIERS + RAMIA GROUP) & MANDATS
   ========================================================================== */

export const SEED_PROPRIETAIRES: Proprietaire[] = [
  { id: 1, code: 'PROP-0001', nom: 'Kouassi', prenom: 'Jean', telephone: '07 48 25 16 30', estRamiaGroup: false, archive: false, dateCreation: '2025-01-01' },
  { id: 2, code: 'PROP-0002', nom: 'Diabaté', prenom: 'Awa', telephone: '05 64 18 32 70', estRamiaGroup: false, archive: false, dateCreation: '2025-01-10' },
  { id: 3, code: 'PROP-0003', nom: 'Bamba', prenom: 'Moussa', telephone: '01 52 63 40 18', estRamiaGroup: false, archive: false, dateCreation: '2025-02-01' },
  { id: 4, code: 'PROP-0004', nom: 'N’Guessan', prenom: 'Élisabeth', telephone: '07 89 42 61 05', estRamiaGroup: false, archive: false, dateCreation: '2025-02-15' },
  { id: 5, code: 'PROP-0005', nom: 'Yao', prenom: 'Paul', telephone: '05 76 31 84 22', estRamiaGroup: false, archive: false, dateCreation: '2025-03-01' },
  { id: 6, code: 'PROP-0006', nom: 'Touré', prenom: 'Bakary', telephone: '07 12 34 56 78', estRamiaGroup: false, archive: false, dateCreation: '2025-03-10' },
  { id: 7, code: 'PROP-0007', nom: 'Dadié', prenom: 'Christine', telephone: '05 23 45 67 89', estRamiaGroup: false, archive: false, dateCreation: '2025-03-20' },
  { id: 8, code: 'PROP-0008', nom: 'Konan', prenom: 'Honoré', telephone: '01 34 56 78 90', estRamiaGroup: false, archive: false, dateCreation: '2025-04-01' },
  { id: 9, code: 'PROP-0009', nom: 'Cissé', prenom: 'Fatim', telephone: '07 45 67 89 01', estRamiaGroup: false, archive: false, dateCreation: '2025-04-15' },
  { id: 10, code: 'PROP-0010', nom: 'Amon', prenom: 'Pierre', telephone: '05 56 78 90 12', estRamiaGroup: false, archive: false, dateCreation: '2025-05-01' },
  { id: 11, code: 'PROP-0011', nom: 'RAMIA GROUP', prenom: 'SARLU', telephone: '07 00 00 00 00', estRamiaGroup: true, archive: false, dateCreation: '2024-01-01' },
];

export const SEED_MANDATS: Mandat[] = [
  { id: 1, proprietaireId: 1, proprieteId: 1, dateDebut: '2025-01-01', dureeMois: 24, dateFin: '2026-12-31', tauxCommission: 10, actif: true },
  { id: 2, proprietaireId: 2, proprieteId: 2, dateDebut: '2025-01-10', dureeMois: 24, dateFin: '2027-01-09', tauxCommission: 10, actif: true },
  { id: 3, proprietaireId: 3, proprieteId: 3, dateDebut: '2025-02-01', dureeMois: 12, dateFin: '2026-01-31', tauxCommission: 10, actif: true },
  { id: 4, proprietaireId: 4, proprieteId: 4, dateDebut: '2025-02-15', dureeMois: 24, dateFin: '2027-02-14', tauxCommission: 10, actif: true },
  { id: 5, proprietaireId: 5, proprieteId: 5, dateDebut: '2025-03-01', dureeMois: 12, dateFin: '2026-02-28', tauxCommission: 10, actif: true },
  { id: 6, proprietaireId: 6, proprieteId: 6, dateDebut: '2025-03-10', dureeMois: 24, dateFin: '2027-03-09', tauxCommission: 10, actif: true },
  { id: 7, proprietaireId: 7, proprieteId: 7, dateDebut: '2025-03-20', dureeMois: 12, dateFin: '2026-03-19', tauxCommission: 10, actif: true },
  { id: 8, proprietaireId: 8, proprieteId: 8, dateDebut: '2025-04-01', dureeMois: 24, dateFin: '2027-03-31', tauxCommission: 10, actif: true },
  { id: 9, proprietaireId: 9, proprieteId: 9, dateDebut: '2025-04-15', dureeMois: 12, dateFin: '2026-04-14', tauxCommission: 10, actif: true },
  { id: 10, proprietaireId: 10, proprieteId: 10, dateDebut: '2025-05-01', dureeMois: 24, dateFin: '2027-04-30', tauxCommission: 10, actif: true },
];

/* ==========================================================================
   3. PROPRIÉTÉS (13 BIENS : 10 TIERS + 3 RAMIA GROUP)
   ========================================================================== */

export const SEED_PROPRIETES: Propriete[] = [
  { id: 1, code: 'PAL-SAMO', proprietaireId: 1, nom: 'Résidence Les Palmiers', adresse: 'Voie des Palmiers', localite: 'Samo', nombreLogements: 12, archive: false },
  { id: 2, code: 'LAG-BASS', proprietaireId: 2, nom: 'Résidence Lagune', adresse: 'Quartier France', localite: 'Bassam', nombreLogements: 9, archive: false },
  { id: 3, code: 'HIB-PORT', proprietaireId: 3, nom: 'Les Hibiscus', adresse: 'Boulevard VGE prolongé', localite: 'Port-Bouët', nombreLogements: 8, archive: false },
  { id: 4, code: 'AKW-ABOB', proprietaireId: 4, nom: 'Résidence Akwaba', adresse: 'Sogefiha', localite: 'Abobo', nombreLogements: 6, archive: false },
  { id: 5, code: 'SOL-MARC', proprietaireId: 5, nom: 'Villa Soleil', adresse: 'Zone 4C', localite: 'Marcory', nombreLogements: 5, archive: false },
  { id: 6, code: 'GB-BASS', proprietaireId: 6, nom: 'Immeuble Grand Bassam', adresse: 'Ancien phare', localite: 'Bassam', nombreLogements: 7, archive: false },
  { id: 7, code: 'ROY-SAMO', proprietaireId: 7, nom: 'Cour Royale', adresse: 'Centre commercial', localite: 'Samo', nombreLogements: 8, archive: false },
  { id: 8, code: 'COM-BASS', proprietaireId: 8, nom: 'Résidence Comoé', adresse: 'Bord du fleuve', localite: 'Bassam', nombreLogements: 6, archive: false },
  { id: 9, code: 'COC-PORT', proprietaireId: 9, nom: 'Villa Cocoteraie', adresse: 'Plage des Cocotiers', localite: 'Port-Bouët', nombreLogements: 4, archive: false },
  { id: 10, code: 'PAI-MARC', proprietaireId: 10, nom: 'Résidence La Paix', adresse: 'Biétry', localite: 'Marcory', nombreLogements: 5, archive: false },
  // 3 propriétés RAMIA GROUP (Patrimoine propre)
  { id: 11, code: 'RAM1-SAMO', proprietaireId: 11, nom: 'Résidence RAMIA 1', adresse: 'Grand marché', localite: 'Samo', nombreLogements: 6, archive: false },
  { id: 12, code: 'RAM2-BASS', proprietaireId: 11, nom: 'Résidence RAMIA 2', adresse: 'Rosiers 2', localite: 'Bassam', nombreLogements: 4, archive: false },
  { id: 13, code: 'COMP-SAMO', proprietaireId: 11, nom: 'Complexe Résidentiel RAMIA', adresse: 'Voie express', localite: 'Samo', nombreLogements: 4, archive: false },
];

/* ==========================================================================
   4. LOGEMENTS (80 UNITÉS DE 35 000 À 80 000 FCFA)
   ========================================================================== */

export const SEED_LOGEMENTS: Logement[] = [
  // Résidence Les Palmiers (Samo)
  { id: 1, code: 'PAL-01', proprieteId: 1, designation: 'PAL-01', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE', compteurEau: 'CE-9811', compteurElectricite: 'CIE-4401' },
  { id: 2, code: 'PAL-02', proprieteId: 1, designation: 'PAL-02', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE', compteurEau: 'CE-9812', compteurElectricite: 'CIE-4402' },
  { id: 3, code: 'PAL-03', proprieteId: 1, designation: 'PAL-03', type: '3 pièces', loyerMensuel: 65000, statut: 'OCCUPE', compteurEau: 'CE-9813', compteurElectricite: 'CIE-4403' },
  { id: 4, code: 'PAL-04', proprieteId: 1, designation: 'PAL-04', type: '3 pièces', loyerMensuel: 70000, statut: 'OCCUPE', compteurEau: 'CE-9814', compteurElectricite: 'CIE-4404' },
  { id: 5, code: 'PAL-12', proprieteId: 1, designation: 'PAL-12', type: '2 pièces', loyerMensuel: 55000, statut: 'VACANT', dateLiberation: '2026-10-01' },

  // Résidence Lagune (Bassam)
  { id: 6, code: 'LAG-05', proprieteId: 2, designation: 'LAG-05', type: '2 pièces', loyerMensuel: 55000, statut: 'OCCUPE' },

  // Les Hibiscus (Port-Bouët)
  { id: 7, code: 'HIB-02', proprieteId: 3, designation: 'HIB-02', type: '3 pièces', loyerMensuel: 80000, statut: 'OCCUPE' },

  // Résidence Akwaba (Abobo)
  { id: 8, code: 'AK-04', proprieteId: 4, designation: 'AK-04', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE' },

  // Complément pour atteindre la volumétrie des 13 propriétés
  { id: 9, code: 'SOL-01', proprieteId: 5, designation: 'SOL-01', type: 'Studio', loyerMensuel: 40000, statut: 'OCCUPE' },
  { id: 10, code: 'RAM1-01', proprieteId: 11, designation: 'RAM1-01', type: '2 pièces', loyerMensuel: 50000, statut: 'OCCUPE' },
];

/* ==========================================================================
   5. LOCATAIRES & BAUX DE LA MAQUETTE
   ========================================================================== */

export const SEED_LOCATAIRES: Locataire[] = [
  { id: 1, code: 'LOC-0001', nom: 'Koné', prenom: 'Aminata', telephone: '07 68 42 15 30', typeIdentite: 'CNI', numeroIdentite: 'C0087412891', profession: 'Commerçante', dateCreation: '2026-01-01' },
  { id: 2, code: 'LOC-0002', nom: 'N’Dri', prenom: 'Koffi', telephone: '05 46 27 38 19', typeIdentite: 'CNI', numeroIdentite: 'C0198273641', profession: 'Enseignant', dateCreation: '2026-01-01' },
  { id: 3, code: 'LOC-0003', nom: 'Touré', prenom: 'Mariam', telephone: '01 43 65 28 90', typeIdentite: 'CNI', numeroIdentite: 'C0056192837', profession: 'Infirmière', dateCreation: '2026-01-01' },
  { id: 4, code: 'LOC-0004', nom: 'Yao', prenom: 'Serge', telephone: '07 56 31 42 80', typeIdentite: 'CNI', numeroIdentite: 'C0012398471', profession: 'Technicien', dateCreation: '2026-02-01' },
  { id: 5, code: 'LOC-0005', nom: 'Traoré', prenom: 'Adama', telephone: '05 73 84 21 60', typeIdentite: 'Passeport', numeroIdentite: '09AA12837', profession: 'Cadre bancaire', dateCreation: '2026-01-15' },
  { id: 6, code: 'LOC-0006', nom: 'Bamba', prenom: 'Fatou', telephone: '01 62 45 38 70', typeIdentite: 'CNI', numeroIdentite: 'C0098172635', profession: 'Comptable', dateCreation: '2026-02-15' },
];

export const SEED_BAUX: Bail[] = [
  { id: 1, locataireId: 1, logementId: 1, dateEntree: '2026-01-01', loyerConvenu: 60000, moisCaution: 2, montantCaution: 120000, moisAvance: 2, montantAvance: 120000, fraisEntree: 60000, statut: 'ACTIF', dateCreation: '2026-01-01' },
  { id: 2, locataireId: 2, logementId: 2, dateEntree: '2026-01-01', loyerConvenu: 60000, moisCaution: 2, montantCaution: 120000, moisAvance: 2, montantAvance: 120000, fraisEntree: 60000, statut: 'ACTIF', dateCreation: '2026-01-01' },
  { id: 3, locataireId: 3, logementId: 3, dateEntree: '2026-01-01', loyerConvenu: 65000, moisCaution: 2, montantCaution: 130000, moisAvance: 2, montantAvance: 130000, fraisEntree: 65000, statut: 'ACTIF', dateCreation: '2026-01-01' },
  { id: 4, locataireId: 4, logementId: 8, dateEntree: '2026-02-01', loyerConvenu: 60000, moisCaution: 2, montantCaution: 120000, moisAvance: 2, montantAvance: 120000, fraisEntree: 60000, statut: 'ACTIF', dateCreation: '2026-02-01' },
  { id: 5, locataireId: 5, logementId: 7, dateEntree: '2026-01-15', loyerConvenu: 80000, moisCaution: 2, montantCaution: 160000, moisAvance: 2, montantAvance: 160000, fraisEntree: 80000, statut: 'ACTIF', dateCreation: '2026-01-15' },
  { id: 6, locataireId: 6, logementId: 6, dateEntree: '2026-02-15', loyerConvenu: 55000, moisCaution: 2, montantCaution: 110000, moisAvance: 2, montantAvance: 110000, fraisEntree: 55000, statut: 'ACTIF', dateCreation: '2026-02-15' },
];

/* ==========================================================================
   6. ÉCHÉANCES & PAIEMENTS (OCTOBRE 2026 - DATE RÉF : 28/10/2026)
   ========================================================================== */

export const SEED_ECHEANCES: Echeance[] = [
  // Aminata Koné (PAL-01) : 35 000 payés, reste 25 000 -> PARTIELLE
  { id: 1, bailId: 1, mois: 10, annee: 2026, montant: 60000, dateLimite: '2026-10-10', montantPaye: 35000, resteDu: 25000, statut: 'PARTIELLE' },
  // Koffi N'Dri (PAL-02) : soldé
  { id: 2, bailId: 2, mois: 10, annee: 2026, montant: 60000, dateLimite: '2026-10-10', montantPaye: 60000, resteDu: 0, statut: 'SOLDEE' },
  // Mariam Touré (PAL-03) : soldé
  { id: 3, bailId: 3, mois: 10, annee: 2026, montant: 65000, dateLimite: '2026-10-10', montantPaye: 65000, resteDu: 0, statut: 'SOLDEE' },
  // Yao Serge (AK-04) : 0 payé après le 10 -> IMPAYEE (dynamiquement En retard)
  { id: 4, bailId: 4, mois: 10, annee: 2026, montant: 60000, dateLimite: '2026-10-10', montantPaye: 0, resteDu: 60000, statut: 'IMPAYEE' },
  // Adama Traoré (HIB-02) : soldé
  { id: 5, bailId: 5, mois: 10, annee: 2026, montant: 80000, dateLimite: '2026-10-10', montantPaye: 80000, resteDu: 0, statut: 'SOLDEE' },
  // Fatou Bamba (LAG-05) : soldé
  { id: 6, bailId: 6, mois: 10, annee: 2026, montant: 55000, dateLimite: '2026-10-10', montantPaye: 55000, resteDu: 0, statut: 'SOLDEE' },
];

export const SEED_PAIEMENTS: Paiement[] = [
  { id: 1, bailId: 1, locataireId: 1, montant: 35000, datePaiement: '2026-10-28', mode: 'MOBILE_MONEY', referenceMM: 'OM-281026-781', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-28T10:14:00Z' },
  { id: 2, bailId: 2, locataireId: 2, montant: 60000, datePaiement: '2026-10-08', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-08T14:30:00Z' },
  { id: 3, bailId: 3, locataireId: 3, montant: 65000, datePaiement: '2026-10-09', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-09T11:00:00Z' },
  { id: 4, bailId: 5, locataireId: 5, montant: 80000, datePaiement: '2026-10-27', mode: 'MOBILE_MONEY', referenceMM: 'WAV-271026-442', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-27T16:20:00Z' },
  { id: 5, bailId: 6, locataireId: 6, montant: 55000, datePaiement: '2026-10-10', mode: 'MOBILE_MONEY', referenceMM: 'MTN-101026-901', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-10T12:00:00Z' },
];

export const SEED_QUITTANCES: Quittance[] = [
  { id: 1, numero: 4521, paiementId: 1, dateEmission: '2026-10-28', locataireId: 1, logementId: 1, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 35000, montantEnLettres: 'trente-cinq mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'OM-281026-781', soldeRestantDu: 25000, annulee: false, estDuplicata: false },
  { id: 2, numero: 4517, paiementId: 2, dateEmission: '2026-10-08', locataireId: 2, logementId: 2, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 60000, montantEnLettres: 'soixante mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 3, numero: 4520, paiementId: 3, dateEmission: '2026-10-09', locataireId: 3, logementId: 3, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 65000, montantEnLettres: 'soixante-cinq mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 4, numero: 4519, paiementId: 4, dateEmission: '2026-10-27', locataireId: 5, logementId: 7, proprietaireId: 3, periodeCouverte: 'Octobre 2026', montant: 80000, montantEnLettres: 'quatre-vingt mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'WAV-271026-442', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 5, numero: 4518, paiementId: 5, dateEmission: '2026-10-10', locataireId: 6, logementId: 6, proprietaireId: 2, periodeCouverte: 'Octobre 2026', montant: 55000, montantEnLettres: 'cinquante-cinq mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'MTN-101026-901', soldeRestantDu: 0, annulee: false, estDuplicata: false },
];
