import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Camera } from 'lucide-react';
import { EtatDesLieux, TypeEtatDesLieux } from '@/types';

interface InspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (inspection: Omit<EtatDesLieux, 'id' | 'photos'>) => void;
  bailId: number;
  logementDesignation: string;
  locataireNom: string;
}

export const InspectionModal: React.FC<InspectionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bailId,
  logementDesignation,
  locataireNom,
}) => {
  const [type, setType] = useState<TypeEtatDesLieux>('ENTREE');
  const [date, setDate] = useState<string>('2026-11-01');
  const [observations, setObservations] = useState<string>(
    'Logement propre, serrures fonctionnelles, peinture neuve. Index CIE : 1420 kWh, SODECI : 315 m³.'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Conforme au modèle EtatDesLieux du diagramme de classes
    onSubmit({
      bailId,
      type,
      date,
      observations: observations.trim(),
      responsableId: 1, // Mme Guei
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={type === 'ENTREE' ? "État des lieux d'entrée" : "État des lieux de sortie"}
      subtitle={`Logement ${logementDesignation} · Locataire ${locataireNom}`}
      maxWidth="600px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Enregistrer l'état des lieux
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Type d'état des lieux"
            value={type}
            onChange={(e) => setType(e.target.value as TypeEtatDesLieux)}
            options={[
              { value: 'ENTREE', label: 'État des lieux d\'entrée' },
              { value: 'SORTIE', label: 'État des lieux de sortie (restitution caution)' },
            ]}
          />
          <Input
            label="Date de réalisation"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <Input
          label="Observations contradictoires & Relevés de compteurs"
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          placeholder="ex: Index CIE, index SODECI, état des serrures, peinture..."
          required
        />

        <div
          style={{
            border: '2px dashed #CBD5E1',
            borderRadius: '8px',
            padding: '16px',
            textAlign: 'center',
            backgroundColor: '#F8FAFD',
            color: '#5A6A85',
            fontSize: '12px',
          }}
        >
          <Camera size={24} color="#1565C0" style={{ margin: '0 auto 6px' }} />
          <div style={{ fontWeight: 600, color: '#0D204C' }}>Photos de l'état des lieux</div>
          <div>En simulation locale, des clichés horodatés sont automatiquement rattachés à ce dossier.</div>
        </div>
      </form>
    </Modal>
  );
};
