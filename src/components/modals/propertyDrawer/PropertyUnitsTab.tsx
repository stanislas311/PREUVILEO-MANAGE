import React from 'react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import type { Bail } from '@/types';
import { AlertCircle, Copy, Plus, Trash2, Wand2 } from 'lucide-react';
import { ETATS_LOGEMENT, TYPES_LOGEMENT, type LogementDraft } from './model';

export interface PropertyUnitsTabProps {
  logements: LogementDraft[];
  duplicateRefs: Set<string>;
  baux: Bail[];
  nombreLogementsInput: string;
  handleNombreLogementsChange: (value: string) => void;
  showApplyAll: boolean;
  setShowApplyAll: React.Dispatch<React.SetStateAction<boolean>>;
  applyType: string;
  setApplyType: (value: string) => void;
  applyLoyer: string;
  setApplyLoyer: (value: string) => void;
  handleApplyToAll: () => void;
  handleAddUnit: () => void;
  handleDuplicateUnit: (index: number) => void;
  handleDeleteUnit: (index: number) => void;
  handleUnitChange: <K extends keyof LogementDraft>(
    index: number,
    field: K,
    value: LogementDraft[K]
  ) => void;
}

export const PropertyUnitsTab: React.FC<PropertyUnitsTabProps> = ({
  logements,
  duplicateRefs,
  baux,
  nombreLogementsInput,
  handleNombreLogementsChange,
  showApplyAll,
  setShowApplyAll,
  applyType,
  setApplyType,
  applyLoyer,
  setApplyLoyer,
  handleApplyToAll,
  handleAddUnit,
  handleDuplicateUnit,
  handleDeleteUnit,
  handleUnitChange,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex items-center gap-2">
          <label
            htmlFor="nombre-logements"
            className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
          >
            Nombre total de logements :
          </label>
          <input
            id="nombre-logements"
            type="number"
            min={1}
            max={100}
            value={nombreLogementsInput}
            onChange={(event) => handleNombreLogementsChange(event.target.value)}
            className="h-8 w-16 rounded-md border border-slate-200 bg-white text-center text-[13px] font-semibold tabular-nums text-slate-900 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            iconLeft={<Wand2 size={14} />}
            onClick={() => setShowApplyAll((visible) => !visible)}
          >
            Appliquer à tous...
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            iconLeft={<Plus size={14} />}
            onClick={handleAddUnit}
          >
            Ajouter un lot
          </Button>
        </div>
      </div>

      {showApplyAll && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-[13px] dark:border-blue-900/40 dark:bg-blue-950/30">
          <div className="flex items-center gap-2">
            <span className="font-medium text-blue-900 dark:text-blue-200">Type :</span>
            <select
              value={applyType}
              onChange={(event) => setApplyType(event.target.value)}
              className="h-8 rounded-md border border-blue-200 bg-white px-2 text-[12px] text-slate-800 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100"
            >
              {TYPES_LOGEMENT.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-blue-900 dark:text-blue-200">
              Loyer mensuel :
            </span>
            <input
              type="number"
              step={5000}
              value={applyLoyer}
              onChange={(event) => setApplyLoyer(event.target.value)}
              className="h-8 w-28 rounded-md border border-blue-200 bg-white px-2 text-[12px] font-semibold tabular-nums text-slate-800 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100"
            />
            <span className="text-[12px] text-slate-500">FCFA</span>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            className="h-8 text-xs"
            onClick={handleApplyToAll}
          >
            Confirmer sur les {logements.length} lots
          </Button>
        </div>
      )}

      {duplicateRefs.size > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[12px] text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle size={16} className="shrink-0" />
          <span>
            Références dupliquées :{' '}
            <strong>{Array.from(duplicateRefs).join(', ')}</strong>. Chaque logement doit
            avoir une référence unique.
          </span>
        </div>
      )}

      <div className="space-y-3">
        {logements.map((logement, index) => {
          const reference = logement.reference.trim().toUpperCase();
          const estDupliquee = duplicateRefs.has(reference);
          const statutAffiche = logement.id
            ? getStatutLogementDerive(
                { id: logement.id, statut: logement.statut },
                baux
              )
            : logement.statut;

          return (
            <div
              key={logement.id ?? `nouveau-${index}`}
              className={`relative rounded-xl border p-3 transition-colors ${
                estDupliquee
                  ? 'border-red-300 bg-red-50/20 dark:border-red-800 dark:bg-red-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-[12px] dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {index + 1}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Lot #{index + 1}
                  </span>
                  <Badge variant={statutAffiche === 'OCCUPE' ? 'actif' : 'neutre'}>
                    {statutAffiche === 'OCCUPE' ? 'Occupé' : 'Vacant'}
                  </Badge>
                  {logement.aConfigurer && (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      À configurer
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDuplicateUnit(index)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                    title="Dupliquer ce logement"
                  >
                    <Copy size={13} />
                    <span>Dupliquer</span>
                  </button>
                  {logements.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUnit(index)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                      title="Supprimer ce logement"
                    >
                      <Trash2 size={13} />
                      <span>Supprimer</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Référence lot <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    aria-label={`Référence du logement ${index + 1}`}
                    value={logement.reference}
                    onChange={(event) =>
                      handleUnitChange(index, 'reference', event.target.value)
                    }
                    className={`h-8 w-full rounded-md border px-2 text-[12px] font-medium outline-none transition-colors dark:bg-slate-950 ${
                      estDupliquee
                        ? 'border-red-500 bg-red-50 text-red-900'
                        : 'border-slate-200 text-slate-900 focus:border-[#0071D7] dark:border-slate-700 dark:text-slate-100'
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Type de bien
                  </label>
                  <select
                    aria-label={`Type du logement ${index + 1}`}
                    value={logement.type}
                    onChange={(event) =>
                      handleUnitChange(index, 'type', event.target.value)
                    }
                    className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {TYPES_LOGEMENT.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Loyer de base (FCFA)
                  </label>
                  <input
                    type="number"
                    step={1000}
                    min={0}
                    aria-label={`Loyer du logement ${index + 1}`}
                    value={logement.loyerMensuel}
                    onChange={(event) =>
                      handleUnitChange(
                        index,
                        'loyerMensuel',
                        parseInt(event.target.value, 10) || 0
                      )
                    }
                    className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] font-semibold tabular-nums text-slate-900 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    État du logement
                  </label>
                  <select
                    aria-label={`État du logement ${index + 1}`}
                    value={logement.etat}
                    onChange={(event) =>
                      handleUnitChange(index, 'etat', event.target.value)
                    }
                    className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {ETATS_LOGEMENT.map((etat) => (
                      <option key={etat} value={etat}>
                        {etat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                    Compteur CIE (Électricité)
                  </label>
                  <input
                    type="text"
                    placeholder="ex: CIE-048210"
                    aria-label={`Compteur CIE du logement ${index + 1}`}
                    value={logement.compteurElectricite}
                    onChange={(event) =>
                      handleUnitChange(index, 'compteurElectricite', event.target.value)
                    }
                    className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                    Compteur SODECI (Eau)
                  </label>
                  <input
                    type="text"
                    placeholder="ex: SOD-11849"
                    aria-label={`Compteur SODECI du logement ${index + 1}`}
                    value={logement.compteurEau}
                    onChange={(event) =>
                      handleUnitChange(index, 'compteurEau', event.target.value)
                    }
                    className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                    Taux spécifique (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    placeholder="Défaut"
                    aria-label={`Taux spécifique du logement ${index + 1}`}
                    value={logement.tauxCommissionSpecifique}
                    onChange={(event) =>
                      handleUnitChange(
                        index,
                        'tauxCommissionSpecifique',
                        event.target.value
                      )
                    }
                    className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  />
                </div>

                <div className="flex items-center pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={logement.aConfigurer}
                      onChange={(event) =>
                        handleUnitChange(index, 'aConfigurer', event.target.checked)
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                    />
                    <span>Marquer « à configurer »</span>
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
