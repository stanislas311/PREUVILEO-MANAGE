import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Locataire } from '@/types';

interface TenantModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (tenant: Omit<Locataire, 'id' | 'code' | 'dateCreation'>) => void;
  initialData?: Locataire | null;
}

export const TenantModalForm: React.FC<TenantModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const [nom, setNom] = useState(initialData?.nom || '');
  const [prenom, setPrenom] = useState(initialData?.prenom || '');
  const [telephone, setTelephone] = useState(initialData?.telephone || '');
  const [telephoneSecondaire, setTelephoneSecondaire] = useState(initialData?.telephoneSecondaire || '');
  const [typeIdentite, setTypeIdentite] = useState<string>(
    initialData?.typeIdentite || 'CNI'
  );
  const [numeroIdentite, setNumeroIdentite] = useState(
    initialData?.numeroIdentite || ''
  );
  const [profession, setProfession] = useState(initialData?.profession || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim() || !prenom.trim() || !telephone.trim()) return;

    // Conforme au diagramme de classes et Loi 2013-450
    onSubmit({
      nom: nom.trim(),
      prenom: prenom.trim(),
      telephone: telephone.trim(),
      telephoneSecondaire: telephoneSecondaire.trim() || undefined,
      typeIdentite,
      numeroIdentite: numeroIdentite.trim() || 'C00000000',
      profession: profession.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Modifier la fiche locataire' : 'Nouveau locataire'}
      subtitle="Données d'identification civile et professionnelle requises pour le bail."
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            {initialData ? 'Enregistrer les modifications' : 'Créer le locataire'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Nom de famille"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="ex: KOUAMÉ"
            required
          />
          <Input
            label="Prénom(s)"
            value={prenom}
            onChange={(e) => setPrenom(e.target.value)}
            placeholder="ex: Jean-Luc"
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Téléphone principal"
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            placeholder="ex: 07 48 29 10 02"
            required
          />
          <Input
            label="Téléphone secondaire"
            value={telephoneSecondaire}
            onChange={(e) => setTelephoneSecondaire(e.target.value)}
            placeholder="ex: 05 12 34 56 78"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Type de pièce d'identité"
            value={typeIdentite}
            onChange={(e) => setTypeIdentite(e.target.value)}
            options={[
              { value: 'CNI', label: 'Carte Nationale d\'Identité (CNI)' },
              { value: 'Passeport', label: 'Passeport' },
              { value: 'Attestation', label: 'Attestation d\'identité' },
            ]}
          />
          <Input
            label="Numéro de la pièce"
            value={numeroIdentite}
            onChange={(e) => setNumeroIdentite(e.target.value)}
            placeholder="ex: C0128938210"
            required
          />
        </div>

        <Input
          label="Profession / Fonction"
          value={profession}
          onChange={(e) => setProfession(e.target.value)}
          placeholder="ex: Enseignant, Comptable, Commerçant..."
        />

        <div
          style={{
            fontSize: '11px',
            color: '#5A6A85',
            backgroundColor: '#F8FAFD',
            padding: '10px 14px',
            borderRadius: '6px',
            lineHeight: 1.4,
          }}
        >
          🔒 Conforme à la loi n° 2013-450 sur la protection des données : les informations recueillies sont limitées aux stricts besoins de l'établissement du bail et de la gestion locative.
        </div>
      </form>
    </Modal>
  );
};
