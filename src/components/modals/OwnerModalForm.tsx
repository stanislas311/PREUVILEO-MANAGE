import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Proprietaire } from '@/types';
import { toast } from 'sonner';

interface OwnerModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (owner: Omit<Proprietaire, 'id' | 'code' | 'archive' | 'dateCreation'>) => void | Promise<void>;
  initialData?: Proprietaire | null;
}

export const OwnerModalForm: React.FC<OwnerModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const [nom, setNom] = useState(initialData?.nom || '');
  const [prenom, setPrenom] = useState(initialData?.prenom || '');
  const [telephone, setTelephone] = useState(initialData?.telephone || '');
  const [telephoneSecondaire, setTelephoneSecondaire] = useState(initialData?.telephoneSecondaire || '');
  const [adresse, setAdresse] = useState(initialData?.adresse || '');
  const [coordonneesPaiement, setCoordonneesPaiement] = useState(initialData?.coordonneesPaiement || '');
  const [estRamiaGroup, setEstRamiaGroup] = useState(
    initialData?.estRamiaGroup || false
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim() || !telephone.trim()) return;

    try {
      await onSubmit({
        nom: nom.trim(),
        prenom: prenom.trim() || undefined,
        telephone: telephone.trim(),
        telephoneSecondaire: telephoneSecondaire.trim() || undefined,
        adresse: adresse.trim() || undefined,
        coordonneesPaiement: coordonneesPaiement.trim() || undefined,
        estRamiaGroup,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le propriétaire.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Modifier le propriétaire' : 'Nouveau propriétaire'}
      subtitle="Enregistrez les informations administratives et bancaires du propriétaire."
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            {initialData ? 'Enregistrer les modifications' : 'Créer le propriétaire'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-900 dark:text-white">
          <input
            type="checkbox"
            checked={estRamiaGroup}
            onChange={(e) => setEstRamiaGroup(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
          />
          Patrimoine propre RAMIA GROUP (sans commission)
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Nom de famille ou Société"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="ex: KOUASSI ou SCI LES PALMIERS"
            required
          />
          <Input
            label="Prénom(s)"
            value={prenom}
            onChange={(e) => setPrenom(e.target.value)}
            placeholder="ex: Jean"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Téléphone principal"
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            placeholder="ex: 07 48 25 16 30"
            required
          />
          <Input
            label="Téléphone secondaire"
            value={telephoneSecondaire}
            onChange={(e) => setTelephoneSecondaire(e.target.value)}
            placeholder="ex: 05 64 18 32 70"
          />
        </div>

        <Input
          label="Adresse géographique / Boîte postale"
          value={adresse}
          onChange={(e) => setAdresse(e.target.value)}
          placeholder="ex: Bonoua, Quartier Résidentiel, BP 12"
        />

        <Input
          label="Coordonnées de versement (RIB / Mobile Money)"
          value={coordonneesPaiement}
          onChange={(e) => setCoordonneesPaiement(e.target.value)}
          placeholder="ex: Wave 07 48 25 16 30 ou CI092 01001 12345678901 23"
          helper="Ce compte sera crédité lors du versement mensuel avant le 15."
        />
      </form>
    </Modal>
  );
};
