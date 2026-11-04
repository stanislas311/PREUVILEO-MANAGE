import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Logement } from '@/types';

interface UnitModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (unit: Omit<Logement, 'id' | 'code'>) => void;
  proprieteId: number;
  existingCount?: number;
}

export const UnitModalForm: React.FC<UnitModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  proprieteId,
  existingCount = 0,
}) => {
  const [designation, setDesignation] = useState(`Porte ${existingCount + 1}`);
  const [type, setType] = useState('2 pièces');
  const [loyerMensuel, setLoyerMensuel] = useState(60000);
  const [compteurElectricite, setCompteurElectricite] = useState('');
  const [compteurEau, setCompteurEau] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!designation.trim() || loyerMensuel <= 0) return;

    // Strictement conforme au modèle Logement du diagramme de classes
    onSubmit({
      proprieteId,
      designation: designation.trim(),
      type,
      loyerMensuel: Number(loyerMensuel),
      statut: 'VACANT',
      compteurEau: compteurEau.trim() || undefined,
      compteurElectricite: compteurElectricite.trim() || undefined,
      description: description.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ajouter un logement"
      subtitle="Créez une unité locative (appartement, studio, villa) dans cette propriété."
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Créer le logement
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Désignation / Porte / Code"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="ex: PAL-05, Porte 12, Studio A..."
            required
          />
          <Select
            label="Type de logement"
            value={type}
            onChange={(e) => setType(e.target.value)}
            options={[
              { value: 'Studio', label: 'Studio (1 pièce)' },
              { value: '2 pièces', label: '2 pièces (1 chambre)' },
              { value: '3 pièces', label: '3 pièces (2 chambres)' },
              { value: '4 pièces', label: '4 pièces (3 chambres)' },
              { value: 'Villa', label: 'Villa' },
            ]}
          />
        </div>

        <Input
          label="Loyer mensuel prévu (FCFA)"
          type="number"
          step="1000"
          min="5000"
          value={loyerMensuel}
          onChange={(e) => setLoyerMensuel(Number(e.target.value))}
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Compteur Électricité (CIE)"
            value={compteurElectricite}
            onChange={(e) => setCompteurElectricite(e.target.value)}
            placeholder="ex: CIE-4401"
          />
          <Input
            label="Compteur Eau (SODECI)"
            value={compteurEau}
            onChange={(e) => setCompteurEau(e.target.value)}
            placeholder="ex: CE-9811"
          />
        </div>

        <Input
          label="Description / Équipements"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="ex: Balcon privatif, placards intégrés..."
        />
      </form>
    </Modal>
  );
};
