import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatFCFA } from '@/utils/currency';
import { validerRepartitionFraisEntree } from '@/utils/financialCalculations';
import { Locataire, Logement, Propriete } from '@/types';
import type { LeaseCreatePayload } from '@/services/leaseService';

export type { LeaseCreatePayload };

interface LeaseCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: LeaseCreatePayload) => void;
  locataires: Locataire[];
  logements: Logement[];
  proprietes: Propriete[];
  defaultLocataireId?: number;
  defaultLogementId?: number;
}

export const LeaseCreateModal: React.FC<LeaseCreateModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  locataires,
  logements,
  proprietes,
  defaultLocataireId,
  defaultLogementId,
}) => {
  const [locataireId, setLocataireId] = useState<number>(
    defaultLocataireId || (locataires[0]?.id ?? 1)
  );

  const logementsDisponibles = logements.filter(
    (l) => l.statut === 'VACANT' || l.id === defaultLogementId
  );

  const [logementId, setLogementId] = useState<number>(
    defaultLogementId || (logementsDisponibles[0]?.id ?? (logements[0]?.id ?? 1))
  );

  const selectedLogement = logements.find((l) => l.id === Number(logementId));

  const [dateEntree, setDateEntree] = useState('2026-11-01');
  const [dateSortie, setDateSortie] = useState('');
  const [loyerConvenu, setLoyerConvenu] = useState<number>(
    selectedLogement ? selectedLogement.loyerMensuel : 60000
  );
  const [moisCaution, setMoisCaution] = useState(2);
  const [moisAvance, setMoisAvance] = useState(2);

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

  const validationFrais = validerRepartitionFraisEntree(
    loyerConvenu,
    partDemarcheur,
    partProprietaire,
    nombreParties === 3 ? partEntreprise : undefined
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationFrais.valide) {
      alert(validationFrais.message);
      return;
    }

    onSubmit({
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
