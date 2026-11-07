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
  Utilisateur,
  Role,
  JournalOperation,
  ConfigurationApp,
} from '@/types';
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
import { calculerRestitutionCaution } from '@/utils/financialCalculations';

/** v3 : Lot 2 — affectations, cautions, avances + seed cohérent. */
const STORAGE_KEY = 'preuvileo_state_v3';

export interface AppState {
  config: ConfigurationApp;
  currentUser: Utilisateur | null;
  isLocked: boolean;
  activeScreen: string; // 'dashboard' | 'owners' | 'properties' | 'tenants' | 'rents' | 'disbursements' | 'works' | 'arrears' | 'vacancies' | 'administration' | 'settings' | 'reports'
  selectedPropertyId?: number; // pour navigation vers détail propriété
  selectedTenantId?: number;   // pour navigation vers dossier locataire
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
  utilisateurs: Utilisateur[];
  roles: Role[];
  journal: JournalOperation[];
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
    utilisateurs: SEED_USERS,
    roles: SEED_ROLES,
    journal: [
      {
        id: 1,
        utilisateurId: 1,
        utilisateurNom: 'Mme Guei',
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

  const addBail = (bail: Omit<Bail, 'id' | 'statut' | 'dateCreation'>) => {
    const newBail: Bail = {
      ...bail,
      id: Date.now(),
      statut: 'ACTIF',
      dateCreation: new Date().toISOString().split('T')[0],
    };
    // Le logement devient occupé
    globalState.logements = globalState.logements.map((l) =>
      l.id === bail.logementId ? { ...l, statut: 'OCCUPE' } : l
    );
    globalState.baux = [...globalState.baux, newBail];
    logAction('Création bail', 'Bail', newBail.id, `Bail locataire ID ${newBail.locataireId} loyer ${newBail.loyerConvenu} FCFA`);
    notify();
    return newBail;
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
  };
}
