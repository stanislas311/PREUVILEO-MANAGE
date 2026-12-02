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
  AffectationPaiement,
  Utilisateur,
  Role,
  Caution,
  Candidat,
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
      { fonction: 'DASHBOARD', niveau: 'MODIFICATION' },
      { fonction: 'PROPRIETAIRES', niveau: 'MODIFICATION' },
      { fonction: 'LOGEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'LOCATAIRES', niveau: 'MODIFICATION' },
      { fonction: 'PAIEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'VERSEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'TRAVAUX', niveau: 'MODIFICATION' },
      { fonction: 'IMPAYES', niveau: 'MODIFICATION' },
      { fonction: 'VACANTS', niveau: 'MODIFICATION' },
      { fonction: 'RAPPORTS', niveau: 'MODIFICATION' },
      { fonction: 'ADMINISTRATION', niveau: 'MODIFICATION' },
      { fonction: 'PARAMETRES', niveau: 'MODIFICATION' },
      { fonction: 'JOURNAL', niveau: 'MODIFICATION' },
      { fonction: 'SAUVEGARDES', niveau: 'MODIFICATION' },
    ],
  },
  {
    id: 2,
    nom: 'Gestionnaire',
    protege: false,
    droits: [
      { fonction: 'DASHBOARD', niveau: 'LECTURE' },
      { fonction: 'PROPRIETAIRES', niveau: 'LECTURE' },
      { fonction: 'LOGEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'LOCATAIRES', niveau: 'MODIFICATION' },
      { fonction: 'PAIEMENTS', niveau: 'MODIFICATION' },
      { fonction: 'VERSEMENTS', niveau: 'LECTURE' },
      { fonction: 'TRAVAUX', niveau: 'MODIFICATION' },
      { fonction: 'IMPAYES', niveau: 'MODIFICATION' },
      { fonction: 'VACANTS', niveau: 'MODIFICATION' },
      { fonction: 'RAPPORTS', niveau: 'LECTURE' },
      { fonction: 'ADMINISTRATION', niveau: 'AUCUN' },
      { fonction: 'PARAMETRES', niveau: 'AUCUN' },
      { fonction: 'JOURNAL', niveau: 'AUCUN' },
      { fonction: 'SAUVEGARDES', niveau: 'AUCUN' },
    ],
  },
  {
    id: 3,
    nom: 'Agent',
    protege: false,
    droits: [
      { fonction: 'DASHBOARD', niveau: 'AUCUN' },
      { fonction: 'PROPRIETAIRES', niveau: 'AUCUN' },
      { fonction: 'LOGEMENTS', niveau: 'AUCUN' },
      { fonction: 'LOCATAIRES', niveau: 'AUCUN' },
      { fonction: 'PAIEMENTS', niveau: 'AUCUN' },
      { fonction: 'VERSEMENTS', niveau: 'AUCUN' },
      { fonction: 'TRAVAUX', niveau: 'AUCUN' },
      { fonction: 'IMPAYES', niveau: 'AUCUN' },
      { fonction: 'VACANTS', niveau: 'MODIFICATION' },
      { fonction: 'RAPPORTS', niveau: 'AUCUN' },
      { fonction: 'ADMINISTRATION', niveau: 'AUCUN' },
      { fonction: 'PARAMETRES', niveau: 'AUCUN' },
      { fonction: 'JOURNAL', niveau: 'AUCUN' },
      { fonction: 'SAUVEGARDES', niveau: 'AUCUN' },
    ],
  },
];

