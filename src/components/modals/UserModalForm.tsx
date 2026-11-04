import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Role, Utilisateur } from '@/types';

interface UserModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (user: Omit<Utilisateur, 'id' | 'echecsConnexion' | 'bloque' | 'actif'>) => void;
  roles: Role[];
  initialData?: Utilisateur | null;
}

export const UserModalForm: React.FC<UserModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  roles,
  initialData,
}) => {
  const [identifiant, setIdentifiant] = useState(initialData?.identifiant || '');
  const [nom, setNom] = useState(initialData?.nom || '');
  const [prenom, setPrenom] = useState(initialData?.prenom || '');
  const [roleId, setRoleId] = useState<number>(initialData?.role.id || (roles[1]?.id ?? 2));
  const [motDePasse, setMotDePasse] = useState(initialData?.motDePasse || 'bonoua2026');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifiant.trim() || !nom.trim() || !prenom.trim() || !motDePasse) return;

    const selectedRole = roles.find((r) => r.id === Number(roleId)) || roles[0];

    // Conforme au modèle Utilisateur du diagramme de classes
    onSubmit({
      identifiant: identifiant.trim().toLowerCase(),
      nom: nom.trim(),
      prenom: prenom.trim(),
      role: selectedRole,
      motDePasse,
      proprietesAutorisees: initialData?.proprietesAutorisees || [],
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Modifier l'utilisateur" : "Créer un utilisateur agence"}
      subtitle="Les comptes sont créés par la directrice (Mme Guei) pour chaque collaborateur."
      maxWidth="540px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            {initialData ? 'Enregistrer' : 'Créer le compte'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Identifiant de connexion"
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            placeholder="ex: p.koffi"
            required
          />
          <Select
            label="Rôle attribué"
            value={roleId}
            onChange={(e) => setRoleId(Number(e.target.value))}
            options={roles.map((r) => ({
              value: r.id,
              label: `${r.nom}`,
            }))}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Nom"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="ex: KOFFI"
            required
          />
          <Input
            label="Prénom"
            value={prenom}
            onChange={(e) => setPrenom(e.target.value)}
            placeholder="ex: Patrick"
            required
          />
        </div>

        <Input
          label="Mot de passe initial"
          type="text"
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          placeholder="ex: Pass2026!"
          helper="L'utilisateur pourra le modifier lors de sa première utilisation."
          required
        />
      </form>
    </Modal>
  );
};
