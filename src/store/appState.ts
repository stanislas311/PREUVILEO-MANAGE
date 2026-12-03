import type { Role, Utilisateur } from '@/types';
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
import { synchroniserStatutLogements } from '@/services/unitLifecycleService';
import { estMotDePasseHache } from '@/services/passwordService';
import type { AppState } from './appStateTypes';

/** v4 : activation bail + Lot 3 versements/travaux. */
export const STORAGE_KEY = 'preuvileo_state_v4';

let motsDePasseLegacy = new Map<number, string>();

export function getLegacyPasswords(): Map<number, string> {
  return motsDePasseLegacy;
}

export function setLegacyPasswords(passwords: Map<number, string>): void {
  motsDePasseLegacy = passwords;
}

export function takeLegacyPasswords(): Map<number, string> {
  const current = motsDePasseLegacy;
  motsDePasseLegacy = new Map();
  return current;
}

export function getInitialState(): AppState {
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

export function createDefaultState(): AppState {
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
