import type { ConfigurationApp, DroitFonction, Role, Utilisateur } from '@/types';
import { normalizeTheme } from '@/config/appConfig';
import {
  genererMotDePasseTemporaire,
  hasherMotDePasse,
  validerNouveauMotDePasse,
  verifierMotDePasse,
} from '@/services/passwordService';
import { verifierDroit } from '@/utils/permissions';
import { ensureEcheancesForMonth } from '@/services/leaseService';
import { STORAGE_KEY, createDefaultState } from '../appState';
import type { StoreContext } from '../storeContext';
import {
  clearApiSessionToken,
  getApiSessionToken,
  isApiConfigured,
} from '@/api/client';
import {
  changerMotDePasseApi,
  fermerSessionApi,
  ouvrirSessionApi,
  type ApiSessionUser,
} from '@/api/auth';
import { toast } from 'sonner';

function toUtilisateur(user: ApiSessionUser): Utilisateur {
  return {
    id: user.id,
    identifiant: user.identifiant,
    nom: user.nom,
    prenom: user.prenom,
    motDePasse: '',
    role: {
      id: user.role.id,
      nom: user.role.nom,
      protege: user.role.protege,
      droits: Object.entries(user.permissions).map(([fonction, niveau]) => ({ fonction, niveau })),
    },
    doitChangerMotDePasse: user.doitChangerMotDePasse,
    actif: true,
    echecsConnexion: 0,
    bloque: false,
  };
}

