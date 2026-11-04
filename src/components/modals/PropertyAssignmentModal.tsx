import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Propriete, Utilisateur } from '@/types';

interface PropertyAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (userId: number, proprietesAutorisees: number[]) => void;
  user: Utilisateur;
  proprietes: Propriete[];
}

/**
 * Modale d'affectation de propriétés autorisées (US-061).
 * Permet de restreindre l'accès d'un gestionnaire ou comptable à certaines propriétés spécifiques.
 * Si la liste est vide, l'utilisateur a accès à toutes les propriétés (comportement direction).
 */
export const PropertyAssignmentModal: React.FC<PropertyAssignmentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  user,
  proprietes,
}) => {
  const [selectedIds, setSelectedIds] = useState<number[]>(
    user.proprietesAutorisees || []
  );

  const toggleProperty = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((pId) => pId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedIds(proprietes.map((p) => p.id));
  };

  const handleClearAll = () => {
    setSelectedIds([]);
  };

  const handleSubmit = () => {
    onSubmit(user.id, selectedIds);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Périmètre des propriétés autorisées"
      subtitle={`Définissez les propriétés gérées par ${user.prenom} ${user.nom} (${user.role.nom}).`}
      maxWidth="580px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Enregistrer le périmètre ({selectedIds.length === 0 ? 'Toutes' : `${selectedIds.length} sélectionnée(s)`})
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '13px', color: '#5A6A85' }}>
            {selectedIds.length === 0
              ? 'Aucune restriction (accès complet à toutes les propriétés)'
              : `${selectedIds.length} sur ${proprietes.length} propriétés autorisées`}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="outline" size="sm" onClick={handleSelectAll}>
              Tout cocher
            </Button>
            <Button variant="outline" size="sm" onClick={handleClearAll}>
              Tout décocher (Accès total)
            </Button>
          </div>
        </div>

        <div
          style={{
            maxHeight: '340px',
            overflowY: 'auto',
            border: '1px solid #DDE3F0',
            borderRadius: '8px',
            backgroundColor: '#FFFFFF',
          }}
        >
          {proprietes.map((prop) => {
            const isChecked = selectedIds.includes(prop.id);
            return (
              <label
                key={prop.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '10px 14px',
                  borderBottom: '1px solid #F1F5F9',
                  cursor: 'pointer',
                  backgroundColor: isChecked ? '#EAF0FB' : 'transparent',
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleProperty(prop.id)}
                  style={{ width: '16px', height: '16px', accentColor: '#1565C0' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>
                    {prop.nom}
                  </div>
                  <div style={{ fontSize: '11px', color: '#5A6A85' }}>
                    {prop.localite} · {prop.code}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};
