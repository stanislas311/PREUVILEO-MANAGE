import React from 'react';
import { Input } from '@/components/ui/Input';
import type { Mandat, Proprietaire } from '@/types';
import { Info, ShieldCheck } from 'lucide-react';
import { ETATS_GENERAUX, LOCALITES_SUGGEREES } from './model';

export interface PropertyInfoTabProps {
  nom: string;
  setNom: (value: string) => void;
  code: string;
  setCode: (value: string) => void;
  localite: string;
  setLocalite: (value: string) => void;
  adresse: string;
  setAdresse: (value: string) => void;
  etatGeneral: string;
  setEtatGeneral: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
  estRamiaGroup: boolean;
  setEstRamiaGroup: (value: boolean) => void;
  proprietaireId: number | '';
  setProprietaireId: (value: number | '') => void;
  proprietairesTiers: Proprietaire[];
  mandatActif: Mandat | null;
  onRequestNewOwner?: () => void;
}

export const PropertyInfoTab: React.FC<PropertyInfoTabProps> = ({
  nom,
  setNom,
  code,
  setCode,
  localite,
  setLocalite,
  adresse,
  setAdresse,
  etatGeneral,
  setEtatGeneral,
  notes,
  setNotes,
  estRamiaGroup,
  setEstRamiaGroup,
  proprietaireId,
  setProprietaireId,
  proprietairesTiers,
  mandatActif,
  onRequestNewOwner,
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label="Nom du bien / résidence"
          placeholder="ex: Résidence Comoé"
          value={nom}
          onChange={(event) => setNom(event.target.value)}
          required
        />
        <Input
          label="Code référence (auto)"
          placeholder="ex: BIEN-0014"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Input
            label="Localité"
            list="localites-suggestions"
            value={localite}
            onChange={(event) => setLocalite(event.target.value)}
            required
          />
          <datalist id="localites-suggestions">
            {LOCALITES_SUGGEREES.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </div>
        <Input
          label="Adresse ou repère géographique"
          placeholder="ex: Quartier Résidentiel, carrefour Bananeraie"
          value={adresse}
          onChange={(event) => setAdresse(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="etat-general-propriete"
            className="text-[13px] font-medium text-slate-600 dark:text-slate-300"
          >
            État général du bâtiment
          </label>
          <select
            id="etat-general-propriete"
            value={etatGeneral}
            onChange={(event) => setEtatGeneral(event.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {ETATS_GENERAUX.map((etat) => (
              <option key={etat} value={etat}>
                {etat}
              </option>
            ))}
          </select>
        </div>
        <Input
          label="Notes & observations"
          placeholder="ex: Sécurité 24h/24, portail automatique"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={estRamiaGroup}
            onChange={(event) => setEstRamiaGroup(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
          />
          <div>
            <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
              Propriété de RAMIA GROUP elle-même (patrimoine propre)
            </span>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              Cochez si cet immeuble appartient directement à l’agence RAMIA GROUP SARLU.
            </p>
          </div>
        </label>

        {estRamiaGroup ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-[13px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <ShieldCheck size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>Patrimoine propre :</strong> Aucun mandat, aucun frais d’agence,
              aucun versement.
            </span>
          </div>
        ) : (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <label
                htmlFor="proprietaire-propriete"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-300"
              >
                Propriétaire bailleur <span className="text-red-500">*</span>
              </label>
              {onRequestNewOwner && (
                <button
                  type="button"
                  onClick={onRequestNewOwner}
                  className="text-[12px] font-medium text-[#0071D7] hover:underline dark:text-[#7DC4FB]"
                >
                  + Créer un nouveau propriétaire
                </button>
              )}
            </div>

            <select
              id="proprietaire-propriete"
              value={proprietaireId}
              onChange={(event) => setProprietaireId(Number(event.target.value) || '')}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">-- Sélectionner un propriétaire --</option>
              {proprietairesTiers.map((proprietaire) => (
                <option key={proprietaire.id} value={proprietaire.id}>
                  {proprietaire.nom} {proprietaire.prenom || ''} ({proprietaire.code} ·{' '}
                  {proprietaire.telephone})
                </option>
              ))}
            </select>

            {proprietaireId && (
              <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[12px] text-blue-900 dark:border-blue-900/30 dark:bg-blue-950/30 dark:text-blue-200">
                <Info size={16} className="shrink-0 text-[#0071D7]" />
                <div>
                  {mandatActif ? (
                    <span>
                      Mandat actif <strong>#{mandatActif.id}</strong> · Taux de commission
                      de gestion : <strong>{mandatActif.tauxCommission}%</strong> (valable
                      jusqu’au {mandatActif.dateFin})
                    </span>
                  ) : (
                    <span>
                      Aucun mandat actif rattaché pour le moment (le taux standard de
                      gestion sera appliqué).
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
