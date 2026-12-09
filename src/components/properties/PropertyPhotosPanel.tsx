import React, { useEffect, useRef, useState } from 'react';
import type { PhotoProprieteApi } from '@/types';
import {
  ajouterPhotoProprieteApi,
  chargerApercuFichierApi,
  definirPhotoCouvertureApi,
  listerPhotosProprieteApi,
  reorganiserPhotosProprieteApi,
  supprimerPhotoProprieteApi,
} from '@/api/files';
import { Button } from '@/components/ui/Button';
import { Image as ImageIcon, Star, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

interface PropertyPhotosPanelProps {
  proprieteId: number;
  canModify: boolean;
  enabled?: boolean;
}

export const PropertyPhotosPanel: React.FC<PropertyPhotosPanelProps> = ({
  proprieteId,
  canModify,
  enabled = true,
}) => {
  const [photos, setPhotos] = useState<PhotoProprieteApi[]>([]);
  const [apercus, setApercus] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(enabled);
  const [envoi, setEnvoi] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) return;
    let annule = false;
    const urls: string[] = [];
    setChargement(true);
    void listerPhotosProprieteApi(proprieteId)
      .then(async (items) => {
        const entrees = await Promise.all(items.map(async (photo) => {
          const url = await chargerApercuFichierApi(photo.url);
          urls.push(url);
          return [photo.id, url] as const;
        }));
        if (!annule) {
          setPhotos(items);
          setApercus(Object.fromEntries(entrees));
        }
      })
      .catch((error: unknown) => {
        if (!annule) toast.error(error instanceof Error ? error.message : 'Impossible de charger les photos.');
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [proprieteId, enabled, refresh]);

  const ajouter = async (file: File) => {
    setEnvoi(true);
    try {
      await ajouterPhotoProprieteApi(proprieteId, file);
      toast.success('Photo ajoutée.');
      setRefresh((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’ajouter la photo.');
    } finally {
      setEnvoi(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const couverture = async (photoId: string) => {
    try {
      await definirPhotoCouvertureApi(proprieteId, photoId);
      setRefresh((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de changer la couverture.');
    }
  };

  const deplacer = async (index: number, direction: -1 | 1) => {
    const next = [...photos];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    try {
      await reorganiserPhotosProprieteApi(proprieteId, next.map((photo) => photo.id));
      setPhotos(next.map((photo, ordre) => ({ ...photo, ordre })));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de réorganiser les photos.');
    }
  };

  const supprimer = async (photo: PhotoProprieteApi) => {
    if (!window.confirm(`Supprimer la photo « ${photo.nomFichier} » ?`)) return;
    try {
      await supprimerPhotoProprieteApi(proprieteId, photo.id);
      toast.success('Photo supprimée.');
      setRefresh((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de supprimer la photo.');
    }
  };

  return (
    <section className="rentila-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="rentila-section-title">Photos de la propriété</h3>
          <p className="mt-1 text-[12px] text-slate-500">
            JPG, PNG et WebP, 5 Mo maximum. La photo de couverture apparaît en premier.
          </p>
        </div>
        {canModify && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void ajouter(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={envoi}
              iconLeft={<Upload size={14} />}
              onClick={() => inputRef.current?.click()}
            >
              Ajouter une photo
            </Button>
          </>
        )}
      </div>

      {chargement ? (
        <p className="py-4 text-[13px] text-slate-400">Chargement des photos…</p>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-200 py-8 text-center dark:border-slate-700">
          <ImageIcon size={24} className="text-slate-300" />
          <p className="mt-2 text-[13px] text-slate-400">Aucune photo enregistrée.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                {apercus[photo.id] ? (
                  <img src={apercus[photo.id]} alt={photo.nomFichier} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-300"><ImageIcon size={22} /></div>
                )}
                {photo.estCouverture && (
                  <div className="absolute left-2 top-2 rounded-md bg-[#0071D7] px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                    Couverture
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 p-2 text-[11px]">
                <span className="max-w-[100px] truncate text-slate-600 dark:text-slate-300">{photo.nomFichier}</span>
                {canModify && (
                  <div className="flex items-center gap-0.5">
                    {!photo.estCouverture && (
                      <button
                        type="button"
                        onClick={() => void couverture(photo.id)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                        title="Définir comme couverture"
                        aria-label="Définir comme couverture"
                      >
                        <Star size={14} />
                      </button>
                    )}
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => void deplacer(index, -1)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="Déplacer à gauche"
                        aria-label="Déplacer à gauche"
                      >
                        ‹
                      </button>
                    )}
                    {index < photos.length - 1 && (
                      <button
                        type="button"
                        onClick={() => void deplacer(index, 1)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="Déplacer à droite"
                        aria-label="Déplacer à droite"
                      >
                        ›
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void supprimer(photo)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      title="Supprimer"
                      aria-label="Supprimer la photo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
