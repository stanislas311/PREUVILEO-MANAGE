import { useState, useEffect } from 'react';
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
  AvanceLoyer,
  Caution,
  FraisEntree,
  Versement,
  Travaux,
  Utilisateur,
  Role,
  JournalOperation,
  ConfigurationApp,
  ModePaiement,
  DossierImpaye,
  EtapeImpayeHistorique,
  EtapeImpaye,
  IssueImpaye,
  ImportBatch,
  Candidat,
  EncaissementVisite,
  StatutVisite,
  PhotoPropriete,
} from '@/types';
import type { LigneExcelBrute } from '@/services/excelImportService';
import {
  SEED_PROPRIETAIRES,
  SEED_MANDATS,
  SEED_PROPRIETES,
  SEED_LOGEMENTS,
  SEED_LOCATAIRES,
  SEED_BAUX,
  SEED_ECHEANCES,
  SEED_PAIEMENTS,
  SEED_QUITTANCES,
  SEED_AFFECTATIONS,
  SEED_CAUTIONS,
  SEED_USERS,
  SEED_ROLES,
  SEED_CANDIDATS,
} from '@/data/seedData';
import { DEFAULT_CONFIG, normalizeTheme } from '@/config/appConfig';
import {
  cancelPaymentAtomic,
  cancelQuittance,
  commitPaymentAtomic,
  markQuittanceDuplicata,
  type PaymentInput,
} from '@/services/paymentService';
import { ensureEcheancesForMonth } from '@/services/leaseService';
import {
  attribuerLogementAtomic,
  getStatutLogementDerive,
  libererLogementAtomic,
  synchroniserStatutLogements,
  type AttribuerLogementInput,
  type LibererLogementInput,
  type UnitLifecycleSnapshot,
} from '@/services/unitLifecycleService';
import {
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import {
  calculateFrozenMonthTotals,
  correctFrozenMonthTotals,
  isMonthClosed,
  travauxImputesSurCaution,
  validerVersementAutorise,
  validateWorkAllocation,
  type FrozenMonthTotals,
} from '@/services/lot3AccountingService';
import { calculerRestitutionCaution } from '@/utils/financialCalculations';
import type { LeaseCreatePayload } from '@/services/leaseService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import {
  collecterFraisVisite,
  creerLocataireDepuisCandidat,
  peutTransformerCandidat,
} from '@/services/vacancyService';
import {
  avancerDossier,
  cloturerDossier,
  cloturerDossiersRegles,
  montantEligiblePourDossier,
  ouvrirDossier,
} from '@/services/arrearsService';
import { annulerLotImport } from '@/services/importBatchService';
import { construireDocumentSauvegarde, restaurerEtatSauvegarde } from '@/services/backupService';
import { obtenirToutesPhotos, restaurerPhotos } from '@/services/photoStorage';
import {
  creerProprieteAvecLogements as creerProprieteAvecLogementsService,
  modifierProprieteAvecLogements as modifierProprieteAvecLogementsService,
  type ModificationProprieteInput,
  type NouvelleProprieteInput,
} from '@/services/propertyService';

/** v4 : activation bail + Lot 3 versements/travaux. */
const STORAGE_KEY = 'preuvileo_state_v4';

export interface MoisCloture {
  mois: number;
  annee: number;
  dateCloture: string;
  utilisateurId: number;
  totauxFiges: { attendu: number; encaisse: number; reste: number };
}

export interface AppState {
  config: ConfigurationApp;
  currentUser: Utilisateur | null;
  isLocked: boolean;
  activeScreen: string;
  selectedPropertyId?: number;
  selectedTenantId?: number;
  proprietaires: Proprietaire[];
  mandats: Mandat[];
  proprietes: Propriete[];
  logements: Logement[];
  locataires: Locataire[];
  baux: Bail[];
  echeances: Echeance[];
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  cautions: Caution[];
  fraisEntrees: FraisEntree[];
  versements: Versement[];
  travaux: Travaux[];
  moisClotures: MoisCloture[];
  utilisateurs: Utilisateur[];
  roles: Role[];
  journal: JournalOperation[];
  dossiersImpayes: DossierImpaye[];
  etapesImpayes: EtapeImpayeHistorique[];
  importBatches: ImportBatch[];
  candidats: Candidat[];
  encaissementsVisites: EncaissementVisite[];
}

function getInitialState(): AppState {
  if (typeof window === 'undefined') {
    return createDefaultState();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const config = {
        ...DEFAULT_CONFIG,
        ...(parsed.config || {}),
        theme: normalizeTheme(parsed.config?.theme),
      };
      const defaults = createDefaultState();
      const standardRoles = defaults.roles;
      const parsedRoles: Role[] = Array.isArray(parsed.roles) ? parsed.roles : standardRoles;
      const roles = parsedRoles.map((role) => {
        const standard = standardRoles.find((item) => item.nom === role.nom);
        if (!standard) return role;
        if (role.nom === 'Agent') {
          return { ...role, droits: standard.droits };
        }
        const mergedRights = [...role.droits];
        for (const right of standard.droits) {
          const index = mergedRights.findIndex((item) => item.fonction === right.fonction);
          if (index < 0) mergedRights.push(right);
        }
        return { ...role, droits: mergedRights };
      });
      if (!roles.some((role) => role.nom === 'Agent')) {
        roles.push(standardRoles.find((role) => role.nom === 'Agent')!);
      }
      const parsedUsers: Utilisateur[] = Array.isArray(parsed.utilisateurs)
        ? parsed.utilisateurs
        : defaults.utilisateurs;
      const utilisateurs = parsedUsers.map((user) => ({
        ...user,
        role: roles.find((role) => role.id === user.role.id || role.nom === user.role.nom) ?? user.role,
      }));
      const demoAgent = defaults.utilisateurs.find((user) => user.identifiant === 'agent.bonoua');
      if (demoAgent && !utilisateurs.some((user) => user.identifiant === demoAgent.identifiant)) {
        utilisateurs.push({
          ...demoAgent,
          role: roles.find((role) => role.nom === 'Agent') ?? demoAgent.role,
        });
      }
      const mergedLogements = parsed.logements ?? defaults.logements;
      const mergedBaux = parsed.baux ?? defaults.baux;
      return {
        ...defaults,
        ...parsed,
        config,
        roles,
        utilisateurs,
        logements: synchroniserStatutLogements(mergedLogements, mergedBaux),
        baux: mergedBaux,
        currentUser: parsed.currentUser !== undefined ? parsed.currentUser : null,
        affectations: parsed.affectations ?? defaults.affectations,
        avances: parsed.avances ?? defaults.avances,
        cautions: parsed.cautions ?? defaults.cautions,
        fraisEntrees: parsed.fraisEntrees ?? defaults.fraisEntrees,
        versements: parsed.versements ?? defaults.versements,
        travaux: parsed.travaux ?? defaults.travaux,
        moisClotures: parsed.moisClotures ?? defaults.moisClotures,
        dossiersImpayes: parsed.dossiersImpayes ?? defaults.dossiersImpayes,
        etapesImpayes: parsed.etapesImpayes ?? defaults.etapesImpayes,
        importBatches: parsed.importBatches ?? defaults.importBatches,
        candidats: parsed.candidats ?? defaults.candidats,
        encaissementsVisites: parsed.encaissementsVisites ?? defaults.encaissementsVisites,
      };
    }
  } catch (e) {
    console.error('Erreur lecture localStorage, réinitialisation :', e);
  }
  return createDefaultState();
}

