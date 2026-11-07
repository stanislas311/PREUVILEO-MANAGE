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
            Enregistrer ({selectedIds.length === 0 ? 'Toutes' : `${selectedIds.length} sélectionnée(s)`})
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-500">
            {selectedIds.length === 0
              ? 'Aucune restriction (accès complet à toutes les propriétés)'
              : `${selectedIds.length} sur ${proprietes.length} propriétés autorisées`}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleSelectAll}>
              Tout cocher
            </Button>
            <Button variant="outline" size="sm" onClick={handleClearAll}>
              Tout décocher (Accès total)
            </Button>
          </div>
        </div>

        <div className="max-h-[340px] overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {proprietes.map((prop) => {
            const isChecked = selectedIds.includes(prop.id);
            return (
              <label
                key={prop.id}
                className={`flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                  isChecked ? 'bg-sky-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleProperty(prop.id)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {prop.nom}
                  </div>
                  <div className="text-xs text-slate-500">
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
