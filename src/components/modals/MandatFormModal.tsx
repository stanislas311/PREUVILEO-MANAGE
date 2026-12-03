import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Mandat, Proprietaire, Propriete } from '@/types';
import { toast } from 'sonner';

interface MandatFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (mandat: Omit<Mandat, 'id' | 'actif'>) => void | Promise<void>;
  proprietaires: Proprietaire[];
  proprietes: Propriete[];
  defaultProprieteId?: number;
}

export const MandatFormModal: React.FC<MandatFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  proprietaires,
  proprietes,
  defaultProprieteId,
}) => {
  const [proprieteId, setProprieteId] = useState<number>(
    defaultProprieteId || (proprietes[0]?.id ?? 1)
  );

  const selectedPropriete = proprietes.find((p) => p.id === Number(proprieteId));
  const defaultPropId = selectedPropriete ? selectedPropriete.proprietaireId : (proprietaires[0]?.id ?? 1);

  const [proprietaireId, setProprietaireId] = useState<number>(defaultPropId);
  const [dateDebut, setDateDebut] = useState('2026-01-01');
  const [dureeMois, setDureeMois] = useState(24);
  const [dateFin, setDateFin] = useState('2027-12-31');
  const [tauxCommission, setTauxCommission] = useState(10); // 10% standard agence

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateDebut || !dateFin) return;

    // Strictement conforme au modèle Mandat du diagramme de classes
    try {
      await onSubmit({
        proprietaireId: Number(proprietaireId),
        proprieteId: Number(proprieteId),
        dateDebut,
        dureeMois: Number(dureeMois) || 12,
        dateFin,
        tauxCommission: Number(tauxCommission),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le mandat.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Établir un mandat de gestion locative"
      subtitle="Contrat confiant la gestion d'un bien immobilier à l'agence RAMIA GROUP."
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Enregistrer le mandat
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Propriété concernée"
            value={proprieteId}
            onChange={(e) => {
              const pid = Number(e.target.value);
              setProprieteId(pid);
              const prop = proprietes.find((p) => p.id === pid);
              if (prop) setProprietaireId(prop.proprietaireId);
            }}
            options={proprietes.map((prop) => ({
              value: prop.id,
              label: `${prop.nom} (${prop.localite})`,
            }))}
          />
          <Select
            label="Propriétaire mandatant"
            value={proprietaireId}
            onChange={(e) => setProprietaireId(Number(e.target.value))}
            options={proprietaires
              .filter((p) => !p.archive && !p.estRamiaGroup)
              .map((p) => ({
                value: p.id,
                label: `${p.nom} ${p.prenom || ''}`,
              }))}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
          <Input
            label="Date de début"
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            required
          />
          <Input
            label="Durée (mois)"
            type="number"
            min={1}
            value={dureeMois}
            onChange={(e) => setDureeMois(Number(e.target.value))}
            required
          />
          <Input
            label="Date d'échéance"
            type="date"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            required
          />
        </div>

        <Input
          label="Taux de commission agence (%)"
          type="number"
          min={1}
          max={50}
          step={0.5}
          value={tauxCommission}
          onChange={(e) => setTauxCommission(Number(e.target.value))}
          helper="10 % par défaut selon le barème agence"
          required
        />
      </form>
    </Modal>
  );
};