function createDefaultState(): AppState {
  return {
    config: DEFAULT_CONFIG,
    currentUser: null, // Connexion requise au lancement
    isLocked: false,
    activeScreen: 'login',
    proprietaires: SEED_PROPRIETAIRES,
    mandats: SEED_MANDATS,
    proprietes: SEED_PROPRIETES,
    logements: synchroniserStatutLogements(SEED_LOGEMENTS, SEED_BAUX),
    locataires: SEED_LOCATAIRES,
    baux: SEED_BAUX,
    echeances: SEED_ECHEANCES,
    paiements: SEED_PAIEMENTS,
    quittances: SEED_QUITTANCES,
    affectations: SEED_AFFECTATIONS,
    avances: [],
    cautions: SEED_CAUTIONS,
    fraisEntrees: [],
    versements: [],
    travaux: [
      {
        id: 1,
        logementId: 1,
        proprieteId: 1,
        description: 'Réfection peinture cage d’escalier',
        montant: 58000,
        date: '2026-10-12',
        statut: 'TERMINE',
        estRemiseEnEtat: false,
        accordProprietaire: true,
        justificatifs: ['devis-peinture.pdf', 'facture-artisan.pdf'],
      },
    ],
    moisClotures: [],
    utilisateurs: SEED_USERS,
    roles: SEED_ROLES,
    dossiersImpayes: [
      {
        id: 1,
        bailId: 3,
        locataireId: 3,
        dateOuverture: '2026-10-25',
        montantDu: 100000,
        etapeActuelle: 'RELANCE',
        fraisProcedure: 0,
        clos: false,
      },
    ],
    etapesImpayes: [
      {
        id: 1,
        dossierId: 1,
        etape: 'RELANCE',
        date: '2026-10-25',
        responsableId: 2,
        commentaire: 'Relance amiable transmise suite échéance dépassée de 15 jours.',
      },
    ],
    importBatches: [],
    candidats: SEED_CANDIDATS,
    encaissementsVisites: [],
    journal: [
      {
        id: 1,
        utilisateurId: 1,
        utilisateurNom: 'Clarisse N’Guessan',
        dateHeure: '2026-10-28T08:30:00Z',
        action: 'Connexion direction',
        entite: 'Session',
        entiteId: 1,
        details: 'Ouverture de session sur poste direction',
      },
    ],
  };
}

// Store singleton pour écoute réactive entre composants
let globalState = getInitialState();
const listeners = new Set<(state: AppState) => void>();

function notify() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(globalState));
  } catch (e) {
    console.warn('Impossible de persister dans le localStorage :', e);
  }
  listeners.forEach((listener) => listener(globalState));
}

