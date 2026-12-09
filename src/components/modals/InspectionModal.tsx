import React, { useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Camera, Image as ImageIcon, X } from 'lucide-react';
import { EtatDesLieux, TypeEtatDesLieux } from '@/types';

interface InspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    inspection: Omit<EtatDesLieux, 'id' | 'photos'>,
    photos: File[],
  ) => void | Promise<void>;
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
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [observations, setObservations] = useState<string>('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    try {
      await onSubmit(
        {
          bailId,
          type,
          date,
          observations: observations.trim(),
          responsableId: 1,
        },
        photos,
      );
      onClose();
    } catch {
      // L'appelant affiche le message d'erreur et le formulaire reste ouvert.
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={type === 'ENTREE' ? "État des lieux d'entrée" : "État des lieux de sortie"}
      subtitle={`Logement ${logementDesignation}, Locataire ${locataireNom}`}
      maxWidth="600px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button" loading={envoi}>
            Enregistrer l&apos;état des lieux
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

        <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/80 px-4 py-4 text-center text-[12px] text-slate-500 dark:border-slate-700 dark:bg-slate-950/40">
          <Camera size={22} className="mx-auto mb-2 text-[#0071D7]" />
          <div className="font-semibold text-slate-900 dark:text-white">Photos de l&apos;état des lieux</div>
          <div className="mt-1">
            Ajoutez des clichés horodatés (JPG, PNG ou WebP, 5 Mo maximum chacun).
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              const selection = Array.from(event.target.files ?? []);
              setPhotos((precedent) => [...precedent, ...selection]);
              event.target.value = '';
            }}
          />
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconLeft={<ImageIcon size={14} />}
              onClick={() => inputRef.current?.click()}
            >
              Ajouter des photos
            </Button>
            <span className="text-[11px] text-slate-400">
              {photos.length ? `${photos.length} photo(s) sélectionnée(s)` : 'Aucune photo sélectionnée'}
            </span>
          </div>
          {photos.length > 0 && (
            <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
              {photos.map((photo, index) => (
                <li
                  key={`${photo.name}:${photo.size}:${photo.lastModified}`}
                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
                >
                  <span className="truncate">{photo.name}</span>
                  <button
                    type="button"
                    onClick={() => setPhotos((precedent) => precedent.filter((_, i) => i !== index))}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    aria-label={`Retirer ${photo.name}`}
                  >
                    <X size={11} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>
    </Modal>
  );
};
