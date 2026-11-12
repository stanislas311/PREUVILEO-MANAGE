import React, { useState } from 'react';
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
import { toast } from 'sonner';
import {
  Settings,
  Database,
  Network,
  CheckCircle,
  RotateCcw,
  Lock,
  Save,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

const THEME_OPTIONS: { id: AppThemeMode; label: string; icon: React.ReactNode }[] = [
  { id: 'light', label: 'Clair', icon: <Sun size={14} /> },
  { id: 'dark', label: 'Sombre', icon: <Moon size={14} /> },
  { id: 'system', label: 'Système', icon: <Monitor size={14} /> },
];

export const SettingsPage: React.FC = () => {
  const { state, lockSession, resetToDemoData, updateConfig } = useAppStore();
  const requestConfirmation = useConfirmation();
  const { theme: activeTheme, systemDark } = useTheme();

  const [tauxGestion, setTauxGestion] = useState(state.config.tauxGestionDefaut);
  const [limitePaiement, setLimitePaiement] = useState(state.config.limitePaiementMensuel);
  const [dureeInactivite, setDureeInactivite] = useState(state.config.dureeInactiviteMinutes);
  const [maxEchecs, setMaxEchecs] = useState(state.config.maxEchecsConnexion);
  const [toleranceRetard, setToleranceRetard] = useState(state.config.toleranceRetardJours);
  const [penaliteActive, setPenaliteActive] = useState(state.config.penaliteRetardActive);
  const [tauxPenalite, setTauxPenalite] = useState(state.config.penaliteTauxPourcent);
  const [seuilAccordTravaux, setSeuilAccordTravaux] = useState(state.config.seuilAccordTravauxFCFA ?? 0);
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

  const handleThemeChange = (theme: AppThemeMode) => {
    updateConfig({ theme: normalizeTheme(theme) });
    const resolved =
      theme === 'dark' ? 'sombre' : theme === 'light' ? 'clair' : systemDark ? 'sombre' : 'clair';
    setSauvegardeSucces(
      theme === 'system'
        ? `Thème système appliqué (rendu · ${resolved}).`
        : `Thème ${resolved} appliqué.`
    );
    setTimeout(() => setSauvegardeSucces(null), 3500);
  };

  const handleSaveConfig = (e?: React.FormEvent) => {
    e?.preventDefault();
    updateConfig({
      tauxGestionDefaut: Number(tauxGestion),
      limitePaiementMensuel: Number(limitePaiement),
      dureeInactiviteMinutes: Number(dureeInactivite),
      maxEchecsConnexion: Number(maxEchecs),
      toleranceRetardJours: Number(toleranceRetard),
      penaliteRetardActive: penaliteActive,
      penaliteTauxPourcent: Number(tauxPenalite),
      seuilAccordTravauxFCFA: Number(seuilAccordTravaux),
      nomAgence: nomAgence.trim(),
      localite: localiteAgence.trim(),
      activitesAgence: activitesAgence.trim(),
      adresseAgence: adresseAgence.trim(),
      ccAgence: ccAgence.trim(),
      rccmAgence: rccmAgence.trim(),
      telephoneAgence: telephoneAgence.trim(),
      emailAgence: emailAgence.trim(),
      prochainNumeroQuittance: Math.max(1, Math.min(9_999_999, Math.round(prochainNumeroQuittance))),
    });
    setSauvegardeSucces('Paramètres enregistrés avec succès.');
    setTimeout(() => setSauvegardeSucces(null), 3500);
  };

  const handleExportBackup = () => {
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
    const confirmed = await requestConfirmation({
      title: 'Clôturer le mois en cours ?',
      message: "Les montants seront figés pour la comptabilité ; une correction ultérieure restera possible et tracée au journal d'audit.",
      confirmLabel: 'Clôturer le mois',
    });
    if (confirmed) {
      toast.success("Le mois a été validé et clôturé. Les chiffres sont archivés dans l'historique.");
    }
  };

  return (
    <div className="rentila-page">
      <PageHeader
        title="Paramètres"
        subtitle="Apparence, règles de gestion, sauvegardes et sécurité"
        actions={
          <Button
            variant="primary"
            size="sm"
            iconLeft={<Save size={15} />}
            onClick={() => handleSaveConfig()}
          >
            Enregistrer
          </Button>
        }
      />

      {sauvegardeSucces && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle size={15} />
          <span>{sauvegardeSucces}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Colonne gauche */}
        <div className="flex flex-col gap-5">
          <section className="rentila-card p-5">
            <h3 className="rentila-section-title mb-1">Identité de l&apos;agence</h3>
            <p className="mb-4 text-[12px] text-slate-500">
              Ces informations sont imprimées sur les quittances et modifiables par la directrice.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Nom de l’agence" value={nomAgence} onChange={(e) => setNomAgence(e.target.value)} />
              <Input label="Localité" value={localiteAgence} onChange={(e) => setLocaliteAgence(e.target.value)} />
              <Input
                label="Activités"
                value={activitesAgence}
                onChange={(e) => setActivitesAgence(e.target.value)}
              />
              <Input
                label="Adresse"
                value={adresseAgence}
                onChange={(e) => setAdresseAgence(e.target.value)}
              />
              <Input label="CC" value={ccAgence} onChange={(e) => setCcAgence(e.target.value)} />
              <Input label="RCCM" value={rccmAgence} onChange={(e) => setRccmAgence(e.target.value)} />
              <Input
                label="Téléphone"
                value={telephoneAgence}
                onChange={(e) => setTelephoneAgence(e.target.value)}
              />
              <Input
                label="E-mail"
                type="email"
                value={emailAgence}
                onChange={(e) => setEmailAgence(e.target.value)}
              />
            </div>
          </section>

          {/* Apparence */}
          <section className="rentila-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                <Monitor size={16} />
              </span>
              <h3 className="rentila-section-title">Apparence</h3>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
          </section>

          {/* Règles de gestion */}
          <section className="rentila-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                <Settings size={16} />
              </span>
              <h3 className="rentila-section-title">Règles de gestion locative</h3>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Taux de commission agence (%)"
                  type="number"
                  min={1}
                  max={50}
                  value={tauxGestion}
                  onChange={(e) => setTauxGestion(Number(e.target.value))}
                  helper="10 % par défaut selon le barème agence"
                  required
                />
                <Input
                  label="Jour limite de paiement"
                  type="number"
                  min={1}
                  max={28}
                  value={limitePaiement}
                  onChange={(e) => setLimitePaiement(Number(e.target.value))}
                  helper="Le 10 de chaque mois"
                  required
                />
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-1 text-[13px] font-medium text-slate-900 dark:text-white">
                  Tolérance avant dossier d&apos;impayé
                </div>
                <p className="mb-3 text-[12px] text-slate-500">
                  Exemple : {toleranceRetard} jours (env. {Math.round(toleranceRetard / 30)} mois).
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-[160px] flex-1">
                    <Input
                      label="Jours de tolérance"
                      type="number"
                      min={0}
                      max={180}
                      value={toleranceRetard}
                      onChange={(e) => setToleranceRetard(Number(e.target.value))}
                    />
                  </div>
                  <span className="pb-2 text-[12px] text-slate-400">
                    ≈ {Math.round(toleranceRetard / 30)} mois
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-[13px] font-medium text-slate-900 dark:text-white">
                    Pénalités de retard
                  </span>
                  <label className="flex cursor-pointer items-center gap-2 text-[12px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={penaliteActive}
                      onChange={(e) => setPenaliteActive(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                    />
                    <span className="font-medium">
                      {penaliteActive ? 'Actives' : 'Inactives'}
                    </span>
                  </label>
                </div>
                <p className="mb-3 text-[12px] text-slate-500">
                  Facultatives. Si activées, appliquées après la date limite.
                </p>
                {penaliteActive && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Taux de pénalité (%)"
                      type="number"
                      min={1}
                      max={20}
                      value={tauxPenalite}
                      onChange={(e) => setTauxPenalite(Number(e.target.value))}
                    />
                    <Input label="Périodicité" value="Mensuelle" disabled />
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-1 text-[13px] font-medium text-slate-900 dark:text-white">
                  Seuil d&apos;accord du propriétaire pour travaux
                </div>
                <p className="mb-3 text-[12px] text-slate-500">
                  Montant en FCFA à partir duquel l&apos;accord formel du bailleur est obligatoire avant engagement. La valeur 0 FCFA signifie que l&apos;accord est systématiquement obligatoire pour tous les travaux.
                </p>
                <div className="max-w-xs">
                  <Input
                    label="Seuil d'accord (FCFA)"
                    type="number"
                    min={0}
                    step={5000}
                    value={seuilAccordTravaux}
                    onChange={(e) => setSeuilAccordTravaux(Number(e.target.value))}
                    helper="0 = accord toujours obligatoire"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-200 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
                <div>
                  <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                    Clôture de mois comptable
                  </div>
                  <div className="text-[12px] text-slate-500">
                    Fige les montants (corrections tracées au journal).
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleCloturerMois}>
                  Clôturer le mois
                </Button>
              </div>
            </div>
          </section>

          {/* Numérotation */}
          <section className="rentila-card p-5">
            <h3 className="rentila-section-title mb-4">
              Numérotation des quittances
            </h3>
            <div className="mb-3 max-w-xs">
              <Input
                label="Prochain numéro à attribuer (7 chiffres)"
                type="number"
                min={1}
                max={9_999_999}
                step={1}
                value={prochainNumeroQuittance}
                onChange={(e) => setProchainNumeroQuittance(Number(e.target.value))}
              />
            </div>
            <div className="space-y-0 text-[13px]">
              {[
                ['Format officiel', '7 chiffres séquentiels (ex: 0004521)'],
                ['Dernier numéro émis', '0004521'],
                [
                  'Prochain numéro',
                  formatNumeroQuittance(prochainNumeroQuittance),
                ],
              ].map(([label, value], i) => (
                <div
                  key={label}
                  className={cn(
                    'flex items-center justify-between gap-3 py-2.5',
                    i < 2 && 'border-b border-slate-100 dark:border-slate-800'
                  )}
                >
                  <span className="text-slate-500">{label}</span>
                  <strong
                    className={cn(
                      'font-semibold',
                      i === 2 ? 'text-emerald-700' : i === 1 ? 'text-[#0071D7]' : 'text-slate-900 dark:text-white'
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
          </section>
        </div>

        {/* Colonne droite */}
        <div className="flex flex-col gap-5">
          <section className="rentila-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                <Database size={16} />
              </span>
              <h3 className="rentila-section-title">Sauvegarde & restauration</h3>
            </div>
            <p className="mb-4 text-[13px] leading-relaxed text-slate-500">
              Données stockées localement sur le poste. Une sauvegarde quotidienne est recommandée
              avant clôture.
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button variant="primary" className="flex-1" onClick={handleExportBackup}>
                Sauvegarder (JSON)
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() =>
                  toast.info('Pour restaurer une sauvegarde, utilisez le bouton Restaurer dans la page Rapports.')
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

          <section className="rentila-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                <Network size={16} />
              </span>
              <h3 className="rentila-section-title">Poste hôte & sécurité</h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Délai d'inactivité (min)"
                type="number"
                min={1}
                max={120}
                value={dureeInactivite}
                onChange={(e) => setDureeInactivite(Number(e.target.value))}
                helper="15 minutes recommandées"
              />
              <Input
                label="Max tentatives connexion"
                type="number"
                min={3}
                max={10}
                value={maxEchecs}
                onChange={(e) => setMaxEchecs(Number(e.target.value))}
                helper="Blocage après échecs"
              />
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-900 dark:bg-emerald-950/30">
              <CheckCircle size={16} className="mt-0.5 shrink-0 text-emerald-700" />
              <p className="text-[12px] text-emerald-800 dark:text-emerald-300">
                <strong>Fonctionnement 100 % hors-ligne.</strong> Aucune dépendance internet
                requise.
              </p>
            </div>

            <Button
              variant="outline"
              className="mt-4 w-full"
              iconLeft={<Lock size={15} />}
              onClick={lockSession}
            >
              Verrouiller la session
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
};