export const SEED_USERS: Utilisateur[] = [
  {
    id: 1,
    nom: 'N’Guessan',
    prenom: 'Clarisse',
    identifiant: 'direction.demo',
    motDePasse: 'pbkdf2_sha256$120000$BnjmZh9jGfAjTo5rh2/Tag==$FgoGdKhFStVW7Q4jzf1NCLu5nfFUBbi7rjIyUiVWeu8=',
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
    nom: 'Yapi',
    prenom: 'Armand',
    identifiant: 'gestionnaire.demo',
    motDePasse: 'pbkdf2_sha256$120000$EDjvFcED4uaUwW6KPEdksw==$vqsSrKgGW5MW3UjiMFLlUk4QqxKBJ+8c4SSWJg0cUBA=',
    role: SEED_ROLES[1],
    questionSecrete: 'Votre ville natale ?',
    reponseSecrete: 'Bonoua',
    actif: true,
    echecsConnexion: 0,
    bloque: false,
    derniereConnexion: '2026-10-28T09:15:00Z',
    proprietesAutorisees: [1, 2, 3, 4, 5], // 5 propriétés autorisées comme dans Administration.png
  },
  {
    id: 3,
    nom: 'Kouassi',
    prenom: 'Aya',
    identifiant: 'agent.bonoua',
    motDePasse: 'pbkdf2_sha256$120000$lgT3YkMfZ401A90XDmblQg==$gXXyoMBsrWF+A75PPzdiQqeoCdqisoOuhaW+uceMVPI=',
    role: SEED_ROLES[2],
    actif: true,
    echecsConnexion: 0,
    bloque: false,
  },
];

export const SEED_CANDIDATS: Candidat[] = [
  {
    id: 1,
    nom: 'Dago',
    prenom: 'Mariam',
    telephone: '07 11 22 33 44',
    logementViseId: 5,
    dateVisite: '2026-11-09',
    heureVisite: '10:00',
    canalContact: 'WHATSAPP',
    agentId: 3,
    statutVisite: 'PLANIFIEE',
    transformeEnLocataire: false,
    enregistreParId: 3,
    dateEnregistrement: '2026-10-28',
  },
  {
    id: 2,
    nom: 'Yedoh',
    prenom: 'Kassi',
    telephone: '05 22 33 44 55',
    logementViseId: 11,
    dateVisite: '2026-11-06',
    heureVisite: '14:30',
    canalContact: 'APPEL',
    agentId: 3,
    statutVisite: 'EFFECTUEE',
    transformeEnLocataire: false,
    enregistreParId: 3,
    dateEnregistrement: '2026-10-27',
  },
];

/* ==========================================================================
   2. PROPRIÉTAIRES (10 TIERS + RAMIA GROUP) & MANDATS
   ========================================================================== */

