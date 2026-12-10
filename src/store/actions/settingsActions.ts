import type { BackupRecord, SettingsSnapshot } from '@/types';
import {
  chargerPosteHoteApi,
  chargerSettingsSnapshotApi,
  creerSauvegardeApi,
  enregistrerSectionApi,
  listerSauvegardesApi,
  restaurerSauvegardeApi,
  restaurerSauvegardeDepuisFichierApi,
  snapshotVersConfiguration,
  supprimerLogoApi,
  supprimerSauvegardeApi,
  telechargerSauvegardeApi,
  televerserLogoApi,
  testerDossierSauvegardeApi,
} from '@/api/settings';
import { isApiConfigured } from '@/api/client';
import type { StoreContext } from '../storeContext';

export type SettingsSectionName = 'identity' | 'receipts' | 'rules' | 'security' | 'backup';

function applySnapshot(ctx: StoreContext, snapshot: SettingsSnapshot): void {
  ctx.state.settings = snapshot;
  ctx.state.config = snapshotVersConfiguration(
    snapshot,
    ctx.state.config.theme,
    ctx.state.config.showWindowsTitleBar,
  );
  ctx.state.settingsLoaded = true;
}

export function createSettingsActions(ctx: StoreContext) {
  const chargerParametres = async (): Promise<void> => {
    if (!isApiConfigured() || !ctx.state.currentUser) return;
    ctx.state.settingsLoading = true;
    ctx.state.settingsError = null;
    ctx.notify();
    try {
      const snapshot = await chargerSettingsSnapshotApi();
      applySnapshot(ctx, snapshot);
      ctx.state.hostStatus = await chargerPosteHoteApi().catch(() => ctx.state.hostStatus);
    } catch (error) {
      ctx.state.settingsError =
        error instanceof Error ? error.message : 'Impossible de charger les paramètres.';
    } finally {
      ctx.state.settingsLoading = false;
      ctx.notify();
    }
  };

  const enregistrerSection = async (
    section: SettingsSectionName,
    data: unknown,
  ): Promise<{ success: boolean; message?: string }> => {
    if (!isApiConfigured()) {
      return { success: false, message: 'Connexion au service impossible. Contactez l’administrateur.' };
    }
    try {
      const snapshot = await enregistrerSectionApi(section, data);
      applySnapshot(ctx, snapshot);
      ctx.state.settingsError = null;
      ctx.notify();
      return { success: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Impossible d’enregistrer cette section.';
      ctx.state.settingsError = message;
      ctx.notify();
      return { success: false, message };
    }
  };

  const chargerPosteHote = async (): Promise<void> => {
    if (!isApiConfigured()) return;
    try {
      ctx.state.hostStatus = await chargerPosteHoteApi();
      ctx.notify();
    } catch (error) {
      console.warn('Impossible de charger l’état du poste hôte :', error);
    }
  };

  const televerserLogo = async (file: File): Promise<{ success: boolean; message?: string }> => {
    try {
      const snapshot = await televerserLogoApi(file);
      applySnapshot(ctx, snapshot);
      ctx.notify();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible d’envoyer le logo.',
      };
    }
  };

  const supprimerLogo = async (): Promise<{ success: boolean; message?: string }> => {
    try {
      const snapshot = await supprimerLogoApi();
      applySnapshot(ctx, snapshot);
      ctx.notify();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de supprimer le logo.',
      };
    }
  };

  const chargerSauvegardes = async (): Promise<BackupRecord[]> => {
    if (!isApiConfigured()) return [];
    return listerSauvegardesApi();
  };

  const creerSauvegarde = async (): Promise<{ success: boolean; message?: string; backup?: BackupRecord }> => {
    try {
      const backup = await creerSauvegardeApi();
      await chargerPosteHote();
      return { success: true, backup };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de créer la sauvegarde.',
      };
    }
  };

  const telechargerSauvegarde = async (
    backup: BackupRecord,
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      await telechargerSauvegardeApi(backup);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de télécharger la sauvegarde.',
      };
    }
  };

  const restaurerSauvegarde = async (
    id: number,
    password: string,
  ): Promise<{ success: boolean; message?: string; safetyBackupId?: number }> => {
    try {
      const result = await restaurerSauvegardeApi(id, password);
      await chargerParametres();
      return { success: true, safetyBackupId: result.safetyBackupId };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de restaurer la sauvegarde.',
      };
    }
  };

  const restaurerSauvegardeDepuisFichier = async (
    file: File,
    password: string,
    onProgress?: (percent: number) => void,
  ): Promise<{ success: boolean; message?: string; safetyBackupId?: number }> => {
    try {
      const result = await restaurerSauvegardeDepuisFichierApi(file, password, onProgress);
      await chargerParametres();
      return { success: true, safetyBackupId: result.safetyBackupId };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de restaurer ce fichier.',
      };
    }
  };

  const supprimerSauvegarde = async (
    backup: BackupRecord,
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      await supprimerSauvegardeApi(backup.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Impossible de supprimer la sauvegarde.',
      };
    }
  };

  const testerDossierSauvegarde = async (
    path: string,
  ): Promise<{ success: boolean; message?: string; path?: string }> => {
    try {
      const resolved = await testerDossierSauvegardeApi(path);
      return { success: true, path: resolved };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Dossier de sauvegarde invalide.',
      };
    }
  };

  return {
    chargerParametres,
    enregistrerSection,
    chargerPosteHote,
    televerserLogo,
    supprimerLogo,
    chargerSauvegardes,
    creerSauvegarde,
    telechargerSauvegarde,
    restaurerSauvegarde,
    restaurerSauvegardeDepuisFichier,
    supprimerSauvegarde,
    testerDossierSauvegarde,
  };
}
