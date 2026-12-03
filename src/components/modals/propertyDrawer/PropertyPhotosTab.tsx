import React from 'react';
import { Button } from '@/components/ui/Button';
import { Info, Star, Trash2, Upload } from 'lucide-react';
import type { PhotoDraft } from './model';

export interface PropertyPhotosTabProps {
  photos: PhotoDraft[];
  isCompressing: boolean;
  dragOver: boolean;
  setDragOver: (value: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  handleFileDrop: (event: React.DragEvent<HTMLDivElement>) => void;
  processFiles: (files: FileList | File[]) => void;
  setCoverPhoto: (index: number) => void;
  deletePhoto: (index: number) => void;
  movePhoto: (index: number, direction: 'gauche' | 'droite') => void;
}

export const PropertyPhotosTab: React.FC<PropertyPhotosTabProps> = ({
  photos,
  isCompressing,
  dragOver,
  setDragOver,
  fileInputRef,
  handleFileDrop,
  processFiles,
  setCoverPhoto,
  deletePhoto,
  movePhoto,
}) => {
  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleFileDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragOver
            ? 'border-[#0071D7] bg-[#0071D7]/5'
            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-900'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
          <Upload size={22} />
        </div>
        <div className="mt-3 text-[14px] font-semibold text-slate-800 dark:text-slate-100">
          Glissez-déposez des photos de la propriété ici
        </div>
        <p className="mt-1 text-[12px] text-slate-500">
          Formats acceptés : JPG, PNG, WebP (max 10 Mo par photo, compression WebP
          automatique à 1 600 px).
        </p>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            if (event.target.files) void processFiles(event.target.files);
            event.target.value = '';
          }}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={isCompressing}
          className="mt-3"
          onClick={() => fileInputRef.current?.click()}
        >
          Sélectionner des images
        </Button>
      </div>

      <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-2.5 text-[12px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <Info size={15} className="shrink-0 text-slate-500" />
        <span>
          <strong>Stockage haute capacité IndexedDB :</strong> les photos ne saturent pas le
          quota local et sont intégrées aux exports de sauvegarde JSON.
        </span>
      </div>

      {photos.length === 0 ? (
        <div className="py-6 text-center text-[13px] text-slate-400">
          Aucune photo ajoutée pour l’instant. Une illustration par défaut sera utilisée.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <div
              key={photo.id || `${photo.nomFichier}-${index}`}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={photo.dataUrl}
                  alt={photo.nomFichier}
                  className="h-full w-full object-cover"
                />
                {photo.estCouverture && (
                  <div className="absolute left-2 top-2 rounded-md bg-[#0071D7] px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                    Couverture
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between p-2 text-[11px]">
                <span className="max-w-[100px] truncate text-slate-600 dark:text-slate-300">
                  {photo.nomFichier}
                </span>

                <div className="flex items-center gap-1">
                  {!photo.estCouverture && (
                    <button
                      type="button"
                      onClick={() => setCoverPhoto(index)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                      title="Définir comme photo de couverture"
                      aria-label={`Définir la photo ${index + 1} comme couverture`}
                    >
                      <Star size={14} />
                    </button>
                  )}
                  {index > 0 && (
                    <button
                      type="button"
                      onClick={() => movePhoto(index, 'gauche')}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Déplacer à gauche"
                      aria-label={`Déplacer la photo ${index + 1} à gauche`}
                    >
                      ←
                    </button>
                  )}
                  {index < photos.length - 1 && (
                    <button
                      type="button"
                      onClick={() => movePhoto(index, 'droite')}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Déplacer à droite"
                      aria-label={`Déplacer la photo ${index + 1} à droite`}
                    >
                      →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deletePhoto(index)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                    title="Supprimer la photo"
                    aria-label={`Supprimer la photo ${index + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