export const SEED_PROPRIETAIRES: Proprietaire[] = [
  { id: 1, code: 'PROP-0001', nom: 'Kouassi', prenom: 'Aïssata', telephone: '07 48 25 16 30', estRamiaGroup: false, archive: false, dateCreation: '2025-01-01' },
  { id: 2, code: 'PROP-0002', nom: 'Koffi', prenom: 'Yao', telephone: '05 64 18 32 70', estRamiaGroup: false, archive: false, dateCreation: '2025-01-10' },
  { id: 3, code: 'PROP-0003', nom: 'Konan', prenom: 'Mireille', telephone: '01 52 63 40 18', estRamiaGroup: false, archive: false, dateCreation: '2025-02-01' },
  { id: 4, code: 'PROP-0004', nom: 'N’Dri', prenom: 'Serge', telephone: '07 89 42 61 05', estRamiaGroup: false, archive: false, dateCreation: '2025-02-15' },
  { id: 5, code: 'PROP-0005', nom: 'Bamba', prenom: 'Fatou', telephone: '05 76 31 84 22', estRamiaGroup: false, archive: false, dateCreation: '2025-03-01' },
  { id: 6, code: 'PROP-0006', nom: 'Yao', prenom: 'Franck', telephone: '07 12 34 56 78', estRamiaGroup: false, archive: false, dateCreation: '2025-03-10' },
  { id: 7, code: 'PROP-0007', nom: 'Amani', prenom: 'Carine', telephone: '05 23 45 67 89', estRamiaGroup: false, archive: false, dateCreation: '2025-03-20' },
  { id: 8, code: 'PROP-0008', nom: 'Kouamé', prenom: 'Brice', telephone: '01 34 56 78 90', estRamiaGroup: false, archive: false, dateCreation: '2025-04-01' },
  { id: 9, code: 'PROP-0009', nom: 'Ouattara', prenom: 'Mariam', telephone: '07 45 67 89 01', estRamiaGroup: false, archive: false, dateCreation: '2025-04-15' },
  { id: 10, code: 'PROP-0010', nom: 'Touré', prenom: 'Lacina', telephone: '05 56 78 90 12', estRamiaGroup: false, archive: false, dateCreation: '2025-05-01' },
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
  { id: 1, code: 'PAL-SAMO', proprietaireId: 1, nom: 'Résidence Les Palmiers', adresse: 'Voie des Palmiers', localite: 'Samo', nombreLogements: 5, archive: false },
  { id: 2, code: 'LAG-BASS', proprietaireId: 2, nom: 'Résidence Lagune', adresse: 'Quartier France', localite: 'Bassam', nombreLogements: 1, archive: false },
  { id: 3, code: 'HIB-PORT', proprietaireId: 3, nom: 'Les Hibiscus', adresse: 'Boulevard VGE prolongé', localite: 'Port-Bouët', nombreLogements: 1, archive: false },
  { id: 4, code: 'AKW-ABOB', proprietaireId: 4, nom: 'Résidence Akwaba', adresse: 'Sogefiha', localite: 'Abobo', nombreLogements: 1, archive: false },
  { id: 5, code: 'SOL-MARC', proprietaireId: 5, nom: 'Villa Soleil', adresse: 'Zone 4C', localite: 'Marcory', nombreLogements: 1, archive: false },
  { id: 6, code: 'GB-BASS', proprietaireId: 6, nom: 'Immeuble Grand Bassam', adresse: 'Ancien phare', localite: 'Bassam', nombreLogements: 1, archive: false },
  { id: 7, code: 'ROY-SAMO', proprietaireId: 7, nom: 'Cour Royale', adresse: 'Centre commercial', localite: 'Samo', nombreLogements: 1, archive: false },
  { id: 8, code: 'COM-BASS', proprietaireId: 8, nom: 'Résidence Comoé', adresse: 'Bord du fleuve', localite: 'Bassam', nombreLogements: 1, archive: false },
  { id: 9, code: 'COC-PORT', proprietaireId: 9, nom: 'Villa Cocoteraie', adresse: 'Plage des Cocotiers', localite: 'Port-Bouët', nombreLogements: 1, archive: false },
  { id: 10, code: 'PAI-MARC', proprietaireId: 10, nom: 'Résidence La Paix', adresse: 'Biétry', localite: 'Marcory', nombreLogements: 1, archive: false },
  { id: 11, code: 'RAM1-SAMO', proprietaireId: 11, nom: 'Résidence RAMIA 1', adresse: 'Grand marché', localite: 'Samo', nombreLogements: 1, archive: false },
  { id: 12, code: 'RAM2-BASS', proprietaireId: 11, nom: 'Résidence RAMIA 2', adresse: 'Rosiers 2', localite: 'Bassam', nombreLogements: 1, archive: false },
  { id: 13, code: 'COMP-SAMO', proprietaireId: 11, nom: 'Complexe Résidentiel RAMIA', adresse: 'Voie express', localite: 'Samo', nombreLogements: 1, archive: false },
];

/* ==========================================================================
   4. LOGEMENTS — cohérence : OCCUPE ⇔ bail ACTIF
   17 logements · 11 occupés · 6 vacants
   ========================================================================== */