export function useAppStore() {
  const [state, setState] = useState<AppState>(globalState);

  useEffect(() => {
    const listener = (newState: AppState) => setState({ ...newState });
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // --- ACTIONS DU STORE ---

  const logAction = (action: string, entite: string, entiteId: number, details: string) => {
    const newEntry: JournalOperation = {
      id: Date.now(),
      utilisateurId: globalState.currentUser?.id || 1,
      utilisateurNom: globalState.currentUser ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}` : 'Système',
      dateHeure: new Date().toISOString(),
      action,
      entite,
      entiteId,
      details,
    };
    globalState.journal = [newEntry, ...globalState.journal];
  };

  const setActiveScreen = (screen: string, params?: { propertyId?: number; tenantId?: number }) => {
    globalState.activeScreen = screen;
    if (params?.propertyId) globalState.selectedPropertyId = params.propertyId;
    if (params?.tenantId) globalState.selectedTenantId = params.tenantId;
    if (screen === 'rents' || screen === 'dashboard' || screen === 'disbursements') {
      const [y, m] = globalState.config.dateReferenceSimulation.split('-').map(Number);
      const nextId = globalState.echeances.reduce((mx, e) => Math.max(mx, e.id), 0) + 1;
      const res = ensureEcheancesForMonth(globalState.baux, globalState.echeances, m, y, nextId);
      if (res.added > 0) globalState.echeances = res.echeances;
    }
    notify();
  };

  const login = (identifiant: string, motDePasse: string): { success: boolean; message?: string } => {
    const user = globalState.utilisateurs.find((u) => u.identifiant === identifiant);
    if (!user) {
      return { success: false, message: 'Identifiant ou mot de passe incorrect.' };
    }
    if (user.bloque) {
      return { success: false, message: 'Ce compte est bloqué suite à plusieurs échecs consécutifs. Veuillez contacter la directrice.' };
    }
    if (!user.actif) {
      return { success: false, message: 'Ce compte utilisateur a été désactivé.' };
    }
    if (user.motDePasse !== motDePasse) {
      user.echecsConnexion += 1;
      if (user.echecsConnexion >= globalState.config.maxEchecsConnexion) {
        user.bloque = true;
        logAction('Compte bloqué', 'Utilisateur', user.id, `Blocage après ${user.echecsConnexion} tentatives.`);
        notify();
        return { success: false, message: `Compte bloqué après ${user.echecsConnexion} tentatives infructueuses.` };
      }
      notify();
      return { success: false, message: 'Identifiant ou mot de passe incorrect.' };
    }

    user.echecsConnexion = 0;
    user.derniereConnexion = new Date().toISOString();
    globalState.currentUser = user;
    globalState.isLocked = false;
    if (globalState.activeScreen === 'login') {
      globalState.activeScreen = user.role.nom === 'Agent' ? 'vacancies' : 'dashboard';
    }
    logAction('Connexion réussie', 'Utilisateur', user.id, `Connexion de ${user.prenom} ${user.nom}`);
    notify();
    return { success: true };
  };

  const logout = () => {
    logAction('Déconnexion', 'Utilisateur', globalState.currentUser?.id || 0, 'Déconnexion manuelle');
    globalState.currentUser = null;
    globalState.activeScreen = 'login';
    notify();
  };

  const lockSession = () => {
    globalState.isLocked = true;
    notify();
  };

  const unlockSession = (motDePasse: string): boolean => {
    if (globalState.currentUser && globalState.currentUser.motDePasse === motDePasse) {
      globalState.isLocked = false;
      notify();
      return true;
    }
    return false;
  };

  // --- ACTIONS LOT 1 : RÉFÉRENTIELS & UTILISATEURS ---

  const addProprietaire = (prop: Omit<Proprietaire, 'id' | 'code' | 'archive' | 'dateCreation'>) => {
    const nextNum = globalState.proprietaires.length + 1;
    const code = `PROP-${nextNum.toString().padStart(4, '0')}`;
    const newProp: Proprietaire = {
      ...prop,
      id: Date.now(),
      code,
      archive: false,
      dateCreation: new Date().toISOString().split('T')[0],
    };
    globalState.proprietaires = [...globalState.proprietaires, newProp];
    logAction('Création propriétaire', 'Proprietaire', newProp.id, `Ajout de ${newProp.prenom || ''} ${newProp.nom} (${code})`);
    notify();
    return newProp;
  };

  const updateProprietaire = (id: number, modifs: Partial<Proprietaire>) => {
    globalState.proprietaires = globalState.proprietaires.map((p) =>
      p.id === id ? { ...p, ...modifs } : p
    );
    logAction('Modification propriétaire', 'Proprietaire', id, `Mise à jour des coordonnées`);
    notify();
  };

  const archiveProprietaire = (id: number) => {
    globalState.proprietaires = globalState.proprietaires.map((p) =>
      p.id === id ? { ...p, archive: true } : p
    );
    logAction('Archivage propriétaire', 'Proprietaire', id, `Archivage logique`);
    notify();
  };

  const addMandat = (mandat: Omit<Mandat, 'id' | 'actif'>) => {
    const newMandat: Mandat = {
      ...mandat,
      id: Date.now(),
      actif: true,
    };
    globalState.mandats = [...globalState.mandats, newMandat];
    logAction('Enregistrement mandat', 'Mandat', newMandat.id, `Taux ${newMandat.tauxCommission}% sur propriété ID ${newMandat.proprieteId}`);
    notify();
    return newMandat;
  };

  const addPropriete = (prop: Omit<Propriete, 'id' | 'code' | 'archive'>) => {
    const nextNum = globalState.proprietes.length + 1;
    const code = `BIEN-${nextNum.toString().padStart(4, '0')}`;
    const newProp: Propriete = {
      ...prop,
      id: Date.now(),
      code,
      archive: false,
    };
    globalState.proprietes = [...globalState.proprietes, newProp];
    logAction('Création propriété', 'Propriete', newProp.id, `Création ${newProp.nom} (${newProp.localite})`);
    notify();
    return newProp;
  };

  const addLogement = (log: Omit<Logement, 'id' | 'code'>) => {
    const newLog: Logement = {
      ...log,
      id: Date.now(),
      code: log.designation,
    };
    globalState.logements = [...globalState.logements, newLog];
    logAction('Création logement', 'Logement', newLog.id, `Logement ${newLog.designation} loyer ${newLog.loyerMensuel} FCFA`);
    notify();
    return newLog;
  };

  const creerProprieteAvecLogements = async (donnees: NouvelleProprieteInput) => {
    const result = await creerProprieteAvecLogementsService({
      donnees,
      proprietaires: globalState.proprietaires,
      proprietes: globalState.proprietes,
      logements: globalState.logements,
      utilisateurId: globalState.currentUser?.id ?? 1,
      utilisateurNom: globalState.currentUser
        ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
        : 'Système',
      dateHeure: new Date().toISOString(),
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    globalState.proprietes = [...globalState.proprietes, result.propriete];
    globalState.logements = [...globalState.logements, ...result.logements];
    globalState.journal = [result.journal, ...globalState.journal];
    notify();
    return {
      success: true as const,
      propriete: result.propriete,
      logements: result.logements,
    };
  };

  const modifierProprieteAvecLogements = async (
    proprieteId: number,
    donnees: ModificationProprieteInput
  ) => {
    const result = await modifierProprieteAvecLogementsService({
      proprieteId,
      donnees,
      proprietaires: globalState.proprietaires,
      proprietes: globalState.proprietes,
      logements: globalState.logements,
      baux: globalState.baux,
      utilisateurId: globalState.currentUser?.id ?? 1,
      utilisateurNom: globalState.currentUser
        ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
        : 'Système',
      dateHeure: new Date().toISOString(),
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    globalState.proprietes = globalState.proprietes.map((propriete) =>
      propriete.id === proprieteId ? result.propriete : propriete
    );
    globalState.logements = [
      ...globalState.logements.filter((logement) => logement.proprieteId !== proprieteId),
      ...result.logements,
    ];
    globalState.journal = [result.journal, ...globalState.journal];
    notify();
    return {
      success: true as const,
      propriete: result.propriete,
      logements: result.logements,
    };
  };

  const addLocataire = (loc: Omit<Locataire, 'id' | 'code' | 'dateCreation'>) => {
    const nextNum = globalState.locataires.length + 1;
    const code = `LOC-${nextNum.toString().padStart(4, '0')}`;
    const newLoc: Locataire = {
      ...loc,
      id: Date.now(),
      code,
      dateCreation: new Date().toISOString().split('T')[0],
    };
    globalState.locataires = [...globalState.locataires, newLoc];
    logAction('Création locataire', 'Locataire', newLoc.id, `Ajout locataire ${newLoc.prenom} ${newLoc.nom} (${code})`);
    notify();
    return newLoc;
  };

  const updateLocataire = (id: number, modifs: Partial<Locataire>) => {
    globalState.locataires = globalState.locataires.map((l) =>
      l.id === id ? { ...l, ...modifs } : l
    );
    logAction('Modification locataire', 'Locataire', id, `Mise à jour fiche locataire`);
    notify();
  };

  const buildLifecycleSnapshot = (): UnitLifecycleSnapshot => ({
    logements: globalState.logements,
    proprietes: globalState.proprietes,
    locataires: globalState.locataires,
    candidats: globalState.candidats,
    baux: globalState.baux,
    echeances: globalState.echeances,
    cautions: globalState.cautions,
    paiements: globalState.paiements,
    quittances: globalState.quittances,
    affectations: globalState.affectations,
    avances: globalState.avances,
    fraisEntrees: globalState.fraisEntrees,
    travaux: globalState.travaux,
    moisClotures: globalState.moisClotures,
    journal: globalState.journal,
    prochainNumeroQuittance: globalState.config.prochainNumeroQuittance,
    dateReference: globalState.config.dateReferenceSimulation,
  });

  const applyLifecycleSnapshot = (next: UnitLifecycleSnapshot) => {
    globalState.logements = next.logements;
    globalState.locataires = next.locataires;
    globalState.candidats = next.candidats;
    globalState.baux = next.baux;
    globalState.echeances = next.echeances;
    globalState.cautions = next.cautions;
    globalState.paiements = next.paiements;
    globalState.quittances = next.quittances;
    globalState.affectations = next.affectations;
    globalState.avances = next.avances;
    globalState.fraisEntrees = next.fraisEntrees;
    globalState.journal = next.journal;
    globalState.config = {
      ...globalState.config,
      prochainNumeroQuittance: next.prochainNumeroQuittance,
    };
  };

  const attribuerLogement = (
    input: Omit<AttribuerLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = globalState.currentUser?.id ?? 1;
    const utilisateurNom = globalState.currentUser
      ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
      : 'Système';
    const result = attribuerLogementAtomic(buildLifecycleSnapshot(), {
      ...input,
      utilisateurId,
      utilisateurNom,
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    applyLifecycleSnapshot(result.snapshot);
    notify();
    return {
      success: true as const,
      bail: result.bail,
      logement: result.logement,
      locataire: result.locataire,
      candidat: result.candidat,
      echeances: result.echeances,
      caution: result.caution,
      paiements: result.paiements,
      quittances: result.quittances,
    };
  };

  const libererLogement = (
    input: Omit<LibererLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = globalState.currentUser?.id ?? 1;
    const utilisateurNom = globalState.currentUser
      ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
      : 'Système';
    const result = libererLogementAtomic(buildLifecycleSnapshot(), {
      ...input,
      utilisateurId,
      utilisateurNom,
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    applyLifecycleSnapshot(result.snapshot);
    notify();
    return {
      success: true as const,
      bail: result.bail,
      logement: result.logement,
      caution: result.caution,
      montantRestitue: result.montantRestitue,
      travauxDeduits: result.travauxDeduits,
      travauxRemiseEnEtat: result.travauxRemiseEnEtat,
      impayesSortie: result.impayesSortie,
      alerteImpayes: result.alerteImpayes,
    };
  };

  const addBail = (
    payload: LeaseCreatePayload | Omit<Bail, 'id' | 'statut' | 'dateCreation'>
  ) => {
    const bailData = 'bail' in payload ? payload.bail : payload;
    const result = attribuerLogement({
      logementId: bailData.logementId,
      locataireId: bailData.locataireId,
      bail: {
        dateEntree: bailData.dateEntree,
        dateSortie: bailData.dateSortie,
        loyerConvenu: bailData.loyerConvenu,
        moisCaution: bailData.moisCaution,
        montantCaution: bailData.montantCaution,
        moisAvance: bailData.moisAvance,
        montantAvance: bailData.montantAvance,
        fraisEntree: bailData.fraisEntree,
      },
      modeVersementEntree: 'bail' in payload ? payload.modeVersementEntree : undefined,
      motifsQuittancesEntree:
        'bail' in payload ? payload.motifsQuittancesEntree : undefined,
      fraisEntreeSplit: 'bail' in payload ? payload.fraisEntreeSplit : undefined,
    });
    if (!result.success) {
      throw new Error(result.message);
    }
    return result.bail;
  };

  const ensureMonthOpen = (mois?: number, annee?: number) => {
    const [yDef, mDef] = globalState.config.dateReferenceSimulation.split('-').map(Number);
    const m = mois ?? mDef;
    const y = annee ?? yDef;
    const nextId = globalState.echeances.reduce((mx, e) => Math.max(mx, e.id), 0) + 1;
    const res = ensureEcheancesForMonth(globalState.baux, globalState.echeances, m, y, nextId);
    if (res.added > 0) {
      globalState.echeances = res.echeances;
      logAction('Ouverture de mois', 'Echeance', 0, `${res.added} échéance(s) ${m}/${y}`);
      notify();
    }
    return res.added;
  };

  const addUser = (user: Omit<Utilisateur, 'id' | 'echecsConnexion' | 'bloque' | 'actif'>) => {
    const newUser: Utilisateur = {
      ...user,
      id: Date.now(),
      actif: true,
      echecsConnexion: 0,
      bloque: false,
    };
    globalState.utilisateurs = [...globalState.utilisateurs, newUser];
    logAction('Création utilisateur', 'Utilisateur', newUser.id, `Compte ${newUser.identifiant} (${newUser.role.nom})`);
    notify();
    return newUser;
  };

  const updateUser = (id: number, modifs: Partial<Utilisateur>) => {
    const target = globalState.utilisateurs.find((u) => u.id === id);
    if (target?.role.protege && modifs.actif === false) {
      throw new Error('Le compte directrice est protégé et ne peut pas être désactivé.');
    }
    globalState.utilisateurs = globalState.utilisateurs.map((u) =>
      u.id === id ? { ...u, ...modifs } : u
    );
    logAction('Modification utilisateur', 'Utilisateur', id, `Mise à jour profil`);
    notify();
  };

  const updateUserPropertiesScope = (userId: number, proprietesAutorisees: number[]) => {
    globalState.utilisateurs = globalState.utilisateurs.map((u) =>
      u.id === userId ? { ...u, proprietesAutorisees } : u
    );
    logAction('Restriction périmètre', 'Utilisateur', userId, `${proprietesAutorisees.length} propriétés affectées`);
    notify();
  };

  const resetToDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    globalState = createDefaultState();
    notify();
  };

  const updateConfig = (partial: Partial<ConfigurationApp>) => {
    globalState.config = {
      ...globalState.config,
      ...partial,
      theme: normalizeTheme(partial.theme ?? globalState.config.theme),
    };
    logAction(
      'Mise à jour paramètres',
      'Configuration',
      0,
      `Thème · ${globalState.config.theme}`
    );
    notify();
  };

  const toPaymentSnapshot = () => ({
    echeances: globalState.echeances,
    paiements: globalState.paiements,
    quittances: globalState.quittances,
    affectations: globalState.affectations,
    avances: globalState.avances,
    baux: globalState.baux,
    locataires: globalState.locataires,
    logements: globalState.logements,
    proprietes: globalState.proprietes,
    prochainNumeroQuittance: globalState.config.prochainNumeroQuittance,
    journal: globalState.journal,
  });

  const applyPaymentSnapshot = (
    snap: ReturnType<typeof toPaymentSnapshot> & {
      prochainNumeroQuittance: number;
    }
  ) => {
    globalState.echeances = snap.echeances;
    globalState.paiements = snap.paiements;
    globalState.quittances = snap.quittances;
    globalState.affectations = snap.affectations;
    globalState.avances = snap.avances;
    globalState.journal = snap.journal;
    globalState.config = {
      ...globalState.config,
      prochainNumeroQuittance: snap.prochainNumeroQuittance,
    };
  };

  const enregistrerPaiement = (
    input: Omit<PaymentInput, 'utilisateurSaisieId'> & { utilisateurSaisieId?: number }
  ): { success: boolean; message?: string; quittanceId?: number; numero?: string } => {
    if (isMonthClosed(globalState.moisClotures, input.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const result = commitPaymentAtomic(toPaymentSnapshot(), {
      ...input,
      utilisateurSaisieId:
        input.utilisateurSaisieId ?? globalState.currentUser?.id ?? 1,
    });
    if (!result.ok) {
      return { success: false, message: result.error };
    }
    const userName = globalState.currentUser
      ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
      : 'Système';
    result.snapshot.journal = result.snapshot.journal.map((j, i) =>
      i === 0 ? { ...j, utilisateurNom: userName } : j
    );
    applyPaymentSnapshot(result.snapshot);

    // Auto-clôture de dossier impayé si dette soldée (Point B)
    globalState.dossiersImpayes = cloturerDossiersRegles(
      globalState.dossiersImpayes,
      globalState.echeances,
      globalState.baux,
      input.locataireId,
      input.datePaiement
    );
    notify();
    return {
      success: true,
      quittanceId: result.quittance.id,
      numero: result.numeroFormate,
    };
  };

  const annulerPaiement = (
    paiementId: number,
    motif: string
  ): { success: boolean; message?: string } => {
    const paiement = globalState.paiements.find((item) => item.id === paiementId);
    if (paiement && isMonthClosed(globalState.moisClotures, paiement.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const result = cancelPaymentAtomic(
      toPaymentSnapshot(),
      paiementId,
      motif,
      globalState.currentUser?.id ?? 1
    );
    if (!result.ok) {
      return { success: false, message: result.error };
    }
    applyPaymentSnapshot(result.snapshot);
    notify();
    return { success: true };
  };

  const annulerQuittance = (
    quittanceId: number,
    motif: string
  ): { success: boolean; message?: string } => {
    const res = cancelQuittance(globalState.quittances, quittanceId, motif);
    if (!res.ok) return { success: false, message: res.error };
    globalState.quittances = res.quittances;
    logAction('Annulation quittance', 'Quittance', quittanceId, motif);
    notify();
    return { success: true };
  };

  const genererDuplicataQuittance = (quittanceId: number) => {
    globalState.quittances = globalState.quittances.map((q) =>
      q.id === quittanceId ? markQuittanceDuplicata(q) : q
    );
    logAction('Duplicata quittance', 'Quittance', quittanceId, 'Marquage duplicata');
    notify();
  };

  const restituerCaution = (
    cautionId: number
  ): { success: boolean; message?: string; montantRestitue?: number } => {
    const caution = globalState.cautions.find((c) => c.id === cautionId);
    if (!caution || caution.statut !== 'ACTIVE') {
      return { success: false, message: 'Caution introuvable ou déjà restituée.' };
    }
    const travaux = travauxImputesSurCaution(globalState.travaux, caution.bailId);
    const montantRestitue = calculerRestitutionCaution(caution.montantVerse, travaux);
    globalState.cautions = globalState.cautions.map((c) =>
      c.id === cautionId
        ? {
            ...c,
            montantTravauxDeduits: travaux,
            montantRestitue,
            dateRestitution: globalState.config.dateReferenceSimulation,
            statut:
              travaux > 0 && montantRestitue < c.montantVerse
                ? ('RESTITUEE_PARTIELLEMENT' as const)
                : ('RESTITUEE' as const),
          }
        : c
    );
    logAction(
      'Restitution caution',
      'Caution',
      cautionId,
      `Restitué ${montantRestitue} FCFA (travaux ${travaux} FCFA)`
    );
    notify();
    return { success: true, montantRestitue };
  };

  const genererVersementsMois = (mois: number, annee: number) => {
    const dateRef = globalState.config.dateReferenceSimulation;
    let nextId = globalState.versements.reduce((m, v) => Math.max(m, v.id), 0) + 1;
    const isClosed = globalState.moisClotures.some((c) => c.mois === mois && c.annee === annee);
    let hasChanges = false;
    const updatedVersements = [...globalState.versements];

    for (const prop of globalState.proprietes.filter((p) => !p.archive)) {
      const owner = globalState.proprietaires.find((o) => o.id === prop.proprietaireId);
      if (!owner || owner.estRamiaGroup) continue;

      const existingIndex = updatedVersements.findIndex(
        (v) =>
          v.proprieteId === prop.id &&
          v.moisConcerne === mois &&
          v.anneeConcernee === annee
      );

      // Si le mois est clôturé ou que le versement a déjà été validé ('VERSE'), on le conserve figé
      if (existingIndex >= 0 && (isClosed || updatedVersements[existingIndex].statut === 'VERSE')) {
        continue;
      }

      const st = computeOwnerStatement({
        proprietaire: owner,
        propriete: prop,
        mois,
        annee,
        logements: globalState.logements,
        baux: globalState.baux,
        echeances: globalState.echeances,
        travaux: globalState.travaux,
        mandats: globalState.mandats,
        dateRef,
      });

      if (existingIndex >= 0) {
        // Mise à jour du versement A_VERSER existant avec les données réelles actuelles (loyers, frais, travaux)
        const prev = updatedVersements[existingIndex];
        if (
          prev.loyersEncaisses !== st.loyersEncaisses ||
          prev.fraisAgence !== st.fraisAgence ||
          prev.montantTravaux !== st.montantTravaux ||
          prev.montantAVerser !== st.montantAVerser ||
          prev.tauxApplique !== st.tauxApplique
        ) {
          updatedVersements[existingIndex] = {
            ...prev,
            loyersEncaisses: st.loyersEncaisses,
            fraisAgence: st.fraisAgence,
            montantTravaux: st.montantTravaux,
            montantAVerser: st.montantAVerser,
            tauxApplique: st.tauxApplique,
          };
          hasChanges = true;
        }
      } else {
        const v = statementToVersement(st, nextId++);
        if (v) {
          updatedVersements.push(v);
          hasChanges = true;
        }
      }
    }

    if (hasChanges) {
      globalState.versements = updatedVersements;
      logAction('Génération versements', 'Versement', 0, `Calcul dynamique · ${mois}/${annee}`);
      notify();
    }
    return updatedVersements.filter(
      (v) => v.moisConcerne === mois && v.anneeConcernee === annee
    );
  };

  const validerVersement = (
    versementId: number,
    data: { dateVersement: string; mode: ModePaiement | 'VIREMENT' | 'CHEQUE'; reference?: string }
  ): { success: boolean; message?: string } => {
    const result = validerVersementAutorise(
      globalState.versements,
      versementId,
      data,
      globalState.currentUser?.role.nom,
      globalState.currentUser?.id
    );
    if (!result.ok) return { success: false, message: result.error };
    globalState.versements = result.versements;
    logAction('Versement validé', 'Versement', versementId, `${data.mode} · ${data.dateVersement}`);
    notify();
    return { success: true };
  };

  const addTravaux = (
    data: Omit<Travaux, 'id'>
  ): { success: boolean; message?: string; travaux?: Travaux } => {
    const validation = validateWorkAllocation(data, globalState.baux);
    if (!validation.ok) return { success: false, message: validation.error };
    if (isMonthClosed(globalState.moisClotures, data.date)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    if (!data.accordProprietaire) {
      return {
        success: false,
        message:
          'Accord du propriétaire requis. Seuil monétaire non défini dans le CDC — à confirmer.',
      };
    }
    const t: Travaux = {
      ...data,
      id: globalState.travaux.reduce((m, x) => Math.max(m, x.id), 0) + 1,
      montant: Math.round(data.montant),
    };
    globalState.travaux = [...globalState.travaux, t];
    logAction('Enregistrement travaux', 'Travaux', t.id, `${t.description} · ${t.montant} FCFA`);
    notify();
    return { success: true, travaux: t };
  };

  const cloturerMois = (mois: number, annee: number): { success: boolean; message?: string } => {
    if (globalState.moisClotures.some((c) => c.mois === mois && c.annee === annee)) {
      return { success: false, message: 'Mois déjà clôturé.' };
    }
    const totauxFiges = calculateFrozenMonthTotals(globalState.echeances, mois, annee);
    globalState.moisClotures = [
      ...globalState.moisClotures,
      {
        mois,
        annee,
        dateCloture: globalState.config.dateReferenceSimulation,
        utilisateurId: globalState.currentUser?.id ?? 1,
        totauxFiges,
      },
    ];
    genererVersementsMois(mois, annee);
    logAction(
      'Clôture de mois',
      'Mois',
      0,
      `${mois}/${annee} · attendu ${totauxFiges.attendu} · encaissé ${totauxFiges.encaisse}`
    );
    notify();
    return { success: true };
  };

  const corrigerMoisCloture = (
    mois: number,
    annee: number,
    motif: string,
    totaux: FrozenMonthTotals
  ): { success: boolean; message?: string } => {
    const index = globalState.moisClotures.findIndex(
      (closure) => closure.mois === mois && closure.annee === annee
    );
    const result = correctFrozenMonthTotals(
      globalState.moisClotures[index],
      totaux,
      motif,
      globalState.currentUser?.role.nom
    );
    if (!result.ok) return { success: false, message: result.error };
    globalState.moisClotures = globalState.moisClotures.map((closure, currentIndex) =>
      currentIndex === index ? result.closure : closure
    );
    logAction('Correction mois clôturé', 'Mois', 0, result.auditDetails);
    notify();
    return { success: true };
  };


  const ouvrirDossierImpaye = (data: {
    bailId: number;
    locataireId: number;
    montantDu: number;
    responsableId?: number;
    commentaire?: string;
  }): { success: boolean; message?: string; dossierId?: number } => {
    const dateOuverture = globalState.config.dateReferenceSimulation;
    const montantEligible = montantEligiblePourDossier(
      globalState.echeances,
      data.bailId,
      dateOuverture,
      globalState.config.toleranceRetardJours
    );
    if (montantEligible <= 0) {
      return {
        success: false,
        message: 'Aucune échéance ne dépasse actuellement la tolérance paramétrée.',
      };
    }
    const nextId =
      globalState.dossiersImpayes.reduce((m, d) => Math.max(m, d.id), 0) + 1;
    const respId = data.responsableId ?? globalState.currentUser?.id ?? 1;
    const nextEtapeId =
      globalState.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const result = ouvrirDossier(globalState.dossiersImpayes, {
      bailId: data.bailId,
      locataireId: data.locataireId,
      montantDu: montantEligible,
      date: dateOuverture,
      responsableId: respId,
      commentaire: data.commentaire,
      dossierId: nextId,
      etapeId: nextEtapeId,
    });
    if (!result.ok) return { success: false, message: result.error };
    globalState.dossiersImpayes = [...globalState.dossiersImpayes, result.dossier];
    globalState.etapesImpayes = [...globalState.etapesImpayes, result.premiereEtape];

    logAction('Ouverture dossier impayé', 'DossierImpaye', nextId, `Bail #${data.bailId} · Montant: ${montantEligible} FCFA`);
    notify();
    return { success: true, dossierId: nextId };
  };

  const avancerEtapeImpaye = (
    dossierId: number,
    data: {
      etape: EtapeImpaye;
      document?: string;
      frais?: number;
      commentaire?: string;
      responsableId?: number;
    }
  ): { success: boolean; message?: string } => {
    if ((data.etape === 'SOMMATION' || data.etape === 'HUISSIER') && globalState.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Seule la directrice est habilitée à valider une Sommation ou transmission à l’Huissier.' };
    }

    const respId = data.responsableId ?? globalState.currentUser?.id ?? 1;
    const dateActe = globalState.config.dateReferenceSimulation;
    const frais = Number(data.frais) || 0;

    const nextEtapeId =
      globalState.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const result = avancerDossier(
      globalState.dossiersImpayes,
      globalState.etapesImpayes,
      {
        dossierId,
        etape: data.etape,
        date: dateActe,
        responsableId: respId,
        document: data.document,
        frais,
        commentaire: data.commentaire,
        etapeId: nextEtapeId,
      }
    );
    if (!result.ok) return { success: false, message: result.error };
    globalState.dossiersImpayes = result.dossiers;
    globalState.etapesImpayes = result.historique;

    logAction('Étape procédure impayé', 'DossierImpaye', dossierId, `Passage à l'étape ${data.etape} · Frais: ${frais} FCFA`);
    notify();
    return { success: true };
  };

  const cloturerDossierImpaye = (
    dossierId: number,
    data: { issue: IssueImpaye; commentaire?: string }
  ): { success: boolean; message?: string } => {
    const dateCloture = globalState.config.dateReferenceSimulation;
    const result = cloturerDossier(
      globalState.dossiersImpayes,
      dossierId,
      data.issue,
      dateCloture,
      data.commentaire
    );
    if (!result.ok) return { success: false, message: result.error };
    globalState.dossiersImpayes = result.dossiers;

    logAction('Clôture dossier impayé', 'DossierImpaye', dossierId, `Issue: ${data.issue} · ${data.commentaire || ''}`);
    notify();
    return { success: true };
  };

  const appliquerImportExcel = (
    batchId: string,
    fichierNom: string,
    rows: LigneExcelBrute[],
    resolutions: Record<string, string>
  ): { success: boolean; message?: string } => {
    if (globalState.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Action strictement réservée à la directrice.' };
    }

    let nextLogId = globalState.logements.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    let nextLocId = globalState.locataires.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    let nextBailId = globalState.baux.reduce((m, b) => Math.max(m, b.id), 0) + 1;

    const newLocataires: Locataire[] = [];
    const newLogements: Logement[] = [];
    const newBaux: Bail[] = [];

    const defaultProp = globalState.proprietes[0];

    rows.forEach((row, idx) => {
      const ligneNum = idx + 2;
      const nomLoc = String(row.Locataire || '').trim();
      if (!nomLoc) return;

      const loyer = Number(row.Loyer_Mensuel) || 50000;
      let caution = Number(row.Caution) || loyer * 2;
      const resCaution = resolutions[`anom-caution-${ligneNum}`];
      if (resCaution === 'CONVERTIR_2_MOIS') caution = loyer * 2;
      else if (resCaution === 'ZERO_NOTE') caution = 0;

      const locId = nextLocId++;
      const parts = nomLoc.split(' ');
      const prenom = parts.length > 1 ? parts[0] : '';
      const nom = parts.length > 1 ? parts.slice(1).join(' ') : nomLoc;

      newLocataires.push({
        id: locId,
        code: `LOC-${String(locId).padStart(4, '0')}`,
        prenom,
        nom,
        telephone: String(row.Telephone_Locataire || '+225 07 00 00 00'),
        typeIdentite: 'CNI',
        numeroIdentite: `CNI-${String(locId).padStart(6, '0')}`,
        profession: 'Salarié',
        dateCreation: globalState.config.dateReferenceSimulation,
      });

      const logId = nextLogId++;
      newLogements.push({
        id: logId,
        proprieteId: defaultProp?.id ?? 1,
        code: `LOG-${String(logId).padStart(4, '0')}`,
        designation: String(row.Logement || `Porte ${logId}`),
        type: '2 pièces',
        loyerMensuel: loyer,
        statut: 'OCCUPE',
      });

      const bailId = nextBailId++;
      newBaux.push({
        id: bailId,
        logementId: logId,
        locataireId: locId,
        dateEntree: globalState.config.dateReferenceSimulation,
        loyerConvenu: loyer,
        moisCaution: 2,
        montantCaution: caution,
        moisAvance: 2,
        montantAvance: loyer * 2,
        fraisEntree: loyer,
        statut: 'ACTIF',
        dateCreation: globalState.config.dateReferenceSimulation,
      });
    });

    const newBatch: ImportBatch = {
      id: batchId,
      date: globalState.config.dateReferenceSimulation,
      fichierNom,
      lignesImportees: rows.length,
      anomaliesTraitees: Object.keys(resolutions).length,
      utilisateurId: globalState.currentUser.id,
      statut: 'VALIDE',
      createdLocataireIds: newLocataires.map((l) => l.id),
      createdLogementIds: newLogements.map((l) => l.id),
      createdBailIds: newBaux.map((b) => b.id),
    };

    globalState.locataires = [...globalState.locataires, ...newLocataires];
    globalState.logements = [...globalState.logements, ...newLogements];
    globalState.baux = [...globalState.baux, ...newBaux];
    globalState.importBatches = [...globalState.importBatches, newBatch];

    logAction('Import Excel validé', 'ImportBatch', 0, `Lot ${batchId} · ${rows.length} lignes écrites`);
    notify();
    return { success: true };
  };

  const annulerImportExcel = (batchId: string): { success: boolean; message?: string } => {
    if (globalState.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Action strictement réservée à la directrice.' };
    }
    const batch = globalState.importBatches.find((b) => b.id === batchId && b.statut === 'VALIDE');
    if (!batch) {
      return { success: false, message: 'Lot d’import introuvable ou déjà annulé.' };
    }

    const rollback = annulerLotImport(
      batch,
      globalState.locataires,
      globalState.logements,
      globalState.baux
    );
    globalState.locataires = rollback.locataires;
    globalState.baux = rollback.baux;
    globalState.logements = synchroniserStatutLogements(rollback.logements, rollback.baux);
    globalState.importBatches = globalState.importBatches.map((b) =>
      b.id === batchId ? rollback.batch : b
    );

    logAction('Rollback Import Excel', 'ImportBatch', 0, `Lot ${batchId} annulé · enregistrements supprimés`);
    notify();
    return { success: true };
  };

  const ajouterCandidat = (
    data: Omit<
      Candidat,
      | 'id'
      | 'statutVisite'
      | 'transformeEnLocataire'
      | 'enregistreParId'
      | 'dateEnregistrement'
    >
  ): { success: boolean; message?: string; candidat?: Candidat } => {
    if (!verifierDroit(globalState.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    const logement = globalState.logements.find(
      (item) =>
        item.id === data.logementViseId &&
        getStatutLogementDerive(item, globalState.baux) === 'VACANT'
    );
    if (!logement) {
      return { success: false, message: 'Choisissez un logement actuellement vacant.' };
    }
    if (!estProprieteAutorisee(globalState.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Ce logement est hors de votre périmètre autorisé.' };
    }
    if (!data.nom.trim() || !data.prenom.trim() || !data.telephone.trim()) {
      return { success: false, message: 'Nom, prénom et téléphone sont obligatoires.' };
    }
    const candidat: Candidat = {
      ...data,
      nom: data.nom.trim(),
      prenom: data.prenom.trim(),
      telephone: data.telephone.trim(),
      id: globalState.candidats.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      statutVisite: 'PLANIFIEE',
      transformeEnLocataire: false,
      enregistreParId: globalState.currentUser?.id ?? 1,
      dateEnregistrement: globalState.config.dateReferenceSimulation,
    };
    globalState.candidats = [...globalState.candidats, candidat];
    logAction('Visite planifiée', 'Candidat', candidat.id, `${candidat.prenom} ${candidat.nom} · ${logement.designation}`);
    notify();
    return { success: true, candidat };
  };

  const modifierStatutVisite = (
    candidatId: number,
    statutVisite: StatutVisite
  ): { success: boolean; message?: string } => {
    if (!verifierDroit(globalState.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    const candidat = globalState.candidats.find((item) => item.id === candidatId);
    if (!candidat) return { success: false, message: 'Visite introuvable.' };
    const logement = globalState.logements.find((item) => item.id === candidat.logementViseId);
    if (!logement || !estProprieteAutorisee(globalState.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    if (candidat.transformeEnLocataire) {
      return { success: false, message: 'Cette visite a déjà été transformée en bail.' };
    }
    globalState.candidats = globalState.candidats.map((item) =>
      item.id === candidatId ? { ...item, statutVisite } : item
    );
    logAction('Statut visite modifié', 'Candidat', candidatId, statutVisite);
    notify();
    return { success: true };
  };

  const encaisserFraisVisite = (
    candidatId: number,
    montant: number,
    mode: 'ESPECES' | 'MOBILE_MONEY'
  ): { success: boolean; message?: string; encaissement?: EncaissementVisite } => {
    if (!verifierDroit(globalState.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    const candidat = globalState.candidats.find((item) => item.id === candidatId);
    const logement = candidat
      ? globalState.logements.find((item) => item.id === candidat.logementViseId)
      : undefined;
    if (!logement || !estProprieteAutorisee(globalState.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    const result = collecterFraisVisite({
      candidats: globalState.candidats,
      encaissements: globalState.encaissementsVisites,
      candidatId,
      montant,
      date: globalState.config.dateReferenceSimulation,
      mode,
      utilisateurId: globalState.currentUser?.id ?? 1,
    });
    if (!result.ok) return { success: false, message: result.error };
    globalState.candidats = result.candidats;
    globalState.encaissementsVisites = result.encaissements;
    logAction('Frais de visite encaissés', 'EncaissementVisite', result.encaissement.id, `${montant} FCFA · ${mode}`);
    notify();
    return { success: true, encaissement: result.encaissement };
  };

  const transformerCandidatEnLocataire = (
    candidatId: number
  ): { success: boolean; message?: string; locataire?: Locataire } => {
    if (!verifierDroit(globalState.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    const candidat = globalState.candidats.find((item) => item.id === candidatId);
    if (!candidat) return { success: false, message: 'Visite introuvable.' };
    if (candidat.statutVisite !== 'ACCEPTEE') {
      return { success: false, message: 'Un accord est requis avant de transformer le candidat.' };
    }
    const logement = globalState.logements.find((item) => item.id === candidat.logementViseId);
    if (!logement || !estProprieteAutorisee(globalState.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    if (!peutTransformerCandidat(candidat)) {
      return { success: false, message: 'Encaissez les frais de visite avant de créer le locataire.' };
    }
    if (candidat.locataireId) {
      const existant = globalState.locataires.find((item) => item.id === candidat.locataireId);
      return existant
        ? { success: true, locataire: existant }
        : { success: false, message: 'Le locataire lié à cette visite est introuvable.' };
    }
    const nextNum = globalState.locataires.length + 1;
    const result = creerLocataireDepuisCandidat(
      candidat,
      Date.now(),
      `LOC-${nextNum.toString().padStart(4, '0')}`,
      new Date().toISOString().split('T')[0]
    );
    if (!result.ok) return { success: false, message: result.error };
    const locataire = result.locataire;
    globalState.locataires = [...globalState.locataires, locataire];
    logAction('Création locataire', 'Locataire', locataire.id, `Ajout locataire ${locataire.prenom} ${locataire.nom} (${locataire.code})`);
    globalState.candidats = globalState.candidats.map((item) =>
      item.id === candidatId ? result.candidat : item
    );
    logAction('Candidat transformé en locataire', 'Candidat', candidatId, `${locataire.prenom} ${locataire.nom}`);
    notify();
    return { success: true, locataire };
  };

  const creerSauvegarde = async (): Promise<string> => {
    logAction('Sauvegarde manuelle', 'Sauvegarde', 0, 'Export complet de l’état local.');
    const photos = await obtenirToutesPhotos();
    return construireDocumentSauvegarde(globalState, photos);
  };

  const restaurerSauvegarde = async (
    contents: string
  ): Promise<{ success: boolean; message?: string }> => {
    const restoredResult = restaurerEtatSauvegarde(
      contents,
      {
        currentUser: globalState.currentUser,
        activeScreen: globalState.activeScreen,
      },
      new Date().toISOString()
    );
    if (!restoredResult.ok) return { success: false, message: restoredResult.error };
    if (typeof window === 'undefined') {
      return { success: false, message: 'La restauration locale est indisponible hors navigateur.' };
    }

    let photosActuelles: PhotoPropriete[] = [];
    try {
      photosActuelles = await obtenirToutesPhotos();
      await restaurerPhotos(restoredResult.photos);
    } catch (error) {
      await restaurerPhotos(photosActuelles).catch(() => undefined);
      return {
        success: false,
        message: error instanceof Error ? `Impossible de restaurer les photos : ${error.message}` : 'Impossible de restaurer les photos.',
      };
    }

    const restored = restoredResult.state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    } catch (error) {
      await restaurerPhotos(photosActuelles).catch(() => undefined);
      return {
        success: false,
        message: error instanceof Error ? `Impossible d’enregistrer la restauration : ${error.message}` : 'Impossible d’enregistrer la restauration.',
      };
    }
    globalState = restored;
    listeners.forEach((listener) => listener(globalState));
    return { success: true };
  };

  return {
    state,
    setActiveScreen,
    login,
    logout,
    lockSession,
    unlockSession,
    addProprietaire,
    updateProprietaire,
    archiveProprietaire,
    addMandat,
    addPropriete,
    addLogement,
    creerProprieteAvecLogements,
    modifierProprieteAvecLogements,
    addLocataire,
    updateLocataire,
    addBail,
    attribuerLogement,
    libererLogement,
    ensureMonthOpen,
    addUser,
    updateUser,
    updateUserPropertiesScope,
    resetToDemoData,
    updateConfig,
    enregistrerPaiement,
    annulerPaiement,
    annulerQuittance,
    genererDuplicataQuittance,
    restituerCaution,
    genererVersementsMois,
    validerVersement,
    addTravaux,
    cloturerMois,
    corrigerMoisCloture,
    ouvrirDossierImpaye,
    avancerEtapeImpaye,
    cloturerDossierImpaye,
    appliquerImportExcel,
    annulerImportExcel,
    ajouterCandidat,
    modifierStatutVisite,
    encaisserFraisVisite,
    transformerCandidatEnLocataire,
    creerSauvegarde,
    restaurerSauvegarde,
  };
}