export function createAuthActions(
  ctx: StoreContext,
  migrationMotsDePasse: Promise<void>
) {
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

  const setActiveScreen = (
    screen: string,
    params?: { propertyId?: number; tenantId?: number; workId?: number | null }
  ) => {
    ctx.state.activeScreen = screen;
    if (params?.propertyId) ctx.state.selectedPropertyId = params.propertyId;
    if (params?.tenantId) ctx.state.selectedTenantId = params.tenantId;
    if (params && 'workId' in params) ctx.state.selectedWorkId = params.workId ?? undefined;
    if (screen === 'rents' || screen === 'dashboard' || screen === 'disbursements') {
      const [y, m] = ctx.state.config.dateReferenceSimulation.split('-').map(Number);
      const nextId = ctx.state.echeances.reduce((mx, e) => Math.max(mx, e.id), 0) + 1;
      const res = ensureEcheancesForMonth(
        ctx.state.baux,
        ctx.state.echeances,
        m,
        y,
        nextId
      );
      if (res.added > 0) ctx.state.echeances = res.echeances;
    }
    ctx.notify();
  };

  const login = async (
    identifiant: string,
    motDePasse: string
  ): Promise<{ success: boolean; message?: string; doitChangerMotDePasse?: boolean }> => {
    if (isApiConfigured()) {
      try {
        const apiUser = await ouvrirSessionApi(identifiant.trim(), motDePasse);
        const user = toUtilisateur(apiUser);
        ctx.state.currentUser = user;
        ctx.state.isLocked = false;
        ctx.state.activeScreen = resolveLandingScreen(user);
        ctx.notify();
        return { success: true, doitChangerMotDePasse: Boolean(user.doitChangerMotDePasse) };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La connexion API a échoué.',
        };
      }
    }

    await migrationMotsDePasse;
    const normalizedId = identifiant.trim().toLowerCase();
    const user = ctx.state.utilisateurs.find((u) => u.identifiant.toLowerCase() === normalizedId);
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
      if (user.echecsConnexion >= ctx.state.config.maxEchecsConnexion) {
        user.bloque = true;
        ctx.logAction('Compte bloqué', 'Utilisateur', user.id, `Blocage après ${user.echecsConnexion} tentatives.`);
        ctx.notify();
        return { success: false, message: `Compte bloqué après ${user.echecsConnexion} tentatives infructueuses.` };
      }
      ctx.notify();
      return { success: false, message: 'Identifiant ou mot de passe incorrect.' };
    }

    user.echecsConnexion = 0;
    user.derniereConnexion = new Date().toISOString();
    ctx.state.currentUser = user;
    ctx.state.isLocked = false;
    if (ctx.state.activeScreen === 'login') {
      ctx.state.activeScreen = resolveLandingScreen(user);
    }
    ctx.logAction('Connexion réussie', 'Utilisateur', user.id, `Connexion de ${user.prenom} ${user.nom}`);
    ctx.notify();
    return { success: true, doitChangerMotDePasse: Boolean(user.doitChangerMotDePasse) };
  };

  const loginDemo = async (
    roleKey: 'directrice' | 'gestionnaire' | 'agent'
  ): Promise<{ success: boolean; message?: string; doitChangerMotDePasse?: boolean }> => {
    if (isApiConfigured()) {
      return { success: false, message: 'La connexion de démonstration est désactivée en mode API.' };
    }
    await migrationMotsDePasse;
    const demoIdentifiers: Record<'directrice' | 'gestionnaire' | 'agent', string> = {
      directrice: 'direction.demo',
      gestionnaire: 'gestionnaire.demo',
      agent: 'agent.bonoua',
    };
    const identifiant = demoIdentifiers[roleKey];
    const user = ctx.state.utilisateurs.find(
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
    ctx.state.currentUser = user;
    ctx.state.isLocked = false;
    ctx.state.activeScreen = resolveLandingScreen(user);
    ctx.logAction('Connexion démonstration', 'Utilisateur', user.id, `Session démo (${user.role.nom})`);
    ctx.notify();
    return { success: true, doitChangerMotDePasse: Boolean(user.doitChangerMotDePasse) };
  };

  const logout = () => {
    if (isApiConfigured()) {
      const token = getApiSessionToken();
      clearApiSessionToken();
      ctx.state.currentUser = null;
      ctx.state.isLocked = false;
      ctx.state.activeScreen = 'login';
      ctx.notify();
      if (token) {
        void fermerSessionApi(token).catch((error: unknown) => {
          toast.error(error instanceof Error ? error.message : 'La déconnexion API a échoué.');
        });
      }
      return;
    }
    ctx.logAction('Déconnexion', 'Utilisateur', ctx.state.currentUser?.id || 0, 'Déconnexion manuelle');
    ctx.state.currentUser = null;
    ctx.state.activeScreen = 'login';
    ctx.notify();
  };

  const lockSession = () => {
    ctx.state.isLocked = true;
    ctx.notify();
  };

  const unlockSession = async (motDePasse: string): Promise<boolean> => {
    if (isApiConfigured()) {
      const currentUser = ctx.state.currentUser;
      if (!currentUser) return false;
      try {
        const apiUser = await ouvrirSessionApi(currentUser.identifiant, motDePasse);
        ctx.state.currentUser = toUtilisateur(apiUser);
        ctx.state.isLocked = false;
        ctx.notify();
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Le déverrouillage API a échoué.');
        return false;
      }
    }
    await migrationMotsDePasse;
    if (
      ctx.state.currentUser &&
      (await verifierMotDePasse(motDePasse, ctx.state.currentUser.motDePasse))
    ) {
      ctx.state.isLocked = false;
      ctx.notify();
      return true;
    }
    return false;
  };

  const verifierMotDePasseDirectrice = async (
    motDePasse: string
  ): Promise<{ ok: true } | { ok: false; message: string }> => {
    await migrationMotsDePasse;
    const currentUser = ctx.state.currentUser;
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
      ctx.state.utilisateurs.some(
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
    ctx.state.utilisateurs = [...ctx.state.utilisateurs, newUser];
    ctx.logAction('Création utilisateur', 'Utilisateur', newUser.id, `Compte ${newUser.identifiant} (${newUser.role.nom})`);
    ctx.notify();
    return { success: true, user: newUser, motDePasseTemporaire };
  };

  const updateUser = (id: number, modifs: Partial<Utilisateur>) => {
    const target = ctx.state.utilisateurs.find((u) => u.id === id);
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
    ctx.state.utilisateurs = ctx.state.utilisateurs.map((u) =>
      u.id === id ? { ...u, ...modifications } : u
    );
    if (ctx.state.currentUser?.id === id) {
      ctx.state.currentUser =
        ctx.state.utilisateurs.find((u) => u.id === id) ?? ctx.state.currentUser;
    }
    ctx.logAction('Modification utilisateur', 'Utilisateur', id, `Mise à jour profil`);
    ctx.notify();
  };

  const updateUserPropertiesScope = (userId: number, proprietesAutorisees: number[]) => {
    const target = ctx.state.utilisateurs.find((u) => u.id === userId);
    if (target?.role.protege) {
      throw new Error('Le périmètre du compte directrice est protégé.');
    }
    ctx.state.utilisateurs = ctx.state.utilisateurs.map((u) =>
      u.id === userId ? { ...u, proprietesAutorisees } : u
    );
    ctx.logAction('Restriction périmètre', 'Utilisateur', userId, `${proprietesAutorisees.length} propriétés affectées`);
    ctx.notify();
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
    const target = ctx.state.utilisateurs.find((u) => u.id === userId);
    if (!target) return { success: false, message: 'Utilisateur introuvable.' };
    const motDePasseTemporaire = genererMotDePasseTemporaire();
    target.motDePasse = await hasherMotDePasse(motDePasseTemporaire);
    target.doitChangerMotDePasse = true;
    target.echecsConnexion = 0;
    target.bloque = false;
    if (ctx.state.currentUser?.id === target.id) {
      ctx.state.currentUser = target;
    }
    ctx.logAction('Réinitialisation mot de passe', 'Utilisateur', target.id, `Mot de passe temporaire généré pour ${target.identifiant}`);
    ctx.notify();
    return { success: true, motDePasseTemporaire };
  };

  const changerMotDePasse = async (
    utilisateurId: number,
    ancienMotDePasse: string,
    nouveauMotDePasse: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (isApiConfigured()) {
      const currentUser = ctx.state.currentUser;
      if (!currentUser || currentUser.id !== utilisateurId) {
        return { success: false, message: 'Vous ne pouvez modifier que votre propre mot de passe.' };
      }
      const validation = validerNouveauMotDePasse(nouveauMotDePasse, ancienMotDePasse);
      if (validation) return { success: false, message: validation };
      try {
        await changerMotDePasseApi(ancienMotDePasse, nouveauMotDePasse);
        currentUser.doitChangerMotDePasse = false;
        currentUser.motDePasse = '';
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'Impossible de modifier le mot de passe via l’API.',
        };
      }
    }
    await migrationMotsDePasse;
    if (!ctx.state.currentUser || ctx.state.currentUser.id !== utilisateurId) {
      return { success: false, message: 'Vous ne pouvez modifier que votre propre mot de passe.' };
    }
    const utilisateur = ctx.state.utilisateurs.find((u) => u.id === utilisateurId);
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
    ctx.state.currentUser = utilisateur;
    ctx.logAction('Changement mot de passe', 'Utilisateur', utilisateur.id, 'Mot de passe personnel modifié');
    ctx.notify();
    return { success: true };
  };

  const resetToDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    ctx.state = createDefaultState();
    ctx.notify();
  };

  const updateConfig = (partial: Partial<ConfigurationApp>) => {
    ctx.state.config = {
      ...ctx.state.config,
      ...partial,
      theme: normalizeTheme(partial.theme ?? ctx.state.config.theme),
    };
    ctx.logAction(
      'Mise à jour paramètres',
      'Configuration',
      0,
      `Thème · ${ctx.state.config.theme}`
    );
    ctx.notify();
  };

  return {
    resolveLandingScreen,
    setActiveScreen,
    login,
    loginDemo,
    logout,
    lockSession,
    unlockSession,
    verifierMotDePasseDirectrice,
    addUser,
    updateUser,
    updateUserPropertiesScope,
    reinitialiserMotDePasse,
    changerMotDePasse,
    resetToDemoData,
    updateConfig,
  };
}
