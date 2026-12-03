import React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Save, Settings } from 'lucide-react';

interface SettingsRulesFormProps {
  canModifySettings: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCloturer: () => void;
  tauxGestion: number;
  setTauxGestion: (value: number) => void;
  limitePaiement: number;
  setLimitePaiement: (value: number) => void;
  toleranceRetard: number;
  setToleranceRetard: (value: number) => void;
  penaliteActive: boolean;
  setPenaliteActive: (value: boolean) => void;
  tauxPenalite: number;
  setTauxPenalite: (value: number) => void;
  seuilAccordTravaux: number;
  setSeuilAccordTravaux: (value: number) => void;
}

export const SettingsRulesForm: React.FC<SettingsRulesFormProps> = ({
  canModifySettings,
  onSubmit,
  onCloturer,
  tauxGestion,
  setTauxGestion,
  limitePaiement,
  setLimitePaiement,
  toleranceRetard,
  setToleranceRetard,
  penaliteActive,
  setPenaliteActive,
  tauxPenalite,
  setTauxPenalite,
  seuilAccordTravaux,
  setSeuilAccordTravaux,
}) => (
  <form onSubmit={onSubmit} className="rentila-card p-5 sm:p-6">
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
        <Settings size={16} />
      </span>
      <h2 className="rentila-section-title">Règles de gestion locative</h2>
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
          disabled={!canModifySettings}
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
          disabled={!canModifySettings}
        />
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="mb-1 text-[13px] font-medium text-slate-900 dark:text-white">
          Tolérance avant dossier d&apos;impayé
        </div>
        <p className="mb-3 text-[12px] text-slate-500 dark:text-slate-400">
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
              disabled={!canModifySettings}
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
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={penaliteActive}
              onChange={(e) => setPenaliteActive(e.target.checked)}
              disabled={!canModifySettings}
              className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
            />
            <span className="font-medium">{penaliteActive ? 'Actives' : 'Inactives'}</span>
          </label>
        </div>
        <p className="mb-3 text-[12px] text-slate-500 dark:text-slate-400">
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
              disabled={!canModifySettings}
            />
            <Input label="Périodicité" value="Mensuelle" disabled />
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="mb-1 text-[13px] font-medium text-slate-900 dark:text-white">
          Seuil d&apos;accord du propriétaire pour travaux
        </div>
        <p className="mb-3 text-[12px] text-slate-500 dark:text-slate-400">
          Montant en FCFA à partir duquel l&apos;accord formel du bailleur est obligatoire avant
          engagement. La valeur 0 FCFA signifie que l&apos;accord est systématiquement obligatoire
          pour tous les travaux.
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
            disabled={!canModifySettings}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-200 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
        <div>
          <div className="text-[13px] font-medium text-slate-900 dark:text-white">
            Clôture de mois comptable
          </div>
          <div className="text-[12px] text-slate-500 dark:text-slate-400">
            Fige les montants (corrections tracées au journal).
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onCloturer}
          disabled={!canModifySettings}
        >
          Clôturer le mois
        </Button>
      </div>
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
);
