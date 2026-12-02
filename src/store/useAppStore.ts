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
  DroitFonction,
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
  accordProprietaireRequis,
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
  estMotDePasseHache,
  genererMotDePasseTemporaire,
  hasherMotDePasse,
  validerNouveauMotDePasse,
  verifierMotDePasse,
} from '@/services/passwordService';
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
  selectedWorkId?: number;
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

let motsDePasseLegacy = new Map<number, string>();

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
      const legacy = new Map<number, string>();
      const utilisateurs = parsedUsers.map((user) => {
        const role =
          roles.find((item) => item.id === user.role.id || item.nom === user.role.nom) ?? user.role;
        if (user.motDePasse && !estMotDePasseHache(user.motDePasse)) {
          legacy.set(user.id, user.motDePasse);
          return { ...user, role, motDePasse: '' };
        }
        return { ...user, role };
      });
      motsDePasseLegacy = legacy;
      const demoAgent = defaults.utilisateurs.find((user) => user.identifiant === 'agent.bonoua');
      if (demoAgent && !utilisateurs.some((user) => user.identifiant === demoAgent.identifiant)) {
        utilisateurs.push({
          ...demoAgent,
          role: roles.find((role) => role.nom === 'Agent') ?? demoAgent.role,
        });
      }
      const mergedLogements = parsed.logements ?? defaults.logements;
      const mergedBaux = parsed.baux ?? defaults.baux;
      const currentUser = parsed.currentUser
        ? utilisateurs.find((user) => user.id === parsed.currentUser.id) ?? null
        : null;
      const state: AppState = {
        ...defaults,
        ...parsed,
        config,
        roles,
        utilisateurs,
        logements: synchroniserStatutLogements(mergedLogements, mergedBaux),
        baux: mergedBaux,
        currentUser,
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
      if (legacy.size > 0) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
          console.warn('Impossible de persister la migration des mots de passe.');
        }
      }
      return state;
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

async function migrerMotsDePasseLegacy(): Promise<void> {
  const entrées = [...motsDePasseLegacy.entries()];
  motsDePasseLegacy = new Map();
  if (entrées.length === 0) return;
  let modifie = false;
  for (const [utilisateurId, motDePasse] of entrées) {
    const utilisateur = globalState.utilisateurs.find((item) => item.id === utilisateurId);
    if (!utilisateur) continue;
    try {
      utilisateur.motDePasse = await hasherMotDePasse(motDePasse);
      modifie = true;
    } catch (e) {
      console.error('Impossible de migrer un mot de passe existant :', e);
    }
  }
  if (modifie) notify();
}

