import type { ConfigurationApp, Utilisateur } from '@/types';
import { normalizeTheme } from '@/config/appConfig';
import {
  validerNouveauMotDePasse,
} from '@/services/passwordService';
import { verifierDroit } from '@/utils/permissions';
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
import {
  chargerJournalApi,
  chargerRolesApi,
  chargerUtilisateursApi,
  creerUtilisateurApi,
  debloquerUtilisateurApi,
  modifierUtilisateurApi,
  reinitialiserMotDePasseApi,
  supprimerUtilisateurApi,
  type UtilisateurInput,
  type UtilisateurUpdate,
} from '@/api/admin';
import {
  chargerApparenceApi,
  chargerSettingsSnapshotApi,
  enregistrerSectionApi,
  sauvegarderApparenceApi,
  snapshotVersConfiguration,
} from '@/api/settings';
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

export function createAuthActions(ctx: StoreContext) {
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
          message: error instanceof Error ? error.message : 'Connexion impossible. Réessayez plus tard.',
        };
      }
    }

    return {
      success: false,
      message: 'Connexion au service impossible. Contactez l’administrateur.',
    };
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
        void fermerSessionApi(token).catch(() => {
          toast.error('La déconnexion a échoué.');
        });
      }
      return;
    }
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
        toast.error('Mot de passe incorrect.');
        return false;
      }
    }
    return false;
  };

  const verifierMotDePasseDirectrice = async (
    motDePasse: string
  ): Promise<{ ok: true } | { ok: false; message: string }> => {
    void motDePasse;
    const currentUser = ctx.state.currentUser;
    if (!isApiConfigured()) {
      return { ok: false, message: 'Cette action est indisponible pour le moment.' };
    }
    if (
      !currentUser ||
      !(currentUser.role.protege || currentUser.role.nom === 'Administrateur')
    ) {
      return { ok: false, message: 'Cette action est réservée à la directrice.' };
    }
    return { ok: false, message: 'La vérification du mot de passe administrateur est indisponible pour le moment.' };
  };

  const remplacerUtilisateur = (utilisateur: Utilisateur) => {
    ctx.state.utilisateurs = ctx.state.utilisateurs.map((item) =>
      item.id === utilisateur.id ? utilisateur : item
    );
  };

  const chargerAdministration = async (): Promise<void> => {
    if (!isApiConfigured()) return;
    const [utilisateurs, roles, journal] = await Promise.all([
      chargerUtilisateursApi(),
      chargerRolesApi(),
      chargerJournalApi(),
    ]);
    ctx.state.utilisateurs = utilisateurs;
    ctx.state.roles = roles;
    ctx.state.journal = journal;
    ctx.notify();
  };

  const addUser = async (
    input: UtilisateurInput,
    motDePasseDirectrice: string
  ): Promise<
    | { success: true; user: Utilisateur; motDePasseTemporaire: string }
    | { success: false; message: string }
  > => {
    if (!isApiConfigured()) {
      return { success: false, message: 'La création des utilisateurs est indisponible pour le moment.' };
    }
    try {
      const result = await creerUtilisateurApi(input, motDePasseDirectrice);
      ctx.state.utilisateurs = [...ctx.state.utilisateurs, result.utilisateur];
      ctx.notify();
      return {
        success: true,
        user: result.utilisateur,
        motDePasseTemporaire: result.motDePasseTemporaire,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'La création de l’utilisateur a échoué.',
      };
    }
  };

  const updateUser = async (
    id: number,
    modifs: UtilisateurUpdate
  ): Promise<{ success: boolean; message?: string; user?: Utilisateur }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'La modification des utilisateurs est indisponible pour le moment.' };
    }
    try {
      const utilisateur = await modifierUtilisateurApi(id, modifs);
      remplacerUtilisateur(utilisateur);
      ctx.notify();
      return { success: true, user: utilisateur };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'La modification de l’utilisateur a échoué.',
      };
    }
  };

  const updateUserPropertiesScope = async (
    userId: number,
    proprietesAutorisees: number[]
  ): Promise<{ success: boolean; message?: string; user?: Utilisateur }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'La modification des périmètres utilisateurs est indisponible pour le moment.' };
    }
    return updateUser(userId, { proprietesAutorisees });
  };

  const debloquerUtilisateur = async (
    userId: number
  ): Promise<{ success: boolean; message?: string; user?: Utilisateur }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'Le déblocage des utilisateurs est indisponible pour le moment.' };
    }
    try {
      const utilisateur = await debloquerUtilisateurApi(userId);
      remplacerUtilisateur(utilisateur);
      ctx.notify();
      return { success: true, user: utilisateur };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Le déblocage du compte a échoué.',
      };
    }
  };

  const reinitialiserMotDePasse = async (
    userId: number,
    motDePasseDirectrice: string
  ): Promise<
    | { success: true; motDePasseTemporaire: string }
    | { success: false; message: string }
  > => {
    if (!isApiConfigured()) {
      return { success: false, message: 'La réinitialisation de mot de passe est indisponible pour le moment.' };
    }
    try {
      const motDePasseTemporaire = await reinitialiserMotDePasseApi(
        userId,
        motDePasseDirectrice
      );
      return { success: true, motDePasseTemporaire };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'La réinitialisation a échoué.',
      };
    }
  };

  const supprimerUtilisateur = async (
    userId: number
  ): Promise<{ success: boolean; message?: string }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'La suppression des utilisateurs est indisponible pour le moment.' };
    }
    try {
      await supprimerUtilisateurApi(userId);
      ctx.state.utilisateurs = ctx.state.utilisateurs.filter((item) => item.id !== userId);
      ctx.notify();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'La suppression du compte a échoué.',
      };
    }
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
          message: error instanceof Error ? error.message : 'Impossible de modifier le mot de passe.',
        };
      }
    }
    return { success: false, message: 'Le changement de mot de passe est indisponible pour le moment.' };
  };

  const chargerConfig = async () => {
    if (!isApiConfigured()) return;
    try {
      const [snapshot, appearance] = await Promise.all([
        chargerSettingsSnapshotApi(),
        chargerApparenceApi().catch(() => null),
      ]);
      ctx.state.settings = snapshot;
      ctx.state.settingsError = null;
      const theme = appearance?.theme ?? ctx.state.config.theme;
      ctx.state.config = {
        ...snapshotVersConfiguration(snapshot, theme, appearance?.showWindowsTitleBar),
        theme: normalizeTheme(theme),
      };
      ctx.state.settingsLoaded = true;
      ctx.notify();
    } catch (error) {
      ctx.state.settingsError =
        error instanceof Error ? error.message : 'Impossible de charger les paramètres.';
      ctx.notify();
      console.warn('Impossible de charger les paramètres depuis l’API :', error);
    }
  };

  const enregistrerConfig = async (
    config: ConfigurationApp
  ): Promise<{ success: boolean; message?: string }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'Connexion au service impossible. Contactez l’administrateur.' };
    }
    try {
      await enregistrerSectionApi('identity', {
        nomAgence: config.nomAgence,
        activitesAgence: config.activitesAgence,
        adresseAgence: config.adresseAgence,
        localite: config.localite,
        ccAgence: config.ccAgence,
        rccmAgence: config.rccmAgence,
        telephoneAgence: config.telephoneAgence,
        emailAgence: config.emailAgence,
      });
      const snapshot = await enregistrerSectionApi('rules', {
        tauxGestionDefaut: config.tauxGestionDefaut,
        limitePaiementMensuel: config.limitePaiementMensuel,
        toleranceRetardJours: config.toleranceRetardJours,
        penaliteRetardActive: config.penaliteRetardActive,
        penaliteTauxPourcent: config.penaliteTauxPourcent,
        penaliteBase: 'LOYER_DU',
        penalitePeriodicite: config.penalitePeriodicite === 'MENSUELLE' ? 'MOIS' : null,
        penaliteApplicationManuelle: true,
        seuilAccordTravauxFCFA: config.seuilAccordTravauxFCFA,
      });
      ctx.state.settings = snapshot;
      ctx.state.config = {
        ...snapshotVersConfiguration(snapshot, ctx.state.config.theme, ctx.state.config.showWindowsTitleBar),
      };
      ctx.state.settingsLoaded = true;
      ctx.notify();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible d’enregistrer les paramètres.',
      };
    }
  };

  const updateConfig = (partial: Partial<ConfigurationApp>) => {
    const theme = normalizeTheme(partial.theme ?? ctx.state.config.theme);
    ctx.state.config = {
      ...ctx.state.config,
      theme,
    };
    ctx.notify();
    if (isApiConfigured()) {
      void sauvegarderApparenceApi({
        theme,
        showWindowsTitleBar: ctx.state.config.showWindowsTitleBar,
      }).catch((error: unknown) => {
        console.warn('Impossible d’enregistrer l’apparence via l’API :', error);
      });
    }
  };

  return {
    resolveLandingScreen,
    setActiveScreen,
    login,
    logout,
    lockSession,
    unlockSession,
    verifierMotDePasseDirectrice,
    chargerAdministration,
    addUser,
    updateUser,
    updateUserPropertiesScope,
    debloquerUtilisateur,
    reinitialiserMotDePasse,
    supprimerUtilisateur,
    changerMotDePasse,
    chargerConfig,
    enregistrerConfig,
    updateConfig,
  };
}
