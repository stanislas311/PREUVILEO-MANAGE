import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Propriete, Proprietaire } from '@/types';

interface PropertyModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (prop: Omit<Propriete, 'id' | 'code' | 'archive'>) => void;
  proprietaires: Proprietaire[];
  defaultProprietaireId?: number;
}

export const PropertyModalForm: React.FC<PropertyModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  proprietaires,
  defaultProprietaireId,
}) => {
  const [nom, setNom] = useState('');
  const [proprietaireId, setProprietaireId] = useState<number>(
    defaultProprietaireId || (proprietaires[0]?.id ?? 1)
  );
  const [localite, setLocalite] = useState('Bonoua');
  const [adresse, setAdresse] = useState('');
  const [nombreLogements, setNombreLogements] = useState(6);
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim()) return;

    onSubmit({
      nom: nom.trim(),
      proprietaireId: Number(proprietaireId),
      localite: localite.trim(),
      adresse: adresse.trim() || 'Bonoua',
      nombreLogements: Number(nombreLogements) || 1,
      description: description.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ajouter une propriété / un immeuble"
      subtitle="Créez un ensemble immobilier rattaché à un propriétaire."
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Créer la propriété
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Input
          label="Nom de la propriété / résidence"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder="ex: Résidence Les Palmiers, Résidence Akwaba..."
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Propriétaire bailleur"
            value={proprietaireId}
            onChange={(e) => setProprietaireId(Number(e.target.value))}
            options={proprietaires
              .filter((p) => !p.archive)
              .map((p) => ({
                value: p.id,
                label: `${p.nom} ${p.prenom || ''} ${p.estRamiaGroup ? '(RAMIA GROUP)' : ''}`.trim(),
              }))}
          />
          <Input
            label="Nombre total de logements"
            type="number"
            min={1}
            value={nombreLogements}
            onChange={(e) => setNombreLogements(Number(e.target.value))}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Localité"
            value={localite}
            onChange={(e) => setLocalite(e.target.value)}
            placeholder="ex: Bonoua, Samo, Bassam..."
            required
          />
          <Input
            label="Adresse / Voie"
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            placeholder="ex: Voie des Palmiers, Quartier France..."
          />
        </div>

        <Input
          label="Description / Note interne"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="ex: Construction récente, compteur général d'eau..."
        />
      </form>
    </Modal>
  );
};