const migrationMotsDePasse = migrerMotsDePasseLegacy();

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

  const setActiveScreen = (
    screen: string,
    params?: { propertyId?: number; tenantId?: number; workId?: number | null }
  ) => {
    globalState.activeScreen = screen;
    if (params?.propertyId) globalState.selectedPropertyId = params.propertyId;
    if (params?.tenantId) globalState.selectedTenantId = params.tenantId;
    if (params && 'workId' in params) globalState.selectedWorkId = params.workId ?? undefined;
    if (screen === 'rents' || screen === 'dashboard' || screen === 'disbursements') {
      const [y, m] = globalState.config.dateReferenceSimulation.split('-').map(Number);
      const nextId = globalState.echeances.reduce((mx, e) => Math.max(mx, e.id), 0) + 1;
      const res = ensureEcheancesForMonth(globalState.baux, globalState.echeances, m, y, nextId);
      if (res.added > 0) globalState.echeances = res.echeances;
    }
    notify();
  };

  const resolveLandingScreen = (user: Utilisateur): string => {
    const orderedScreens: [string, string][] = [
      ['dashboard', 'DASHBOARD'],
      ['owners', 'PROPRIETAIRES'],
      ['tenants', 'LOCATAIRES'],
      ['rents', 'PAIEMENTS'],
      ['disbursements', 'VERSEMENTS'],
      ['works', 'TRAVAUX'],
      ['arrears', 'IMPAYES'],
      ['vacancies', 'VACANTS'],
      ['reports', 'RAPPORTS'],
      ['administration', 'ADMINISTRATION'],
      ['settings', 'PARAMETRES'],
    ];
    if (user.role.nom === 'Agent' && verifierDroit(user, 'VACANTS', 'LECTURE')) {
      return 'vacancies';
    }
    const found = orderedScreens.find(([, perm]) => verifierDroit(user, perm, 'LECTURE'));
    return found ? found[0] : 'dashboard';
  };

  const login = async (
    identifiant: string,
    motDePasse: string
  ): Promise<{ success: boolean; message?: string; doitChangerMotDePasse?: boolean }> => {
    await migrationMotsDePasse;
    const normalizedId = identifiant.trim().toLowerCase();
    const user = globalState.utilisateurs.find((u) => u.identifiant.toLowerCase() === normalizedId);
    if (!user) {
      return { success: false, message: 'Identifiant ou mot de passe incorrect.' };
    }
    if (user.bloque) {
      return { success: false, message: 'Ce compte est bloqué suite à plusieurs échecs consécutifs. Veuillez contacter la directrice.' };
    }
    if (!user.actif) {
      return { success: false, message: 'Ce compte utilisateur a été désactivé.' };
    }
    if (!(await verifierMotDePasse(motDePasse, user.motDePasse))) {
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
      globalState.activeScreen = resolveLandingScreen(user);
    }
    logAction('Connexion réussie', 'Utilisateur', user.id, `Connexion de ${user.prenom} ${user.nom}`);
    notify();
    return { success: true, doitChangerMotDePasse: Boolean(user.doitChangerMotDePasse) };
  };

  const loginDemo = async (
    roleKey: 'directrice' | 'gestionnaire' | 'agent'
  ): Promise<{ success: boolean; message?: string; doitChangerMotDePasse?: boolean }> => {
    await migrationMotsDePasse;
    const demoIdentifiers: Record<'directrice' | 'gestionnaire' | 'agent', string> = {
      directrice: 'direction.demo',
      gestionnaire: 'gestionnaire.demo',
      agent: 'agent.bonoua',
    };
    const identifiant = demoIdentifiers[roleKey];
    const user = globalState.utilisateurs.find(
      (u) => u.identifiant.toLowerCase() === identifiant
    );
    if (!user) {
      return { success: false, message: 'Compte de démonstration introuvable.' };
    }
    if (user.bloque) {
      return {
        success: false,
        message: 'Ce compte de démonstration est bloqué. Contactez la directrice.',
      };
    }
    if (!user.actif) {
      return { success: false, message: 'Ce compte de démonstration est désactivé.' };
    }
    user.echecsConnexion = 0;
    user.derniereConnexion = new Date().toISOString();
    globalState.currentUser = user;
    globalState.isLocked = false;
    globalState.activeScreen = resolveLandingScreen(user);
    logAction('Connexion démonstration', 'Utilisateur', user.id, `Session démo (${user.role.nom})`);
    notify();
    return { success: true, doitChangerMotDePasse: Boolean(user.doitChangerMotDePasse) };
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

  const unlockSession = async (motDePasse: string): Promise<boolean> => {
    await migrationMotsDePasse;
    if (
      globalState.currentUser &&
      (await verifierMotDePasse(motDePasse, globalState.currentUser.motDePasse))
    ) {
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

  const verifierMotDePasseDirectrice = async (
    motDePasse: string
  ): Promise<{ ok: true } | { ok: false; message: string }> => {
    await migrationMotsDePasse;
    const currentUser = globalState.currentUser;
    if (
      !currentUser ||
      !(currentUser.role.protege || currentUser.role.nom === 'Administrateur')
    ) {
      return { ok: false, message: 'Cette action est réservée à la directrice.' };
    }
    if (!(await verifierMotDePasse(motDePasse, currentUser.motDePasse))) {
      return { ok: false, message: 'Mot de passe de la directrice incorrect.' };
    }
    return { ok: true };
  };

  const addUser = async (
    input: {
      identifiant: string;
      nom: string;
      prenom: string;
      role: Role;
      questionSecrete?: string;
      reponseSecrete?: string;
      proprietesAutorisees?: number[];
      droitsPersonnalises?: DroitFonction[];
    },
    motDePasseDirectrice: string
  ): Promise<
    | { success: true; user: Utilisateur; motDePasseTemporaire: string }
    | { success: false; message: string }
  > => {
    const auth = await verifierMotDePasseDirectrice(motDePasseDirectrice);
    if (!auth.ok) return { success: false, message: auth.message };
    if (input.role.protege || input.role.nom === 'Administrateur') {
      return { success: false, message: 'Le rôle Administrateur est réservé au compte de la directrice.' };
    }
    const identifiant = input.identifiant.trim().toLowerCase();
    if (!identifiant) {
      return { success: false, message: "L'identifiant est obligatoire." };
    }
    if (
      globalState.utilisateurs.some(
        (utilisateur) => utilisateur.identifiant.toLowerCase() === identifiant
      )
    ) {
      return { success: false, message: 'Cet identifiant est déjà utilisé.' };
    }
    const motDePasseTemporaire = genererMotDePasseTemporaire();
    const newUser: Utilisateur = {
      id: Date.now(),
      identifiant,
      nom: input.nom,
      prenom: input.prenom,
      role: input.role,
      questionSecrete: input.questionSecrete,
      reponseSecrete: input.reponseSecrete,
      proprietesAutorisees: input.proprietesAutorisees,
      droitsPersonnalises: input.droitsPersonnalises,
      motDePasse: await hasherMotDePasse(motDePasseTemporaire),
      doitChangerMotDePasse: true,
      actif: true,
      echecsConnexion: 0,
      bloque: false,
    };
    globalState.utilisateurs = [...globalState.utilisateurs, newUser];
    logAction('Création utilisateur', 'Utilisateur', newUser.id, `Compte ${newUser.identifiant} (${newUser.role.nom})`);
    notify();
    return { success: true, user: newUser, motDePasseTemporaire };
  };

  const updateUser = (id: number, modifs: Partial<Utilisateur>) => {
    const target = globalState.utilisateurs.find((u) => u.id === id);
    if (!target) return;
    if (modifs.role?.protege && !target.role.protege) {
      throw new Error('Le rôle Administrateur est réservé au compte protégé de la directrice.');
    }
    const modifications: Partial<Utilisateur> = { ...modifs };
    if (target.role.protege) {
      if (modifications.actif === false || modifications.bloque === true) {
        throw new Error('Le compte directrice est protégé et ne peut pas être désactivé.');
      }
      delete modifications.role;
      delete modifications.droitsPersonnalises;
      delete modifications.motDePasse;
      delete modifications.doitChangerMotDePasse;
      delete modifications.identifiant;
    }
    globalState.utilisateurs = globalState.utilisateurs.map((u) =>
      u.id === id ? { ...u, ...modifications } : u
    );
    if (globalState.currentUser?.id === id) {
      globalState.currentUser =
        globalState.utilisateurs.find((u) => u.id === id) ?? globalState.currentUser;
    }
    logAction('Modification utilisateur', 'Utilisateur', id, `Mise à jour profil`);
    notify();
  };

  const updateUserPropertiesScope = (userId: number, proprietesAutorisees: number[]) => {
    const target = globalState.utilisateurs.find((u) => u.id === userId);
    if (target?.role.protege) {
      throw new Error('Le périmètre du compte directrice est protégé.');
    }
    globalState.utilisateurs = globalState.utilisateurs.map((u) =>
      u.id === userId ? { ...u, proprietesAutorisees } : u
    );
    logAction('Restriction périmètre', 'Utilisateur', userId, `${proprietesAutorisees.length} propriétés affectées`);
    notify();
  };

  const reinitialiserMotDePasse = async (
    userId: number,
    motDePasseDirectrice: string
  ): Promise<
    | { success: true; motDePasseTemporaire: string }
    | { success: false; message: string }
  > => {
    const auth = await verifierMotDePasseDirectrice(motDePasseDirectrice);
    if (!auth.ok) return { success: false, message: auth.message };
    const target = globalState.utilisateurs.find((u) => u.id === userId);
    if (!target) return { success: false, message: 'Utilisateur introuvable.' };
    const motDePasseTemporaire = genererMotDePasseTemporaire();
    target.motDePasse = await hasherMotDePasse(motDePasseTemporaire);
    target.doitChangerMotDePasse = true;
    target.echecsConnexion = 0;
    target.bloque = false;
    if (globalState.currentUser?.id === target.id) {
      globalState.currentUser = target;
    }
    logAction('Réinitialisation mot de passe', 'Utilisateur', target.id, `Mot de passe temporaire généré pour ${target.identifiant}`);
    notify();
    return { success: true, motDePasseTemporaire };
  };

  const changerMotDePasse = async (
    utilisateurId: number,
    ancienMotDePasse: string,
    nouveauMotDePasse: string
  ): Promise<{ success: boolean; message?: string }> => {
    await migrationMotsDePasse;
    if (!globalState.currentUser || globalState.currentUser.id !== utilisateurId) {
      return { success: false, message: 'Vous ne pouvez modifier que votre propre mot de passe.' };
    }
    const utilisateur = globalState.utilisateurs.find((u) => u.id === utilisateurId);
    if (!utilisateur) return { success: false, message: 'Utilisateur introuvable.' };
    if (!(await verifierMotDePasse(ancienMotDePasse, utilisateur.motDePasse))) {
      return { success: false, message: 'Mot de passe actuel incorrect.' };
    }
    const validation = validerNouveauMotDePasse(nouveauMotDePasse, ancienMotDePasse);
    if (validation) return { success: false, message: validation };
    utilisateur.motDePasse = await hasherMotDePasse(nouveauMotDePasse);
    utilisateur.doitChangerMotDePasse = false;
    utilisateur.echecsConnexion = 0;
    utilisateur.bloque = false;
    globalState.currentUser = utilisateur;
    logAction('Changement mot de passe', 'Utilisateur', utilisateur.id, 'Mot de passe personnel modifié');
    notify();
    return { success: true };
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

  const controlerAccordTravaux = (data: Omit<Travaux, 'id'>): string | null => {
    const seuil = globalState.config.seuilAccordTravauxFCFA ?? 0;
    if (!accordProprietaireRequis(data.montant, seuil) || data.accordProprietaire) return null;
    return seuil > 0
      ? `Accord du propriétaire requis pour tout montant égal ou supérieur à ${seuil} FCFA.`
      : 'Accord du propriétaire requis pour tous les travaux.';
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
    const accordError = controlerAccordTravaux(data);
    if (accordError) return { success: false, message: accordError };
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

  const updateTravaux = (
    id: number,
    data: Omit<Travaux, 'id'>
  ): { success: boolean; message?: string; travaux?: Travaux } => {
    const existing = globalState.travaux.find((t) => t.id === id);
    if (!existing) return { success: false, message: 'Ordre de travail introuvable.' };
    const validation = validateWorkAllocation(data, globalState.baux);
    if (!validation.ok) return { success: false, message: validation.error };
    if (
      isMonthClosed(globalState.moisClotures, data.date) ||
      isMonthClosed(globalState.moisClotures, existing.date)
    ) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const accordError = controlerAccordTravaux(data);
    if (accordError) return { success: false, message: accordError };
    const updated: Travaux = {
      ...existing,
      ...data,
      id,
      montant: Math.round(data.montant),
    };
    globalState.travaux = globalState.travaux.map((t) => (t.id === id ? updated : t));
    logAction(
      'Modification travaux',
      'Travaux',
      updated.id,
      `${updated.description} · ${updated.montant} FCFA`
    );
    notify();
    return { success: true, travaux: updated };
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
    const legacy = new Map<number, string>();
    globalState.utilisateurs = globalState.utilisateurs.map((utilisateur) => {
      if (utilisateur.motDePasse && !estMotDePasseHache(utilisateur.motDePasse)) {
        legacy.set(utilisateur.id, utilisateur.motDePasse);
        return { ...utilisateur, motDePasse: '' };
      }
      return utilisateur;
    });
    if (globalState.currentUser) {
      globalState.currentUser =
        globalState.utilisateurs.find(
          (utilisateur) => utilisateur.id === globalState.currentUser!.id
        ) ?? null;
    }
    motsDePasseLegacy = legacy;
    if (legacy.size > 0) {
      await migrerMotsDePasseLegacy();
    }
    listeners.forEach((listener) => listener(globalState));
    return { success: true };
  };

  return {
    state,
    setActiveScreen,
    login,
    loginDemo,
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
    reinitialiserMotDePasse,
    changerMotDePasse,
    verifierMotDePasseDirectrice,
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
    updateTravaux,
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