export const SEED_LOGEMENTS: Logement[] = [
  { id: 1, code: 'PAL-01', proprieteId: 1, designation: 'PAL-01', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE', compteurEau: 'CE-9811', compteurElectricite: 'CIE-4401' },
  { id: 2, code: 'PAL-02', proprieteId: 1, designation: 'PAL-02', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE', compteurEau: 'CE-9812', compteurElectricite: 'CIE-4402' },
  { id: 3, code: 'PAL-03', proprieteId: 1, designation: 'PAL-03', type: '3 pièces', loyerMensuel: 65000, statut: 'OCCUPE', compteurEau: 'CE-9813', compteurElectricite: 'CIE-4403' },
  { id: 4, code: 'PAL-04', proprieteId: 1, designation: 'PAL-04', type: '3 pièces', loyerMensuel: 70000, statut: 'OCCUPE', compteurEau: 'CE-9814', compteurElectricite: 'CIE-4404' },
  { id: 5, code: 'PAL-12', proprieteId: 1, designation: 'PAL-12', type: '2 pièces', loyerMensuel: 55000, statut: 'VACANT', dateLiberation: '2026-10-01' },
  { id: 6, code: 'LAG-05', proprieteId: 2, designation: 'LAG-05', type: '2 pièces', loyerMensuel: 55000, statut: 'OCCUPE' },
  { id: 7, code: 'HIB-02', proprieteId: 3, designation: 'HIB-02', type: '3 pièces', loyerMensuel: 80000, statut: 'OCCUPE' },
  { id: 8, code: 'AK-04', proprieteId: 4, designation: 'AK-04', type: '2 pièces', loyerMensuel: 60000, statut: 'OCCUPE' },
  { id: 9, code: 'SOL-01', proprieteId: 5, designation: 'SOL-01', type: 'Studio', loyerMensuel: 40000, statut: 'OCCUPE' },
  { id: 10, code: 'GB-01', proprieteId: 6, designation: 'GB-01', type: '2 pièces', loyerMensuel: 50000, statut: 'OCCUPE' },
  { id: 11, code: 'ROY-01', proprieteId: 7, designation: 'ROY-01', type: 'Studio', loyerMensuel: 35000, statut: 'VACANT', dateLiberation: '2026-09-15' },
  { id: 12, code: 'COM-01', proprieteId: 8, designation: 'COM-01', type: '2 pièces', loyerMensuel: 45000, statut: 'VACANT', dateLiberation: '2026-08-01' },
  { id: 13, code: 'COC-01', proprieteId: 9, designation: 'COC-01', type: '3 pièces', loyerMensuel: 75000, statut: 'OCCUPE' },
  { id: 14, code: 'PAI-01', proprieteId: 10, designation: 'PAI-01', type: 'Studio', loyerMensuel: 38000, statut: 'VACANT', dateLiberation: '2026-10-10' },
  { id: 15, code: 'RAM1-01', proprieteId: 11, designation: 'RAM1-01', type: '2 pièces', loyerMensuel: 50000, statut: 'OCCUPE' },
  { id: 16, code: 'RAM2-01', proprieteId: 12, designation: 'RAM2-01', type: 'Studio', loyerMensuel: 40000, statut: 'VACANT', dateLiberation: '2026-07-01' },
  { id: 17, code: 'COMP-01', proprieteId: 13, designation: 'COMP-01', type: '2 pièces', loyerMensuel: 55000, statut: 'VACANT', dateLiberation: '2026-09-01' },
];

/* ==========================================================================
   5. LOCATAIRES & BAUX — 11 locataires / 11 baux = 11 logements OCCUPE
   Occupés : 1,2,3,4,6,7,8,9,10,13,15 · Vacants : 5,11,12,14,16,17
   ========================================================================== */

export const SEED_LOCATAIRES: Locataire[] = [
  { id: 1, code: 'LOC-0001', nom: 'Kouassi', prenom: 'Aminata', telephone: '07 68 42 15 30', typeIdentite: 'CNI', numeroIdentite: 'C0087412891', profession: 'Commerçante', dateCreation: '2026-01-01' },
  { id: 2, code: 'LOC-0002', nom: 'Yao', prenom: 'Kouamé', telephone: '05 46 27 38 19', typeIdentite: 'CNI', numeroIdentite: 'C0198273641', profession: 'Enseignant', dateCreation: '2026-01-01' },
  { id: 3, code: 'LOC-0003', nom: 'Koffi', prenom: 'Nadège', telephone: '01 43 65 28 90', typeIdentite: 'CNI', numeroIdentite: 'C0056192837', profession: 'Infirmière', dateCreation: '2026-01-01' },
  { id: 4, code: 'LOC-0004', nom: 'N’Guessan', prenom: 'Jean-Marc', telephone: '07 56 31 42 80', typeIdentite: 'CNI', numeroIdentite: 'C0012398471', profession: 'Technicien', dateCreation: '2026-02-01' },
  { id: 5, code: 'LOC-0005', nom: 'Bamba', prenom: 'Mariam', telephone: '05 73 84 21 60', typeIdentite: 'Passeport', numeroIdentite: '09AA12837', dateExpirationPiece: '2031-05-12', profession: 'Cadre', dateCreation: '2026-01-15' },
  { id: 6, code: 'LOC-0006', nom: 'Koné', prenom: 'Éric', telephone: '01 62 45 38 70', typeIdentite: 'CNI', numeroIdentite: 'C0098172635', profession: 'Comptable', dateCreation: '2026-02-15' },
  { id: 7, code: 'LOC-0007', nom: 'Yapi', prenom: 'Awa', telephone: '07 11 22 33 44', typeIdentite: 'CNI', numeroIdentite: 'C0071122334', profession: 'Artisane', dateCreation: '2026-01-01' },
  { id: 8, code: 'LOC-0008', nom: 'Kouamé', prenom: 'Boris', telephone: '05 99 88 77 66', typeIdentite: 'CNI', numeroIdentite: 'C0059988776', profession: 'Secrétaire', dateCreation: '2026-03-01' },
  { id: 9, code: 'LOC-0009', nom: 'Touré', prenom: 'Salimata', telephone: '01 22 33 44 55', typeIdentite: 'Attestation', numeroIdentite: 'ATT-2026-009', dateDelivrancePiece: '2026-02-20', profession: 'Chauffeuse', dateCreation: '2026-03-01' },
  { id: 10, code: 'LOC-0010', nom: 'Amani', prenom: 'Germain', telephone: '07 55 44 33 22', typeIdentite: 'CNI', numeroIdentite: 'C0075544332', profession: 'Coiffeur', dateCreation: '2026-04-01' },
  { id: 11, code: 'LOC-0011', nom: 'N’Dri', prenom: 'Élise', telephone: '05 33 22 11 00', typeIdentite: 'CNI', numeroIdentite: 'C0053322110', profession: 'Informaticienne', dateCreation: '2026-04-01' },
];

function makeBail(
  id: number,
  locataireId: number,
  logementId: number,
  dateEntree: string,
  loyer: number
): Bail {
  return {
    id,
    locataireId,
    logementId,
    dateEntree,
    loyerConvenu: loyer,
    moisCaution: 2,
    montantCaution: loyer * 2,
    moisAvance: 2,
    montantAvance: loyer * 2,
    fraisEntree: loyer,
    statut: 'ACTIF',
    dateCreation: dateEntree,
  };
}

export const SEED_BAUX: Bail[] = [
  makeBail(1, 1, 1, '2026-01-01', 60000),
  makeBail(2, 2, 2, '2026-01-01', 60000),
  makeBail(3, 3, 3, '2026-01-01', 65000),
  makeBail(4, 4, 8, '2026-02-01', 60000),
  makeBail(5, 5, 7, '2026-01-15', 80000),
  makeBail(6, 6, 6, '2026-02-15', 55000),
  makeBail(7, 7, 4, '2026-01-01', 70000),
  makeBail(8, 8, 9, '2026-03-01', 40000),
  makeBail(9, 9, 10, '2026-03-01', 50000),
  makeBail(10, 10, 13, '2026-04-01', 75000),
  makeBail(11, 11, 15, '2026-04-01', 50000),
];

/* ==========================================================================
   6. ÉCHÉANCES (12 mois glissants) & PAIEMENTS OCTOBRE 2026
   Date de référence simulation : 28/10/2026
   ========================================================================== */

/** Statuts spéciaux pour octobre 2026 (variété métier). Autres mois = SOLDEE. */
const OCTOBRE_2026_STATUTS: Record<
  number,
  { montantPaye: number; statut: Echeance['statut'] }
> = {
  1: { montantPaye: 35000, statut: 'PARTIELLE' }, // Aminata Kouassi — partiel
  2: { montantPaye: 60000, statut: 'SOLDEE' },
  3: { montantPaye: 65000, statut: 'SOLDEE' },
  4: { montantPaye: 0, statut: 'IMPAYEE' }, // Jean-Marc N’Guessan — retard
  5: { montantPaye: 80000, statut: 'SOLDEE' },
  6: { montantPaye: 55000, statut: 'SOLDEE' },
  7: { montantPaye: 70000, statut: 'SOLDEE' },
  8: { montantPaye: 40000, statut: 'SOLDEE' },
  9: { montantPaye: 0, statut: 'IMPAYEE' }, // Salimata Touré — retard
  10: { montantPaye: 75000, statut: 'SOLDEE' },
  11: { montantPaye: 50000, statut: 'SOLDEE' },
};

function buildEcheances(): Echeance[] {
  const list: Echeance[] = [];
  let id = 1;
  // Nov 2025 → Oct 2026
  for (let offset = 0; offset < 12; offset++) {
    let mois = 11 + offset; // start Nov 2025
    let annee = 2025;
    while (mois > 12) {
      mois -= 12;
      annee += 1;
    }
    for (const bail of SEED_BAUX) {
      const entree = new Date(bail.dateEntree);
      const debutMois = new Date(annee, mois - 1, 1);
      if (debutMois < new Date(entree.getFullYear(), entree.getMonth(), 1)) {
        continue;
      }
      const isOct2026 = mois === 10 && annee === 2026;
      const special = isOct2026 ? OCTOBRE_2026_STATUTS[bail.id] : undefined;
      const montantPaye = special ? special.montantPaye : bail.loyerConvenu;
      const statut = special ? special.statut : 'SOLDEE';
      const resteDu = bail.loyerConvenu - montantPaye;
      list.push({
        id: id++,
        bailId: bail.id,
        mois,
        annee,
        montant: bail.loyerConvenu,
        dateLimite: `${annee}-${String(mois).padStart(2, '0')}-10`,
        montantPaye,
        resteDu,
        statut,
      });
    }
  }
  return list;
}

export const SEED_ECHEANCES: Echeance[] = buildEcheances();

export const SEED_PAIEMENTS: Paiement[] = [
  { id: 1, bailId: 1, locataireId: 1, montant: 35000, datePaiement: '2026-10-28', mode: 'MOBILE_MONEY', referenceMM: 'OM-281026-781', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-28T10:14:00Z' },
  { id: 2, bailId: 2, locataireId: 2, montant: 60000, datePaiement: '2026-10-08', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-08T14:30:00Z' },
  { id: 3, bailId: 3, locataireId: 3, montant: 65000, datePaiement: '2026-10-09', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-09T11:00:00Z' },
  { id: 4, bailId: 5, locataireId: 5, montant: 80000, datePaiement: '2026-10-27', mode: 'MOBILE_MONEY', referenceMM: 'WAV-271026-442', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-27T16:20:00Z' },
  { id: 5, bailId: 6, locataireId: 6, montant: 55000, datePaiement: '2026-10-10', mode: 'MOBILE_MONEY', referenceMM: 'MTN-101026-901', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-10T12:00:00Z' },
  { id: 6, bailId: 7, locataireId: 7, montant: 70000, datePaiement: '2026-10-05', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-05T09:00:00Z' },
  { id: 7, bailId: 8, locataireId: 8, montant: 40000, datePaiement: '2026-10-07', mode: 'MOBILE_MONEY', referenceMM: 'OM-071026-100', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-07T15:00:00Z' },
  { id: 8, bailId: 10, locataireId: 10, montant: 75000, datePaiement: '2026-10-06', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-06T11:30:00Z' },
  { id: 9, bailId: 11, locataireId: 11, montant: 50000, datePaiement: '2026-10-04', mode: 'MOBILE_MONEY', referenceMM: 'WAV-041026-220', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-10-04T10:00:00Z' },
];

export const SEED_QUITTANCES: Quittance[] = [
  { id: 1, numero: 4521, paiementId: 1, dateEmission: '2026-10-28', locataireId: 1, logementId: 1, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 35000, montantEnLettres: 'trente-cinq mille francs CFA', motif: 'Loyer d’octobre 2026 · Résidence Les Palmiers, PAL-01', avance: 35000, reste: 25000, modePaiement: 'MOBILE_MONEY', referenceMM: 'OM-281026-781', soldeRestantDu: 25000, annulee: false, estDuplicata: false },
  { id: 2, numero: 4517, paiementId: 2, dateEmission: '2026-10-08', locataireId: 2, logementId: 2, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 60000, montantEnLettres: 'soixante mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 3, numero: 4520, paiementId: 3, dateEmission: '2026-10-09', locataireId: 3, logementId: 3, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 65000, montantEnLettres: 'soixante-cinq mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 4, numero: 4519, paiementId: 4, dateEmission: '2026-10-27', locataireId: 5, logementId: 7, proprietaireId: 3, periodeCouverte: 'Octobre 2026', montant: 80000, montantEnLettres: 'quatre-vingt mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'WAV-271026-442', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 5, numero: 4518, paiementId: 5, dateEmission: '2026-10-10', locataireId: 6, logementId: 6, proprietaireId: 2, periodeCouverte: 'Octobre 2026', montant: 55000, montantEnLettres: 'cinquante-cinq mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'MTN-101026-901', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 6, numero: 4516, paiementId: 6, dateEmission: '2026-10-05', locataireId: 7, logementId: 4, proprietaireId: 1, periodeCouverte: 'Octobre 2026', montant: 70000, montantEnLettres: 'soixante-dix mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 7, numero: 4515, paiementId: 7, dateEmission: '2026-10-07', locataireId: 8, logementId: 9, proprietaireId: 5, periodeCouverte: 'Octobre 2026', montant: 40000, montantEnLettres: 'quarante mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'OM-071026-100', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 8, numero: 4514, paiementId: 8, dateEmission: '2026-10-06', locataireId: 10, logementId: 13, proprietaireId: 9, periodeCouverte: 'Octobre 2026', montant: 75000, montantEnLettres: 'soixante-quinze mille francs CFA', modePaiement: 'ESPECES', soldeRestantDu: 0, annulee: false, estDuplicata: false },
  { id: 9, numero: 4513, paiementId: 9, dateEmission: '2026-10-04', locataireId: 11, logementId: 15, proprietaireId: 11, periodeCouverte: 'Octobre 2026', montant: 50000, montantEnLettres: 'cinquante mille francs CFA', modePaiement: 'MOBILE_MONEY', referenceMM: 'WAV-041026-220', soldeRestantDu: 0, annulee: false, estDuplicata: false },
];

/** Affectations FIFO des paiements seed (octobre 2026) pour annulation exacte. */
export const SEED_AFFECTATIONS: AffectationPaiement[] = (() => {
  const links: { paiementId: number; bailId: number; montant: number }[] = [
    { paiementId: 1, bailId: 1, montant: 35000 },
    { paiementId: 2, bailId: 2, montant: 60000 },
    { paiementId: 3, bailId: 3, montant: 65000 },
    { paiementId: 4, bailId: 5, montant: 80000 },
    { paiementId: 5, bailId: 6, montant: 55000 },
    { paiementId: 6, bailId: 7, montant: 70000 },
    { paiementId: 7, bailId: 8, montant: 40000 },
    { paiementId: 8, bailId: 10, montant: 75000 },
    { paiementId: 9, bailId: 11, montant: 50000 },
  ];
  let id = 1;
  const out: AffectationPaiement[] = [];
  for (const link of links) {
    const ech = SEED_ECHEANCES.find(
      (e) => e.bailId === link.bailId && e.mois === 10 && e.annee === 2026
    );
    if (!ech) continue;
    out.push({
      id: id++,
      paiementId: link.paiementId,
      echeanceId: ech.id,
      montant: link.montant,
    });
  }
  return out;
})();

export const SEED_CAUTIONS: Caution[] = SEED_BAUX.map((b, i) => ({
  id: i + 1,
  bailId: b.id,
  montantVerse: b.montantCaution,
  dateVersement: b.dateEntree,
  statut: 'ACTIVE' as const,
}));
