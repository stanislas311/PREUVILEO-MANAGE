import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { normalizeTheme } from '@/config/appConfig';
import type { AppThemeMode } from '@/types/settings';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import { useConfirmation } from '@/components/ui/confirmContext';
import { verifierDroit } from '@/utils/permissions';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle,
  ChevronRight,
  Database,
  Hash,
  Lock,
  Monitor,
  Moon,
  Network,
  RotateCcw,
  Save,
  Sun,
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

export interface SettingsPageProps {
  initialSection?: SettingsSectionId | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ initialSection = null }) => {
  const { state, lockSession, resetToDemoData, updateConfig } = useAppStore();
  const requestConfirmation = useConfirmation();
  const { theme: activeTheme, systemDark } = useTheme();

  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(initialSection);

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
    state.config.seuilAccordTravauxFCFA ?? 0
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
    state.config.prochainNumeroQuittance
  );
  const [sauvegardeSucces, setSauvegardeSucces] = useState<string | null>(null);

  // Synchronise les champs brouillon avec les valeurs persistées lors de l'ouverture ou réinitialisation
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

  const sections = useMemo(
    () => getSettingsSections(state.config, systemDark),
    [state.config, systemDark]
  );

  const currentSection = useMemo(
    () => sections.find((s) => s.id === activeSection) ?? null,
    [sections, activeSection]
  );

  const showSuccessMessage = (message: string) => {
    setSauvegardeSucces(message);
    setTimeout(() => setSauvegardeSucces(null), 3500);
  };

  const handleOpenSection = (id: SettingsSectionId) => {
    setSauvegardeSucces(null);
    setActiveSection(id);
  };

  const handleBackToList = () => {
    setSauvegardeSucces(null);
    setActiveSection(null);
  };

  const handleThemeChange = (theme: AppThemeMode) => {
    updateConfig({ theme: normalizeTheme(theme) });
    const resolved =
      theme === 'dark' ? 'sombre' : theme === 'light' ? 'clair' : systemDark ? 'sombre' : 'clair';
    showSuccessMessage(
      theme === 'system'
        ? `Thème système appliqué (rendu · ${resolved}).`
        : `Thème ${resolved} appliqué.`
    );
  };

  const handleSaveSection = (sectionId: SettingsSectionId, e?: React.FormEvent) => {
    e?.preventDefault();
    if (sectionId === 'apparence') {
      updateConfig({ theme: normalizeTheme(activeTheme) });
      showSuccessMessage('Paramètres enregistrés avec succès.');
      return;
    }
    if (!canModifySettings) {
      toast.error('Votre rôle ne permet pas de modifier ces paramètres.');
      return;
    }

    if (sectionId === 'identite') {
      updateConfig({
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
      updateConfig({
        prochainNumeroQuittance: Math.max(
          1,
          Math.min(9_999_999, Math.round(prochainNumeroQuittance))
        ),
      });
    } else if (sectionId === 'regles') {
      updateConfig({
        tauxGestionDefaut: Number(tauxGestion),
        limitePaiementMensuel: Number(limitePaiement),
        toleranceRetardJours: Number(toleranceRetard),
        penaliteRetardActive: penaliteActive,
        penaliteTauxPourcent: Number(tauxPenalite),
        seuilAccordTravauxFCFA: Number(seuilAccordTravaux),
      });
    } else if (sectionId === 'securite') {
      updateConfig({
        dureeInactiviteMinutes: Number(dureeInactivite),
        maxEchecsConnexion: Number(maxEchecs),
      });
    }

    showSuccessMessage('Paramètres enregistrés avec succès.');
  };

  const handleExportBackup = () => {
    if (!canManageBackups) {
      toast.error('Votre rôle ne permet pas d’exporter les sauvegardes.');
      return;
    }
    const backupData = JSON.stringify(state, null, 2);
    const blob = new Blob([backupData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `preuvileo_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sauvegarde locale exportée avec succès sous forme de fichier JSON.');
  };

  const handleCloturerMois = async () => {
    if (!canModifySettings) {
      toast.error('Votre rôle ne permet pas de clôturer le mois.');
      return;
    }
    const confirmed = await requestConfirmation({
      title: 'Clôturer le mois en cours ?',
      message:
        "Les montants seront figés pour la comptabilité ; une correction ultérieure restera possible et tracée au journal d'audit.",
      confirmLabel: 'Clôturer le mois',
    });
    if (confirmed) {
      toast.success("Le mois a été validé et clôturé. Les chiffres sont archivés dans l'historique.");
    }
  };

  // Vue liste à l'ouverture : uniquement les 6 sections avec icône, titre et résumé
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

  // Vue détaillée d'une seule section ouverte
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

      {sauvegardeSucces && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle size={15} />
          <span>{sauvegardeSucces}</span>
        </div>
      )}

      {!canModifySettings && activeSection !== 'apparence' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          Consultation en lecture seule : la modification de ces réglages est réservée à la directrice.
        </div>
      )}

      {activeSection === 'identite' && (
        <SettingsIdentityForm
          canModifySettings={canModifySettings}
          onSubmit={(e) => handleSaveSection('identite', e)}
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
      )}

      {activeSection === 'numerotation' && (
        <form
          onSubmit={(e) => handleSaveSection('numerotation', e)}
          className="rentila-card p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Hash size={16} />
            </span>
            <h2 className="rentila-section-title">Numérotation des quittances</h2>
          </div>

          <div className="mb-4 max-w-xs">
            <Input
              label="Prochain numéro à attribuer (7 chiffres)"
              type="number"
              min={1}
              max={9_999_999}
              step={1}
              value={prochainNumeroQuittance}
              onChange={(e) => setProchainNumeroQuittance(Number(e.target.value))}
              disabled={!canModifySettings}
            />
          </div>

          <div className="space-y-0 text-[13px]">
            {[
              ['Format officiel', '7 chiffres séquentiels (ex: 0004521)'],
              ['Dernier numéro émis', '0004521'],
              ['Prochain numéro', formatNumeroQuittance(prochainNumeroQuittance)],
            ].map(([label, value], i) => (
              <div
                key={label}
                className={cn(
                  'flex items-center justify-between gap-3 py-2.5',
                  i < 2 && 'border-b border-slate-100 dark:border-slate-800'
                )}
              >
                <span className="text-slate-500 dark:text-slate-400">{label}</span>
                <strong
                  className={cn(
                    'font-semibold',
                    i === 2
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : i === 1
                        ? 'text-[#0071D7] dark:text-[#7DC4FB]'
                        : 'text-slate-900 dark:text-white'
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
              disabled={!canModifySettings}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      )}

      {activeSection === 'regles' && (
        <SettingsRulesForm
          canModifySettings={canModifySettings}
          onSubmit={(e) => handleSaveSection('regles', e)}
          onCloturer={handleCloturerMois}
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
              {THEME_OPTIONS.map((opt) => {
                const selected = activeTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleThemeChange(opt.id)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors',
                      selected
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    )}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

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
          onSubmit={(e) => handleSaveSection('securite', e)}
          className="rentila-card p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Network size={16} />
            </span>
            <h2 className="rentila-section-title">Poste hôte et sécurité</h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Délai d'inactivité (min)"
              type="number"
              min={1}
              max={120}
              value={dureeInactivite}
              onChange={(e) => setDureeInactivite(Number(e.target.value))}
              helper="15 minutes recommandées"
              disabled={!canModifySettings}
            />
            <Input
              label="Max tentatives connexion"
              type="number"
              min={3}
              max={10}
              value={maxEchecs}
              onChange={(e) => setMaxEchecs(Number(e.target.value))}
              helper="Blocage après échecs"
              disabled={!canModifySettings}
            />
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-900 dark:bg-emerald-950/30">
            <CheckCircle size={16} className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <p className="text-[12px] text-emerald-800 dark:text-emerald-300">
              <strong>Fonctionnement 100 % hors-ligne.</strong> Aucune dépendance internet
              requise.
            </p>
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
              disabled={!canModifySettings}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      )}

      {activeSection === 'sauvegarde' && (
        <section className="rentila-card p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
              <Database size={16} />
            </span>
            <h2 className="rentila-section-title">Sauvegarde et restauration</h2>
          </div>

          <p className="mb-4 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
            Données stockées localement sur le poste. Une sauvegarde quotidienne est recommandée
            avant clôture.
          </p>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="primary"
              className="flex-1"
              onClick={handleExportBackup}
              disabled={!canManageBackups}
            >
              Sauvegarder (JSON)
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={!canManageBackups}
              onClick={() =>
                toast.info(
                  'Pour restaurer une sauvegarde, utilisez le bouton Restaurer dans la page Rapports.'
                )
              }
            >
              Restaurer
            </Button>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="outline"
              className="w-full text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30"
              iconLeft={<RotateCcw size={15} />}
              disabled={!canModifySettings}
              onClick={async () => {
                const confirmed = await requestConfirmation({
                  title: 'Réinitialiser les données de démonstration ?',
                  message: 'Vos modifications locales seront remplacées.',
                  confirmLabel: 'Réinitialiser les données',
                });
                if (confirmed) resetToDemoData();
              }}
            >
              Réinitialiser les données démo
            </Button>
          </div>
        </section>
      )}
    </div>
  );
};
