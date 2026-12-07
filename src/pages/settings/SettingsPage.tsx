import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { normalizeTheme } from '@/config/appConfig';
import type { AppThemeMode, BackupRecord, BackupSettings } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import { useConfirmation } from '@/components/ui/confirmContext';
import { verifierDroit } from '@/utils/permissions';
import { getApiBaseUrl } from '@/api/client';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle,
  ChevronRight,
  Database,
  Download,
  Hash,
  Lock,
  Monitor,
  Moon,
  Network,
  RefreshCw,
  RotateCcw,
  Save,
  Sun,
  Trash2,
} from 'lucide-react';
import { getSettingsSections, type SettingsSectionId } from './settingsSections';
import { SettingsSectionList } from './SettingsSectionList';
import { SettingsIdentityForm } from './forms/SettingsIdentityForm';
import { SettingsRulesForm } from './forms/SettingsRulesForm';

const THEME_OPTIONS: { id: AppThemeMode; label: string; icon: React.ReactNode }[] = [
  { id: 'light', label: 'Clair', icon: <Sun size={14} /> },
  { id: 'dark', label: 'Sombre', icon: <Moon size={14} /> },
  { id: 'system', label: 'Système', icon: <Monitor size={14} /> },
];

function formatOctets(bytes: number): string {
  if (!bytes) return '0 o';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDateHeure(value: string | null | undefined): string {
  if (!value) return 'Non disponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatTaille(record: BackupRecord): string {
  return formatOctets(record.size_bytes);
}

interface BackupSectionProps {
  canModify: boolean;
  canManage: boolean;
  backupSettings?: BackupSettings;
  chargerSauvegardes: () => Promise<BackupRecord[]>;
  creerSauvegarde: () => Promise<{ success: boolean; message?: string; backup?: BackupRecord }>;
  telechargerSauvegarde: (backup: BackupRecord) => Promise<{ success: boolean; message?: string }>;
  restaurerSauvegarde: (
    id: number,
    password: string,
  ) => Promise<{ success: boolean; message?: string; safetyBackupId?: number }>;
  testerDossierSauvegarde: (
    path: string,
  ) => Promise<{ success: boolean; message?: string; path?: string }>;
  enregistrerBackup: (data: BackupSettings) => Promise<{ success: boolean; message?: string }>;
}

const BackupSection: React.FC<BackupSectionProps> = ({
  canModify,
  canManage,
  backupSettings,
  chargerSauvegardes,
  creerSauvegarde,
  telechargerSauvegarde,
  restaurerSauvegarde,
  testerDossierSauvegarde,
  enregistrerBackup,
}) => {
  const requestConfirmation = useConfirmation();
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [autoEnabled, setAutoEnabled] = useState(backupSettings?.autoEnabled ?? true);
  const [autoHeure, setAutoHeure] = useState(backupSettings?.autoHeure ?? '02:00');
  const [destination, setDestination] = useState(backupSettings?.destination ?? '');
  const [directoryMessage, setDirectoryMessage] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [restorePassword, setRestorePassword] = useState('');

  const refreshBackups = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setBackups(await chargerSauvegardes());
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Impossible de charger les sauvegardes.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshBackups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setAutoEnabled(backupSettings?.autoEnabled ?? true);
    setAutoHeure(backupSettings?.autoHeure ?? '02:00');
    setDestination(backupSettings?.destination ?? '');
  }, [backupSettings]);

  const handleSaveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canModify) {
      toast.error('Votre rôle ne permet pas de modifier ces paramètres.');
      return;
    }
    setBusy('settings');
    const result = await enregistrerBackup({ autoEnabled, autoHeure, destination: destination.trim() });
    setBusy(null);
    if (result.success) {
      toast.success('Paramètres de sauvegarde enregistrés.');
    } else {
      toast.error(result.message ?? 'Impossible d’enregistrer les paramètres de sauvegarde.');
    }
  };

  const handleTestDirectory = async () => {
    if (!destination.trim()) {
      toast.error('Saisissez un dossier de sauvegarde à vérifier.');
      return;
    }
    setBusy('directory');
    const result = await testerDossierSauvegarde(destination.trim());
    setBusy(null);
    if (result.success) {
      setDirectoryMessage(`Dossier valide : ${result.path}`);
      toast.success('Le dossier est accessible en écriture.');
    } else {
      setDirectoryMessage(null);
      toast.error(result.message ?? 'Dossier de sauvegarde invalide.');
    }
  };

  const handleCreate = async () => {
    if (!canManage) {
      toast.error('Votre rôle ne permet pas de créer une sauvegarde.');
      return;
    }
    setBusy('create');
    const result = await creerSauvegarde();
    setBusy(null);
    if (result.success) {
      toast.success('Sauvegarde créée.');
      await refreshBackups();
    } else {
      toast.error(result.message ?? 'Impossible de créer la sauvegarde.');
    }
  };

  const handleDownload = async (backup: BackupRecord) => {
    setBusy(`download-${backup.id}`);
    const result = await telechargerSauvegarde(backup);
    setBusy(null);
    if (!result.success) {
      toast.error(result.message ?? 'Impossible de télécharger la sauvegarde.');
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    if (!restorePassword) {
      toast.error('Le mot de passe de la directrice est requis.');
      return;
    }
    const confirmed = await requestConfirmation({
      title: 'Restaurer cette sauvegarde ?',
      message:
        'Les données actuelles seront remplacées et une sauvegarde de sécurité sera créée avant la restauration.',
      confirmLabel: 'Restaurer',
      cancelLabel: 'Annuler',
    });
    if (!confirmed) return;
    setBusy(`restore-${restoreTarget.id}`);
    const result = await restaurerSauvegarde(restoreTarget.id, restorePassword);
    setBusy(null);
    if (result.success) {
      toast.success('Sauvegarde restaurée. Les paramètres ont été rechargés.');
      setRestoreTarget(null);
      setRestorePassword('');
      await refreshBackups();
    } else {
      toast.error(result.message ?? 'Impossible de restaurer la sauvegarde.');
    }
  };

  return (
    <>
      <form onSubmit={handleSaveSettings} className="rentila-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
            <Database size={16} />
          </span>
          <h2 className="rentila-section-title">Sauvegarde automatique</h2>
        </div>

        <div className="flex flex-col gap-4">
          <label className="flex items-center gap-2 text-[13px] text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(event) => setAutoEnabled(event.target.checked)}
              disabled={!canModify}
              className="h-4 w-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
            />
            <span className="font-medium">Sauvegarde automatique quotidienne</span>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Heure de la sauvegarde"
              type="time"
              value={autoHeure}
              onChange={(event) => setAutoHeure(event.target.value)}
              helper="Format HH:MM (ex. 02:00)"
              disabled={!canModify || !autoEnabled}
            />
            <Input
              label="Dossier de destination"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              helper="Dossier où enregistrer les sauvegardes"
              disabled={!canModify}
            />
          </div>

          {directoryMessage && (
            <p className="text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
              {directoryMessage}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw size={15} />}
              loading={busy === 'directory'}
              disabled={!canModify}
              onClick={handleTestDirectory}
            >
              Tester le dossier
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              iconLeft={<Save size={15} />}
              loading={busy === 'settings'}
              disabled={!canModify}
            >
              Enregistrer
            </Button>
          </div>
        </div>
      </form>

      <section className="rentila-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Database size={16} />
            </span>
            <h2 className="rentila-section-title">Sauvegardes disponibles</h2>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw size={15} />}
              onClick={() => void refreshBackups()}
              disabled={loading}
            >
              Actualiser
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              iconLeft={<Download size={15} />}
              loading={busy === 'create'}
              disabled={!canManage}
              onClick={handleCreate}
            >
              Créer une sauvegarde
            </Button>
          </div>
        </div>

        {loading && (
          <p className="text-[13px] text-slate-500 dark:text-slate-400">Chargement des sauvegardes…</p>
        )}
        {!loading && loadError && (
          <p className="text-[13px] text-red-600 dark:text-red-400">{loadError}</p>
        )}
        {!loading && !loadError && backups.length === 0 && (
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Aucune sauvegarde enregistrée.
          </p>
        )}
        {!loading && !loadError && backups.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {backups.map((backup) => (
              <div key={backup.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-slate-900 dark:text-white">
                      {backup.file_name || `Sauvegarde #${backup.id}`}
                    </div>
                    <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                      {formatDateHeure(backup.created_at)}. Taille : {formatTaille(backup)}.
                      {' '}Type :{' '}
                      {backup.kind === 'AUTOMATIQUE'
                        ? 'Automatique'
                        : backup.kind === 'SECURITE'
                          ? 'Sécurité'
                          : 'Manuelle'}.
                      {backup.status === 'ECHEC' ? ' Échec.' : ''}
                    </div>
                    {backup.error_message && (
                      <div className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        La sauvegarde a échoué.
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      iconLeft={<Download size={14} />}
                      loading={busy === `download-${backup.id}`}
                      disabled={backup.status !== 'OK'}
                      onClick={() => void handleDownload(backup)}
                    >
                      Télécharger
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      iconLeft={<RotateCcw size={14} />}
                      disabled={!canManage || backup.status !== 'OK'}
                      onClick={() => {
                        setRestoreTarget(backup);
                        setRestorePassword('');
                      }}
                    >
                      Restaurer
                    </Button>
                  </div>
                </div>

                {restoreTarget?.id === backup.id && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/30">
                    <p className="mb-2 text-[12.5px] text-amber-800 dark:text-amber-300">
                      Confirmez avec le mot de passe de la directrice pour restaurer cette sauvegarde.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <Input
                        label="Mot de passe de la directrice"
                        type="password"
                        value={restorePassword}
                        onChange={(event) => setRestorePassword(event.target.value)}
                        autoComplete="current-password"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRestoreTarget(null);
                            setRestorePassword('');
                          }}
                        >
                          Annuler
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={busy === `restore-${backup.id}`}
                          disabled={!restorePassword}
                          onClick={() => void handleRestore()}
                        >
                          Confirmer
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};

export interface SettingsPageProps {
  initialSection?: SettingsSectionId | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ initialSection = null }) => {
  const {
    state,
    lockSession,
    updateConfig,
    enregistrerSection,
    televerserLogo,
    supprimerLogo,
    chargerSauvegardes,
    creerSauvegarde,
    telechargerSauvegarde,
    restaurerSauvegarde,
    testerDossierSauvegarde,
    cloturerMois,
  } = useAppStore();
  const { theme: activeTheme } = useTheme();

  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(initialSection);
  const [saving, setSaving] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const canModifySettings = verifierDroit(state.currentUser, 'PARAMETRES', 'MODIFICATION');
  const canManageBackups = verifierDroit(state.currentUser, 'SAUVEGARDES', 'MODIFICATION');

  const [tauxGestion, setTauxGestion] = useState(state.config.tauxGestionDefaut);
  const [limitePaiement, setLimitePaiement] = useState(state.config.limitePaiementMensuel);
  const [dureeInactivite, setDureeInactivite] = useState(state.config.dureeInactiviteMinutes);
  const [maxEchecs, setMaxEchecs] = useState(state.config.maxEchecsConnexion);
  const [toleranceRetard, setToleranceRetard] = useState(state.config.toleranceRetardJours);
  const [penaliteActive, setPenaliteActive] = useState(state.config.penaliteRetardActive);
  const [tauxPenalite, setTauxPenalite] = useState(state.config.penaliteTauxPourcent);
  const [seuilAccordTravaux, setSeuilAccordTravaux] = useState(
    state.config.seuilAccordTravauxFCFA ?? 0,
  );
  const [nomAgence, setNomAgence] = useState(state.config.nomAgence);
  const [localiteAgence, setLocaliteAgence] = useState(state.config.localite);
  const [activitesAgence, setActivitesAgence] = useState(state.config.activitesAgence);
  const [adresseAgence, setAdresseAgence] = useState(state.config.adresseAgence);
  const [ccAgence, setCcAgence] = useState(state.config.ccAgence);
  const [rccmAgence, setRccmAgence] = useState(state.config.rccmAgence);
  const [telephoneAgence, setTelephoneAgence] = useState(state.config.telephoneAgence);
  const [emailAgence, setEmailAgence] = useState(state.config.emailAgence);
  const [prochainNumeroQuittance, setProchainNumeroQuittance] = useState(
    state.config.prochainNumeroQuittance,
  );

  useEffect(() => {
    setTauxGestion(state.config.tauxGestionDefaut);
    setLimitePaiement(state.config.limitePaiementMensuel);
    setDureeInactivite(state.config.dureeInactiviteMinutes);
    setMaxEchecs(state.config.maxEchecsConnexion);
    setToleranceRetard(state.config.toleranceRetardJours);
    setPenaliteActive(state.config.penaliteRetardActive);
    setTauxPenalite(state.config.penaliteTauxPourcent);
    setSeuilAccordTravaux(state.config.seuilAccordTravauxFCFA ?? 0);
    setNomAgence(state.config.nomAgence);
    setLocaliteAgence(state.config.localite);
    setActivitesAgence(state.config.activitesAgence);
    setAdresseAgence(state.config.adresseAgence);
    setCcAgence(state.config.ccAgence);
    setRccmAgence(state.config.rccmAgence);
    setTelephoneAgence(state.config.telephoneAgence);
    setEmailAgence(state.config.emailAgence);
    setProchainNumeroQuittance(state.config.prochainNumeroQuittance);
  }, [state.config, activeSection]);

  const sections = useMemo(() => getSettingsSections(), []);

  const currentSection = useMemo(
    () => sections.find((section) => section.id === activeSection) ?? null,
    [sections, activeSection],
  );

  const showSuccess = (message: string) => {
    setFeedback({ type: 'success', text: message });
    toast.success(message);
  };

  const showError = (message: string) => {
    setFeedback({ type: 'error', text: message });
    toast.error(message);
  };

  const handleOpenSection = (id: SettingsSectionId) => {
    setFeedback(null);
    setActiveSection(id);
  };

  const handleBackToList = () => {
    setFeedback(null);
    setActiveSection(null);
  };

  const handleThemeChange = (theme: AppThemeMode) => {
    updateConfig({ theme: normalizeTheme(theme) });
    showSuccess(
      theme === 'system'
        ? 'Thème système appliqué.'
        : `Thème ${theme === 'dark' ? 'sombre' : 'clair'} appliqué.`,
    );
  };

  const handleLogoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSaving('logo');
    const result = await televerserLogo(file);
    setSaving(null);
    if (result.success) {
      showSuccess('Logo de l’agence mis à jour.');
    } else {
      showError(result.message ?? 'Impossible d’envoyer le logo.');
    }
  };

  const handleLogoRemove = async () => {
    setSaving('logo');
    const result = await supprimerLogo();
    setSaving(null);
    if (result.success) {
      showSuccess('Logo de l’agence supprimé.');
    } else {
      showError(result.message ?? 'Impossible de supprimer le logo.');
    }
  };

  const handleCloturerMois = async () => {
    if (!canModifySettings) {
      showError('Votre rôle ne permet pas de clôturer le mois.');
      return;
    }
    const now = new Date();
    const confirmed = window.confirm(
      'Clôturer le mois en cours ? Les montants seront figés pour la comptabilité.',
    );
    if (!confirmed) return;
    setSaving('cloture');
    const result = await cloturerMois(now.getMonth() + 1, now.getFullYear());
    setSaving(null);
    if (result.success) {
      showSuccess('Le mois en cours a été clôturé.');
    } else {
      showError(result.message ?? 'La clôture du mois a échoué.');
    }
  };

  const handleSaveSection = async (sectionId: SettingsSectionId, event?: React.FormEvent) => {
    event?.preventDefault();
    if (sectionId === 'apparence') {
      updateConfig({ theme: normalizeTheme(activeTheme) });
      showSuccess('Paramètres enregistrés avec succès.');
      return;
    }
    if (sectionId === 'sauvegarde') return;
    if (!canModifySettings) {
      showError('Votre rôle ne permet pas de modifier ces paramètres.');
      return;
    }

    setSaving(sectionId);
    let result: { success: boolean; message?: string };

    if (sectionId === 'identite') {
      result = await enregistrerSection('identity', {
        nomAgence: nomAgence.trim(),
        localite: localiteAgence.trim(),
        activitesAgence: activitesAgence.trim(),
        adresseAgence: adresseAgence.trim(),
        ccAgence: ccAgence.trim(),
        rccmAgence: rccmAgence.trim(),
        telephoneAgence: telephoneAgence.trim(),
        emailAgence: emailAgence.trim(),
      });
    } else if (sectionId === 'numerotation') {
      result = await enregistrerSection('receipts', {
        prochainNumeroQuittance: Math.max(
          1,
          Math.min(9_999_999, Math.round(prochainNumeroQuittance)),
        ),
      });
    } else if (sectionId === 'regles') {
      result = await enregistrerSection('rules', {
        tauxGestionDefaut: Number(tauxGestion),
        limitePaiementMensuel: Number(limitePaiement),
        toleranceRetardJours: toleranceRetard,
        penaliteRetardActive: penaliteActive,
        penaliteTauxPourcent: penaliteActive ? Number(tauxPenalite) : null,
        penaliteBase: penaliteActive ? state.settings?.rules.penaliteBase ?? 'LOYER_DU' : null,
        penalitePeriodicite: penaliteActive
          ? state.settings?.rules.penalitePeriodicite ?? 'MOIS'
          : null,
        penaliteApplicationManuelle: penaliteActive
          ? state.settings?.rules.penaliteApplicationManuelle ?? true
          : null,
        seuilAccordTravauxFCFA: Number(seuilAccordTravaux),
      });
    } else {
      result = await enregistrerSection('security', {
        dureeInactiviteMinutes: dureeInactivite,
        maxEchecsConnexion: Number(maxEchecs),
        dureeBlocageMinutes: state.settings?.security.dureeBlocageMinutes ?? 15,
      });
    }

    setSaving(null);
    if (result.success) {
      showSuccess('Paramètres enregistrés avec succès.');
    } else {
      showError(result.message ?? 'Impossible d’enregistrer ces paramètres.');
    }
  };

  if (!state.settingsLoaded) {
    return (
      <div className="rentila-page">
        <PageHeader title="Paramètres" subtitle="Paramètres indisponibles" />
        <div className="rentila-card p-5 text-[13px] text-slate-600 dark:text-slate-400">
          Les paramètres de l’agence ne sont pas encore disponibles.
        </div>
      </div>
    );
  }

  const logoUpdatedAt = state.settings?.identity.logoUpdatedAt;
  const logoUrl = state.settings?.identity.logoFileName
    ? `${getApiBaseUrl() ?? ''}/settings/logo${
        logoUpdatedAt ? `?v=${encodeURIComponent(logoUpdatedAt)}` : ''
      }`
    : null;

  if (!activeSection || !currentSection) {
    return (
      <div className="rentila-page">
        <PageHeader
          title="Paramètres"
          subtitle="Sélectionnez une catégorie pour consulter ou modifier ses réglages"
        />
        <SettingsSectionList sections={sections} onOpen={handleOpenSection} />
      </div>
    );
  }

  return (
    <div className="rentila-page">
      <nav
        className="flex items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400"
        aria-label="Fil d'Ariane"
      >
        <button
          type="button"
          onClick={handleBackToList}
          className="font-medium text-[#0071D7] transition-colors hover:text-[#005bb0] hover:underline dark:text-[#7DC4FB]"
        >
          Paramètres
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {currentSection.title}
        </span>
      </nav>

      <PageHeader
        title={currentSection.title}
        subtitle={currentSection.description}
        actions={
          <Button
            variant="outline"
            size="sm"
            iconLeft={<ArrowLeft size={14} />}
            onClick={handleBackToList}
          >
            Retour aux paramètres
          </Button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] font-medium',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300',
          )}
        >
          <CheckCircle size={15} />
          <span>{feedback.text}</span>
        </div>
      )}

      {!canModifySettings && activeSection !== 'apparence' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          Consultation en lecture seule : la modification de ces réglages est réservée à la
          directrice.
        </div>
      )}

      {activeSection === 'identite' && (
        <>
          <section className="rentila-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
                <Monitor size={16} />
              </span>
              <h2 className="rentila-section-title">Logo de l&apos;agence</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo de l’agence" className="max-h-16 max-w-full" />
                ) : (
                  <span className="text-[11.5px] text-slate-400">Aucun logo</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={cn(
                    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800',
                    !canModifySettings && 'pointer-events-none opacity-50',
                  )}
                >
                  <Save size={15} />
                  {saving === 'logo' ? 'Envoi…' : 'Choisir un fichier'}
                  <input
                    type="file"
                    accept="image/png,image/svg+xml"
                    className="sr-only"
                    disabled={!canModifySettings || saving === 'logo'}
                    onChange={handleLogoSelected}
                  />
                </label>
                {logoUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconLeft={<Trash2 size={15} />}
                    loading={saving === 'logo'}
                    disabled={!canModifySettings}
                    onClick={() => void handleLogoRemove()}
                  >
                    Supprimer
                  </Button>
                )}
              </div>
              <p className="w-full text-[12px] text-slate-500 dark:text-slate-400">
                Formats acceptés : PNG ou SVG, 2 Mo maximum.
              </p>
            </div>
          </section>

          <SettingsIdentityForm
            canModifySettings={canModifySettings}
            onSubmit={(event) => void handleSaveSection('identite', event)}
            nomAgence={nomAgence}
            setNomAgence={setNomAgence}
            localiteAgence={localiteAgence}
            setLocaliteAgence={setLocaliteAgence}
            activitesAgence={activitesAgence}
            setActivitesAgence={setActivitesAgence}
            adresseAgence={adresseAgence}
            setAdresseAgence={setAdresseAgence}
            ccAgence={ccAgence}
            setCcAgence={setCcAgence}
            rccmAgence={rccmAgence}
            setRccmAgence={setRccmAgence}
            telephoneAgence={telephoneAgence}
            setTelephoneAgence={setTelephoneAgence}
            emailAgence={emailAgence}
            setEmailAgence={setEmailAgence}
          />
        </>
      )}

      {activeSection === 'numerotation' && (
        <form
          onSubmit={(event) => void handleSaveSection('numerotation', event)}
          className="rentila-card p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Hash size={16} />
            </span>
            <h2 className="rentila-section-title">Numérotation des quittances</h2>
          </div>

          {state.settings?.receipts.verrouille && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              La numérotation est verrouillée : des quittances ont déjà été émises. Le prochain
              numéro est géré automatiquement.
            </div>
          )}

          <div className="mb-4 max-w-xs">
            <Input
              label="Prochain numéro à attribuer (7 chiffres)"
              type="number"
              min={1}
              max={9_999_999}
              step={1}
              value={prochainNumeroQuittance}
              onChange={(event) => setProchainNumeroQuittance(Number(event.target.value))}
              disabled={!canModifySettings || state.settings?.receipts.verrouille}
            />
          </div>

          <div className="space-y-0 text-[13px]">
            {[
              [
                'Format officiel',
                state.settings?.receipts.format ?? '7 chiffres séquentiels',
              ],
              [
                'Dernier numéro émis',
                state.settings?.receipts.dernierNumeroEmis != null
                  ? formatNumeroQuittance(state.settings.receipts.dernierNumeroEmis)
                  : 'Aucun',
              ],
              ['Prochain numéro', formatNumeroQuittance(prochainNumeroQuittance)],
              [
                'Quittances annulées',
                String(state.settings?.receipts.quittancesAnnulees ?? 0),
              ],
            ].map(([label, value], index) => (
              <div
                key={label}
                className={cn(
                  'flex items-center justify-between gap-3 py-2.5',
                  index < 3 && 'border-b border-slate-100 dark:border-slate-800',
                )}
              >
                <span className="text-slate-500 dark:text-slate-400">{label}</span>
                <strong
                  className={cn(
                    'font-semibold',
                    index === 2
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : index === 1
                        ? 'text-[#0071D7] dark:text-[#7DC4FB]'
                        : 'text-slate-900 dark:text-white',
                  )}
                >
                  {value}
                </strong>
              </div>
            ))}
            <p className="mt-3 text-[12px] text-slate-400">
              Un numéro annulé n&apos;est jamais réutilisé ; il reste consigné avec la mention
              « ANNULÉE ».
            </p>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              iconLeft={<Save size={15} />}
              loading={saving === 'numerotation'}
              disabled={!canModifySettings || state.settings?.receipts.verrouille}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      )}

      {activeSection === 'regles' && (
        <SettingsRulesForm
          canModifySettings={canModifySettings}
          onSubmit={(event) => void handleSaveSection('regles', event)}
          onCloturer={() => void handleCloturerMois()}
          tauxGestion={tauxGestion}
          setTauxGestion={setTauxGestion}
          limitePaiement={limitePaiement}
          setLimitePaiement={setLimitePaiement}
          toleranceRetard={toleranceRetard}
          setToleranceRetard={setToleranceRetard}
          penaliteActive={penaliteActive}
          setPenaliteActive={setPenaliteActive}
          tauxPenalite={tauxPenalite}
          setTauxPenalite={setTauxPenalite}
          seuilAccordTravaux={seuilAccordTravaux}
          setSeuilAccordTravaux={setSeuilAccordTravaux}
        />
      )}

      {activeSection === 'apparence' && (
        <section className="rentila-card p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Monitor size={16} />
            </span>
            <h2 className="rentila-section-title">Apparence</h2>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[13px] text-slate-600 dark:text-slate-400">
              Thème d&apos;affichage
            </div>
            <div
              role="group"
              aria-label="Thème d'affichage"
              className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              {THEME_OPTIONS.map((option) => {
                const selected = activeTheme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleThemeChange(option.id)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors',
                      selected
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200',
                    )}
                  >
                    {option.icon}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 text-[12px] text-slate-500 dark:text-slate-400">
            Le thème est enregistré sur votre compte.
          </p>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              type="button"
              variant="primary"
              size="sm"
              iconLeft={<Save size={15} />}
              onClick={() => handleSaveSection('apparence')}
            >
              Enregistrer
            </Button>
          </div>
        </section>
      )}

      {activeSection === 'securite' && (
        <form
          onSubmit={(event) => void handleSaveSection('securite', event)}
          className="rentila-card p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Network size={16} />
            </span>
            <h2 className="rentila-section-title">Sécurité et accès</h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Délai d'inactivité (min)"
              type="number"
              min={1}
              max={120}
              placeholder="À définir"
              value={dureeInactivite ?? ''}
              onChange={(event) =>
                setDureeInactivite(event.target.value === '' ? null : Number(event.target.value))
              }
              helper="Délai avant verrouillage automatique"
              disabled={!canModifySettings}
            />
            <Input
              label="Max tentatives connexion"
              type="number"
              min={3}
              max={10}
              value={maxEchecs}
              onChange={(event) => setMaxEchecs(Number(event.target.value))}
              helper={`Blocage après ${maxEchecs} échecs`}
              disabled={!canModifySettings}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconLeft={<Lock size={15} />}
              onClick={lockSession}
            >
              Verrouiller la session
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              iconLeft={<Save size={15} />}
              loading={saving === 'securite'}
              disabled={!canModifySettings}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      )}

      {activeSection === 'sauvegarde' && (
        <BackupSection
          canModify={canModifySettings}
          canManage={canManageBackups}
          backupSettings={state.settings?.backup}
          chargerSauvegardes={chargerSauvegardes}
          creerSauvegarde={creerSauvegarde}
          telechargerSauvegarde={telechargerSauvegarde}
          restaurerSauvegarde={restaurerSauvegarde}
          testerDossierSauvegarde={testerDossierSauvegarde}
          enregistrerBackup={(data) => enregistrerSection('backup', data)}
        />
      )}
    </div>
  );
};
