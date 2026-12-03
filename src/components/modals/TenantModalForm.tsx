import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Locataire } from '@/types';
import { toast } from 'sonner';
import {
  CONFIG_PIECES_IDENTITE,
  getConfigurationPieceIdentite,
  validerPieceIdentite,
} from '@/services/identityDocumentService';

interface TenantModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (tenant: Omit<Locataire, 'id' | 'code' | 'dateCreation'>) => void | Promise<void>;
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
  const [telephoneSecondaire, setTelephoneSecondaire] = useState(
    initialData?.telephoneSecondaire || ''
  );
  const [typeIdentite, setTypeIdentite] = useState<string>(
    initialData?.typeIdentite || 'CNI'
  );
  const [numeroIdentite, setNumeroIdentite] = useState(initialData?.numeroIdentite || '');
  const [dateExpirationPiece, setDateExpirationPiece] = useState(
    initialData?.dateExpirationPiece || ''
  );
  const [dateDelivrancePiece, setDateDelivrancePiece] = useState(
    initialData?.dateDelivrancePiece || ''
  );
  const [profession, setProfession] = useState(initialData?.profession || '');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const configPiece = getConfigurationPieceIdentite(typeIdentite);

  const effacerErreur = (champ: string) => {
    setErreurs((precedent) => ({ ...precedent, [champ]: '' }));
  };

  const handleSubmit = async () => {
    const suivantes: Record<string, string> = {};
    if (!nom.trim()) suivantes.nom = 'Le nom de famille est obligatoire.';
    if (!prenom.trim()) suivantes.prenom = 'Le ou les prénoms sont obligatoires.';
    if (!telephone.trim()) suivantes.telephone = 'Le téléphone principal est obligatoire.';

    const resultatPiece = validerPieceIdentite({
      typeIdentite,
      numeroIdentite,
      dateExpirationPiece,
      dateDelivrancePiece,
    });
    if (!resultatPiece.ok) {
      Object.assign(suivantes, resultatPiece.erreurs);
    }

    if (Object.keys(suivantes).length > 0) {
      setErreurs(suivantes);
      return;
    }
    if (!resultatPiece.ok) return;

    try {
      await onSubmit({
        nom: nom.trim(),
        prenom: prenom.trim(),
        telephone: telephone.trim(),
        telephoneSecondaire: telephoneSecondaire.trim() || undefined,
        typeIdentite: resultatPiece.data.typeIdentite,
        numeroIdentite: resultatPiece.data.numeroIdentite,
        dateExpirationPiece: resultatPiece.data.dateExpirationPiece,
        dateDelivrancePiece: resultatPiece.data.dateDelivrancePiece,
        profession: profession.trim() || undefined,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le locataire.');
      return;
    }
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
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nom de famille"
            value={nom}
            onChange={(event) => {
              setNom(event.target.value);
              effacerErreur('nom');
            }}
            placeholder="ex. KOUAMÉ"
            error={erreurs.nom}
            required
          />
          <Input
            label="Prénom(s)"
            value={prenom}
            onChange={(event) => {
              setPrenom(event.target.value);
              effacerErreur('prenom');
            }}
            placeholder="ex. Jean-Luc"
            error={erreurs.prenom}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Téléphone principal"
            value={telephone}
            onChange={(event) => {
              setTelephone(event.target.value);
              effacerErreur('telephone');
            }}
            placeholder="ex. 07 48 29 10 02"
            error={erreurs.telephone}
            required
          />
          <Input
            label="Téléphone secondaire"
            value={telephoneSecondaire}
            onChange={(event) => setTelephoneSecondaire(event.target.value)}
            placeholder="ex. 05 12 34 56 78"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Type de pièce d'identité"
            value={typeIdentite}
            onChange={(event) => {
              setTypeIdentite(event.target.value);
              setErreurs((precedent) => ({
                ...precedent,
                typeIdentite: '',
                numeroIdentite: '',
                dateExpirationPiece: '',
                dateDelivrancePiece: '',
              }));
            }}
            options={[
              { value: 'CNI', label: CONFIG_PIECES_IDENTITE.CNI.label },
              { value: 'Passeport', label: CONFIG_PIECES_IDENTITE.Passeport.label },
              { value: 'Attestation', label: CONFIG_PIECES_IDENTITE.Attestation.label },
            ]}
            error={erreurs.typeIdentite}
          />
          <Input
            label={configPiece.numeroLabel}
            value={numeroIdentite}
            onChange={(event) => {
              setNumeroIdentite(event.target.value);
              effacerErreur('numeroIdentite');
            }}
            placeholder={configPiece.numeroPlaceholder}
            helper={configPiece.numeroHelper}
            error={erreurs.numeroIdentite}
            required
          />
        </div>

        {configPiece.dateField === 'dateExpirationPiece' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={configPiece.dateLabel}
              type="date"
              value={dateExpirationPiece}
              onChange={(event) => {
                setDateExpirationPiece(event.target.value);
                effacerErreur('dateExpirationPiece');
              }}
              helper={configPiece.dateHelper}
              error={erreurs.dateExpirationPiece}
              required
            />
          </div>
        )}

        {configPiece.dateField === 'dateDelivrancePiece' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={configPiece.dateLabel}
              type="date"
              value={dateDelivrancePiece}
              onChange={(event) => {
                setDateDelivrancePiece(event.target.value);
                effacerErreur('dateDelivrancePiece');
              }}
              helper={configPiece.dateHelper}
              error={erreurs.dateDelivrancePiece}
              required
            />
          </div>
        )}

        <Input
          label="Profession / Fonction"
          value={profession}
          onChange={(event) => setProfession(event.target.value)}
          placeholder="ex. Enseignant, Comptable, Commerçant..."
        />

        <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/40 dark:text-slate-400">
          Conforme à la loi n° 2013-450 sur la protection des données : les informations
          recueillies sont limitées aux stricts besoins de l'établissement du bail et de la
          gestion locative.
        </div>
      </form>
    </Modal>
  );
};
