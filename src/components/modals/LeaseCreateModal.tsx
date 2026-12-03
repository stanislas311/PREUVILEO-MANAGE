import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatFCFA } from '@/utils/currency';
import { validerRepartitionFraisEntree } from '@/utils/financialCalculations';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { Bail, Locataire, Logement, Propriete } from '@/types';
import type { LeaseCreatePayload } from '@/services/leaseService';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { toast } from 'sonner';

export type { LeaseCreatePayload };

interface LeaseCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: LeaseCreatePayload) => void | Promise<unknown>;
  locataires: Locataire[];
  logements: Logement[];
  proprietes: Propriete[];
  baux: Bail[];
  defaultLocataireId?: number;
  defaultLogementId?: number;
  defaultDateEntree?: string;
}

export const LeaseCreateModal: React.FC<LeaseCreateModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  locataires,
  logements,
  proprietes,
  baux,
  defaultLocataireId,
  defaultLogementId,
  defaultDateEntree = '2026-11-01',
}) => {
  const [locataireId, setLocataireId] = useState<number>(
    defaultLocataireId || (locataires[0]?.id ?? 1)
  );

  const logementsDisponibles = logements.filter(
    (l) =>
      getStatutLogementDerive(l, baux) === 'VACANT' || l.id === defaultLogementId
  );

  const [logementId, setLogementId] = useState<number>(
    defaultLogementId || (logementsDisponibles[0]?.id ?? (logements[0]?.id ?? 1))
  );

  const selectedLogement = logements.find((l) => l.id === Number(logementId));

  const [dateEntree, setDateEntree] = useState(defaultDateEntree);
  const [dateSortie, setDateSortie] = useState('');
  const [loyerConvenu, setLoyerConvenu] = useState<number>(
    selectedLogement ? selectedLogement.loyerMensuel : 60000
  );
  const [moisCaution, setMoisCaution] = useState(2);
  const [moisAvance, setMoisAvance] = useState(2);
  const [modeVersementEntree, setModeVersementEntree] = useState<'COMBINE' | 'SEPARE'>(
    'COMBINE'
  );
  const [motifsOverrides, setMotifsOverrides] = useState<{
    combinee?: string;
    caution?: string;
    avance?: string;
  }>({});

  useEffect(() => {
    if (!isOpen) return;
    setLocataireId(defaultLocataireId ?? locataires[0]?.id ?? 1);
    setLogementId(
      defaultLogementId ??
        logementsDisponibles[0]?.id ??
        logements[0]?.id ??
        1
    );
    setDateEntree(defaultDateEntree);
    setDateSortie('');
    setMotifsOverrides({});
  }, [isOpen, defaultLocataireId, defaultLogementId, defaultDateEntree]);

  useEffect(() => {
    if (selectedLogement) {
      setLoyerConvenu(selectedLogement.loyerMensuel);
    }
  }, [logementId]);

  const montantFraisEntreeTotal = loyerConvenu;

  // Répartition libre : part démarcheur, part propriétaire, part entreprise
  const [nombreParties, setNombreParties] = useState<2 | 3>(2);
  const [partDemarcheur, setPartDemarcheur] = useState<number>(Math.round(loyerConvenu / 2));
  const [partProprietaire, setPartProprietaire] = useState<number>(loyerConvenu - Math.round(loyerConvenu / 2));
  const [partEntreprise, setPartEntreprise] = useState<number>(0);

  useEffect(() => {
    if (nombreParties === 2) {
      const moitie = Math.floor(loyerConvenu / 2);
      setPartDemarcheur(moitie);
      setPartProprietaire(loyerConvenu - moitie);
      setPartEntreprise(0);
    } else {
      const tiers = Math.floor(loyerConvenu / 3);
      setPartDemarcheur(tiers);
      setPartProprietaire(tiers);
      setPartEntreprise(loyerConvenu - tiers * 2);
    }
  }, [loyerConvenu, nombreParties]);

  const montantCaution = loyerConvenu * moisCaution;
  const montantAvance = loyerConvenu * moisAvance;
  const dateParts = dateEntree.split('-').map(Number);
  const moisAvanceNoms =
    Number.isFinite(dateParts[0]) && Number.isFinite(dateParts[1])
      ? Array.from({ length: Math.max(0, moisAvance) }, (_, index) => {
          const numeroMois = dateParts[1] + index;
          const annee = dateParts[0] + Math.floor((numeroMois - 1) / 12);
          const mois = ((numeroMois - 1) % 12) + 1;
          return formatMoisAnnee(mois, annee).toLocaleLowerCase('fr-FR');
        })
      : [];
  const logementLabel = selectedLogement
    ? `${proprietes.find((p) => p.id === selectedLogement.proprieteId)?.nom ?? ''}, ${selectedLogement.designation}`
    : '';
  const motifsSuggérés = {
    combinee:
      `Avance ${moisAvance} mois + Caution ${moisCaution} mois` +
      (moisAvanceNoms.length ? ` : ${moisAvanceNoms.join(' / ')}` : '') +
      ` · ${logementLabel}`,
    caution: `Caution (${moisCaution} mois) · ${logementLabel}`,
    avance: `Avance ${moisAvance} mois : ${moisAvanceNoms.join(' / ')} · ${logementLabel}`,
  };

  useEffect(() => {
    setMotifsOverrides({});
  }, [logementId, dateEntree, moisCaution, moisAvance]);

  const validationFrais = validerRepartitionFraisEntree(
    loyerConvenu,
    partDemarcheur,
    partProprietaire,
    nombreParties === 3 ? partEntreprise : undefined
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationFrais.valide) {
      toast.error(validationFrais.message);
      return;
    }

    try {
      await onSubmit({
        modeVersementEntree,
        motifsQuittancesEntree: {
          combinee: motifsOverrides.combinee ?? motifsSuggérés.combinee,
          caution: motifsOverrides.caution ?? motifsSuggérés.caution,
          avance: motifsOverrides.avance ?? motifsSuggérés.avance,
        },
        bail: {
          locataireId: Number(locataireId),
          logementId: Number(logementId),
          dateEntree,
          dateSortie: dateSortie ? dateSortie : undefined,
          loyerConvenu: Number(loyerConvenu),
          moisCaution: Number(moisCaution),
          montantCaution: Number(montantCaution),
          moisAvance: Number(moisAvance),
          montantAvance: Number(montantAvance),
          fraisEntree: Number(montantFraisEntreeTotal),
        },
        fraisEntreeSplit: {
          nombreParties,
          partDemarcheur,
          partProprietaire,
          partEntreprise: nombreParties === 3 ? partEntreprise : undefined,
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’activer le bail.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Établir un nouveau contrat de bail"
      subtitle="Affectation d'un logement, conditions financières, caution, avances et frais d'entrée."
      maxWidth="680px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            type="button"
            disabled={!validationFrais.valide}
          >
            Valider et activer le bail
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Locataire titulaire"
            value={locataireId}
            onChange={(e) => setLocataireId(Number(e.target.value))}
            options={locataires.map((loc) => ({
              value: loc.id,
              label: `${loc.nom} ${loc.prenom} (${loc.code})`,
            }))}
          />
          <Select
            label="Logement à attribuer"
            value={logementId}
            onChange={(e) => setLogementId(Number(e.target.value))}
            options={logementsDisponibles.map((log) => {
              const prop = proprietes.find((p) => p.id === log.proprieteId);
              return {
                value: log.id,
                label: `${log.designation} · ${prop ? prop.nom : ''} (${formatFCFA(log.loyerMensuel)})`,
              };
            })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Date de prise d'effet (Entrée)"
            type="date"
            value={dateEntree}
            onChange={(e) => setDateEntree(e.target.value)}
            required
          />
          <Input
            label="Date de fin prévue (facultatif)"
            type="date"
            value={dateSortie}
            onChange={(e) => setDateSortie(e.target.value)}
          />
        </div>

        <Input
          label="Loyer mensuel convenu (FCFA)"
          type="number"
          step="1000"
          min="5000"
          value={loyerConvenu}
          onChange={(e) => setLoyerConvenu(Number(e.target.value))}
          required
        />

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40">
          <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
            Caution & avances de loyer
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Nombre de mois de caution"
                type="number"
                min={0}
                max={12}
                value={moisCaution}
                onChange={(e) => setMoisCaution(Number(e.target.value))}
              />
              <div className="mt-1 text-[12px] font-medium text-[#0071D7]">
                Montant caution : {formatFCFA(montantCaution)}
              </div>
              <fieldset className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <legend className="px-1 text-[12px] font-medium text-slate-700 dark:text-slate-300">
                  Versement à l&apos;entrée
                </legend>
                <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                  <input
                    type="radio"
                    name="modeVersementEntree"
                    checked={modeVersementEntree === 'COMBINE'}
                    onChange={() => setModeVersementEntree('COMBINE')}
                  />
                  Un seul versement caution + avance (une quittance)
                </label>
                <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                  <input
                    type="radio"
                    name="modeVersementEntree"
                    checked={modeVersementEntree === 'SEPARE'}
                    onChange={() => setModeVersementEntree('SEPARE')}
                  />
                  Versements séparés (une quittance par versement)
                </label>
              </fieldset>
            </div>
            <div>
              <Input
                label="Nombre de mois d'avance"
                type="number"
                min={0}
                max={12}
                value={moisAvance}
                onChange={(e) => setMoisAvance(Number(e.target.value))}
              />
              <div className="mt-1 text-[12px] font-medium text-[#0071D7]">
                Montant avance : {formatFCFA(montantAvance)}
              </div>
              <div className="space-y-2">
                {modeVersementEntree === 'COMBINE' ? (
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300">
                    Motif de la quittance combinée (modifiable avant émission)
                    <textarea
                      className="mt-1.5 min-h-16 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-normal text-slate-800 outline-none focus:border-[#0071D7] focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      value={motifsOverrides.combinee ?? motifsSuggérés.combinee}
                      onChange={(event) =>
                        setMotifsOverrides((current) => ({ ...current, combinee: event.target.value }))
                      }
                    />
                  </label>
                ) : (
                  <>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300">
                      Motif de la quittance de caution
                      <textarea
                        className="mt-1.5 min-h-16 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-normal text-slate-800 outline-none focus:border-[#0071D7] focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        value={motifsOverrides.caution ?? motifsSuggérés.caution}
                        onChange={(event) =>
                          setMotifsOverrides((current) => ({ ...current, caution: event.target.value }))
                        }
                      />
                    </label>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300">
                      Motif de la quittance d&apos;avance
                      <textarea
                        className="mt-1.5 min-h-16 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-normal text-slate-800 outline-none focus:border-[#0071D7] focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        value={motifsOverrides.avance ?? motifsSuggérés.avance}
                        onChange={(event) =>
                          setMotifsOverrides((current) => ({ ...current, avance: event.target.value }))
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
              Frais d&apos;entrée (1 mois = {formatFCFA(montantFraisEntreeTotal)})
            </div>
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
            className={`grid gap-3 ${nombreParties === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}
          >
            <Input
              label="Part Démarcheur (FCFA)"
              type="number"
              value={partDemarcheur}
              onChange={(e) => setPartDemarcheur(Number(e.target.value))}
            />
            <Input
              label="Part Propriétaire (FCFA)"
              type="number"
              value={partProprietaire}
              onChange={(e) => setPartProprietaire(Number(e.target.value))}
            />
            {nombreParties === 3 && (
              <Input
                label="Part Entreprise / Agence (FCFA)"
                type="number"
                value={partEntreprise}
                onChange={(e) => setPartEntreprise(Number(e.target.value))}
              />
            )}
          </div>

          {!validationFrais.valide ? (
            <div className="text-[12px] font-medium text-red-600">{validationFrais.message}</div>
          ) : (
            <div className="text-[12px] font-medium text-emerald-700">
              Répartition conforme ({formatFCFA(montantFraisEntreeTotal)}).
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
