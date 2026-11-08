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
} from '@/data/seedData';
import { DEFAULT_CONFIG, normalizeTheme } from '@/config/appConfig';
import {
  cancelPaymentAtomic,
  cancelQuittance,
  commitPaymentAtomic,
  markQuittanceDuplicata,
  type PaymentInput,
} from '@/services/paymentService';
import { activateLease, ensureEcheancesForMonth } from '@/services/leaseService';
import {
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import { calculerRestitutionCaution } from '@/utils/financialCalculations';
import type { LeaseCreatePayload } from '@/services/leaseService';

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
      return {
        ...defaults,
        ...parsed,
        config,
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
    logements: SEED_LOGEMENTS,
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
      globalState.activeScreen = 'dashboard';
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

  const addBail = (
    payload: LeaseCreatePayload | Omit<Bail, 'id' | 'statut' | 'dateCreation'>
  ) => {
    const bailData = 'bail' in payload ? payload.bail : payload;
    const fraisSplit = 'bail' in payload ? payload.fraisEntreeSplit : undefined;
    const modeVersementEntree =
      'bail' in payload ? payload.modeVersementEntree : undefined;
    const motifsQuittancesEntree =
      'bail' in payload ? payload.motifsQuittancesEntree : undefined;
    const maxId = (arr: { id: number }[]) => arr.reduce((m, x) => Math.max(m, x.id), 0);

    const result = activateLease({
      bail: bailData,
      utilisateurId: globalState.currentUser?.id ?? 1,
      prochainNumeroQuittance: globalState.config.prochainNumeroQuittance,
      nextBailId: maxId(globalState.baux) + 1,
      nextEcheanceId: maxId(globalState.echeances) + 1,
      nextPaiementId: maxId(globalState.paiements) + 1,
      nextQuittanceId: maxId(globalState.quittances) + 1,
      nextCautionId: maxId(globalState.cautions) + 1,
      nextAffectationId: maxId(globalState.affectations) + 1,
      nextAvanceId: maxId(globalState.avances) + 1,
      nextFraisId: maxId(globalState.fraisEntrees) + 1,
      logements: globalState.logements,
      proprietes: globalState.proprietes,
      locataires: globalState.locataires,
      fraisEntreeSplit: fraisSplit,
      modeVersementEntree,
      motifsQuittancesEntree,
    });

    globalState.logements = globalState.logements.map((l) =>
      l.id === result.bail.logementId ? { ...l, statut: 'OCCUPE' } : l
    );
    globalState.baux = [...globalState.baux, result.bail];
    globalState.echeances = [...globalState.echeances, ...result.echeances];
    globalState.cautions = [...globalState.cautions, result.caution];
    globalState.paiements = [...globalState.paiements, ...result.paiements];
    globalState.quittances = [...globalState.quittances, ...result.quittances];
    globalState.affectations = [...globalState.affectations, ...result.affectations];
    globalState.avances = [...globalState.avances, ...result.avances];
    if (result.fraisEntree) {
      globalState.fraisEntrees = [...globalState.fraisEntrees, result.fraisEntree];
    }
    globalState.config = {
      ...globalState.config,
      prochainNumeroQuittance: result.prochainNumeroQuittance,
    };
    const userName = globalState.currentUser
      ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
      : 'Système';
    globalState.journal = [
      ...result.journal.map((j) => ({ ...j, utilisateurNom: userName })),
      ...globalState.journal,
    ];
    notify();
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
    const unpaidLeft = globalState.echeances.some((e) => {
      const b = globalState.baux.find((x) => x.id === e.bailId);
      return b?.locataireId === input.locataireId && (e.statut === 'IMPAYEE' || e.statut === 'PARTIELLE') && e.resteDu > 0;
    });
    if (!unpaidLeft) {
      globalState.dossiersImpayes = globalState.dossiersImpayes.map((d) =>
        d.locataireId === input.locataireId && !d.clos
          ? {
              ...d,
              clos: true,
              issue: 'REGLEMENT' as const,
              dateIssue: input.datePaiement,
              commentaireIssue: 'Dette intégralement soldée par le locataire avant issue',
            }
          : d
      );
    }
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
    cautionId: number,
    montantTravaux: number
  ): { success: boolean; message?: string; montantRestitue?: number } => {
    const caution = globalState.cautions.find((c) => c.id === cautionId);
    if (!caution || caution.statut !== 'ACTIVE') {
      return { success: false, message: 'Caution introuvable ou déjà restituée.' };
    }
    const travaux = Math.max(0, Math.round(montantTravaux));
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
    const created: Versement[] = [];
    for (const prop of globalState.proprietes.filter((p) => !p.archive)) {
      const owner = globalState.proprietaires.find((o) => o.id === prop.proprietaireId);
      if (!owner || owner.estRamiaGroup) continue;
      if (
        globalState.versements.some(
          (v) =>
            v.proprieteId === prop.id &&
            v.moisConcerne === mois &&
            v.anneeConcernee === annee
        )
      ) {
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
      const v = statementToVersement(st, nextId++);
      if (v) created.push(v);
    }
    if (created.length) {
      globalState.versements = [...globalState.versements, ...created];
      logAction('Génération versements', 'Versement', 0, `${created.length} · ${mois}/${annee}`);
      notify();
    }
    return created;
  };

  const validerVersement = (
    versementId: number,
    data: { dateVersement: string; mode: ModePaiement | 'VIREMENT' | 'CHEQUE'; reference?: string }
  ): { success: boolean; message?: string } => {
    if (globalState.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Réservé à la directrice.' };
    }
    const v = globalState.versements.find((x) => x.id === versementId);
    if (!v || v.statut === 'VERSE') {
      return { success: false, message: 'Versement introuvable ou déjà versé.' };
    }
    globalState.versements = globalState.versements.map((x) =>
      x.id === versementId
        ? {
            ...x,
            statut: 'VERSE' as const,
            dateVersement: data.dateVersement,
            mode: data.mode,
            reference: data.reference,
            valideParId: globalState.currentUser?.id,
          }
        : x
    );
    logAction('Versement validé', 'Versement', versementId, `${data.mode} · ${data.dateVersement}`);
    notify();
    return { success: true };
  };

  const addTravaux = (
    data: Omit<Travaux, 'id'>
  ): { success: boolean; message?: string; travaux?: Travaux } => {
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
    const echs = globalState.echeances.filter((e) => e.mois === mois && e.annee === annee);
    const totauxFiges = {
      attendu: echs.reduce((s, e) => s + e.montant, 0),
      encaisse: echs.reduce((s, e) => s + e.montantPaye, 0),
      reste: echs.reduce((s, e) => s + e.resteDu, 0),
    };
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
    motif: string
  ): { success: boolean; message?: string } => {
    if (!motif.trim()) return { success: false, message: 'Motif obligatoire.' };
    if (!globalState.moisClotures.some((c) => c.mois === mois && c.annee === annee)) {
      return { success: false, message: 'Mois non clôturé.' };
    }
    logAction('Correction mois clôturé', 'Mois', 0, `${mois}/${annee} · ${motif.trim()}`);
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
    const existing = globalState.dossiersImpayes.find(
      (d) => d.bailId === data.bailId && !d.clos
    );
    if (existing) {
      return { success: false, message: 'Un dossier d’impayé est déjà ouvert pour ce bail.' };
    }
    const nextId =
      globalState.dossiersImpayes.reduce((m, d) => Math.max(m, d.id), 0) + 1;
    const dateOuverture = globalState.config.dateReferenceSimulation;
    const respId = data.responsableId ?? globalState.currentUser?.id ?? 1;

    const nouveauDossier: DossierImpaye = {
      id: nextId,
      bailId: data.bailId,
      locataireId: data.locataireId,
      dateOuverture,
      montantDu: data.montantDu,
      etapeActuelle: 'RELANCE',
      fraisProcedure: 0,
      clos: false,
    };

    const nextEtapeId =
      globalState.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const premiereEtape: EtapeImpayeHistorique = {
      id: nextEtapeId,
      dossierId: nextId,
      etape: 'RELANCE',
      date: dateOuverture,
      responsableId: respId,
      commentaire: data.commentaire || 'Ouverture du dossier d’impayé suite dépassement tolérance.',
    };

    globalState.dossiersImpayes = [...globalState.dossiersImpayes, nouveauDossier];
    globalState.etapesImpayes = [...globalState.etapesImpayes, premiereEtape];

    logAction('Ouverture dossier impayé', 'DossierImpaye', nextId, `Bail #${data.bailId} · Montant: ${data.montantDu} FCFA`);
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
    const d = globalState.dossiersImpayes.find((x) => x.id === dossierId);
    if (!d || d.clos) {
      return { success: false, message: 'Dossier introuvable ou déjà clos.' };
    }

    if ((data.etape === 'SOMMATION' || data.etape === 'HUISSIER') && globalState.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Seule la directrice est habilitée à valider une Sommation ou transmission à l’Huissier.' };
    }

    const respId = data.responsableId ?? globalState.currentUser?.id ?? 1;
    const dateActe = globalState.config.dateReferenceSimulation;
    const frais = Number(data.frais) || 0;

    globalState.dossiersImpayes = globalState.dossiersImpayes.map((item) =>
      item.id === dossierId
        ? {
            ...item,
            etapeActuelle: data.etape,
            fraisProcedure: item.fraisProcedure + frais,
          }
        : item
    );

    const nextEtapeId =
      globalState.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const nouvelleEtape: EtapeImpayeHistorique = {
      id: nextEtapeId,
      dossierId,
      etape: data.etape,
      date: dateActe,
      document: data.document,
      responsableId: respId,
      commentaire: data.commentaire,
    };
    globalState.etapesImpayes = [...globalState.etapesImpayes, nouvelleEtape];

    logAction('Étape procédure impayé', 'DossierImpaye', dossierId, `Passage à l'étape ${data.etape} · Frais: ${frais} FCFA`);
    notify();
    return { success: true };
  };

  const cloturerDossierImpaye = (
    dossierId: number,
    data: { issue: IssueImpaye; commentaire?: string }
  ): { success: boolean; message?: string } => {
    const d = globalState.dossiersImpayes.find((x) => x.id === dossierId);
    if (!d || d.clos) {
      return { success: false, message: 'Dossier introuvable ou déjà clos.' };
    }
    const dateCloture = globalState.config.dateReferenceSimulation;

    globalState.dossiersImpayes = globalState.dossiersImpayes.map((item) =>
      item.id === dossierId
        ? {
            ...item,
            clos: true,
            issue: data.issue,
            dateIssue: dateCloture,
            commentaireIssue: data.commentaire,
          }
        : item
    );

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

    globalState.locataires = globalState.locataires.filter(
      (l) => !batch.createdLocataireIds.includes(l.id)
    );
    globalState.logements = globalState.logements.filter(
      (l) => !batch.createdLogementIds.includes(l.id)
    );
    globalState.baux = globalState.baux.filter(
      (b) => !batch.createdBailIds.includes(b.id)
    );

    globalState.importBatches = globalState.importBatches.map((b) =>
      b.id === batchId ? { ...b, statut: 'ANNULE_ROLLBACK' as const } : b
    );

    logAction('Rollback Import Excel', 'ImportBatch', 0, `Lot ${batchId} annulé · enregistrements supprimés`);
    notify();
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
    addLocataire,
    updateLocataire,
    addBail,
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
  };
}
