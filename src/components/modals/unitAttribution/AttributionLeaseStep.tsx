import React from 'react';
import { Input } from '@/components/ui/Input';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';

interface AttributionLeaseStepProps {
  dateEntree: string;
  setDateEntree: (value: string) => void;
  dureeMois: number;
  setDureeMois: (value: number) => void;
  loyerConvenu: number;
  setLoyerConvenu: (value: number) => void;
  fraisEntree: number;
  setFraisEntree: (value: number) => void;
  moisCaution: number;
  setMoisCaution: (value: number) => void;
  moisAvance: number;
  setMoisAvance: (value: number) => void;
  dateSortie?: string;
  montantCaution: number;
  montantAvance: number;
  modeVersementEntree: 'COMBINE' | 'SEPARE';
  setModeVersementEntree: (value: 'COMBINE' | 'SEPARE') => void;
  nombreParties: 2 | 3;
  setNombreParties: (value: 2 | 3) => void;
  partDemarcheur: number;
  setPartDemarcheur: (value: number) => void;
  partProprietaire: number;
  setPartProprietaire: (value: number) => void;
  partEntreprise: number;
  setPartEntreprise: (value: number) => void;
  validationFrais: { valide: boolean; message?: string };
}

export const AttributionLeaseStep: React.FC<AttributionLeaseStepProps> = ({
  dateEntree,
  setDateEntree,
  dureeMois,
  setDureeMois,
  loyerConvenu,
  setLoyerConvenu,
  fraisEntree,
  setFraisEntree,
  moisCaution,
  setMoisCaution,
  moisAvance,
  setMoisAvance,
  dateSortie,
  montantCaution,
  montantAvance,
  modeVersementEntree,
  setModeVersementEntree,
  nombreParties,
  setNombreParties,
  partDemarcheur,
  setPartDemarcheur,
  partProprietaire,
  setPartProprietaire,
  partEntreprise,
  setPartEntreprise,
  validationFrais,
}) => (
  <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <Input
        label="Date d'entrée"
        type="date"
        value={dateEntree}
        onChange={(event) => setDateEntree(event.target.value)}
        required
      />
      <Input
        label="Durée (mois)"
        type="number"
        min={1}
        max={120}
        value={dureeMois}
        onChange={(event) => setDureeMois(Number(event.target.value))}
        helper={dateSortie ? `Fin prévue : ${formatDateFR(dateSortie)}` : undefined}
      />
      <Input
        label="Loyer mensuel (FCFA)"
        type="number"
        min={1}
        step={1000}
        value={loyerConvenu}
        onChange={(event) => setLoyerConvenu(Number(event.target.value))}
        required
      />
      <Input
        label="Frais d'entrée (FCFA)"
        type="number"
        min={0}
        step={1000}
        value={fraisEntree}
        onChange={(event) => setFraisEntree(Number(event.target.value))}
      />
      <Input
        label="Mois de caution"
        type="number"
        min={0}
        max={12}
        value={moisCaution}
        onChange={(event) => setMoisCaution(Number(event.target.value))}
        helper={`Montant : ${formatFCFA(montantCaution)}`}
      />
      <Input
        label="Mois d'avance"
        type="number"
        min={0}
        max={12}
        value={moisAvance}
        onChange={(event) => setMoisAvance(Number(event.target.value))}
        helper={`Montant : ${formatFCFA(montantAvance)}`}
      />
    </div>

    <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <legend className="px-1 text-[12px] font-medium text-slate-700 dark:text-slate-300">
        Versement à l&apos;entrée
      </legend>
      <div className="space-y-2">
        <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
          <input
            type="radio"
            name="modeVersementAttribution"
            checked={modeVersementEntree === 'COMBINE'}
            onChange={() => setModeVersementEntree('COMBINE')}
          />
          Un seul versement caution + avance (une quittance)
        </label>
        <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
          <input
            type="radio"
            name="modeVersementAttribution"
            checked={modeVersementEntree === 'SEPARE'}
            onChange={() => setModeVersementEntree('SEPARE')}
          />
          Versements séparés (une quittance par versement)
        </label>
      </div>
    </fieldset>

    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-semibold">Répartition des frais d&apos;entrée</div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setNombreParties(2)}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
              nombreParties === 2
                ? 'border-[#0071D7] bg-[#0071D7] text-white'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            2 parties
          </button>
          <button
            type="button"
            onClick={() => setNombreParties(3)}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
              nombreParties === 3
                ? 'border-[#0071D7] bg-[#0071D7] text-white'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            3 parties
          </button>
        </div>
      </div>
      <div
        className={`mt-3 grid gap-3 ${nombreParties === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
      >
        <Input
          label="Part démarcheur"
          type="number"
          value={partDemarcheur}
          onChange={(event) => setPartDemarcheur(Number(event.target.value))}
        />
        <Input
          label="Part propriétaire"
          type="number"
          value={partProprietaire}
          onChange={(event) => setPartProprietaire(Number(event.target.value))}
        />
        {nombreParties === 3 && (
          <Input
            label="Part entreprise"
            type="number"
            value={partEntreprise}
            onChange={(event) => setPartEntreprise(Number(event.target.value))}
          />
        )}
      </div>
      <p
        className={`mt-2 text-[12px] font-medium ${validationFrais.valide ? 'text-emerald-700' : 'text-red-600'}`}
      >
        {validationFrais.valide
          ? `Répartition conforme (${formatFCFA(fraisEntree)}).`
          : validationFrais.message}
      </p>
    </div>
  </div>
);
