import React, { useEffect, useState } from 'react';
import type { EtatDesLieuxApi } from '@/types';
import {
  creerEtatDesLieuxApi,
  listerEtatsDesLieuxApi,
  telechargerFichierApi,
} from '@/api/files';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { InspectionModal } from '@/components/modals/InspectionModal';
import { Download, Plus } from 'lucide-react';
import { formatDateFR } from '@/utils/dateUtils';
import { toast } from 'sonner';

interface InspectionsPanelProps {
  bailId: number;
  canModify: boolean;
  logementDesignation?: string;
  locataireNom?: string;
}

export const InspectionsPanel: React.FC<InspectionsPanelProps> = ({
  bailId,
  canModify,
  logementDesignation = '',
  locataireNom = '',
}) => {
  const [inspections, setInspections] = useState<EtatDesLieuxApi[]>([]);
  const [chargement, setChargement] = useState(true);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    let annule = false;
    setChargement(true);
    void listerEtatsDesLieuxApi(bailId)
      .then((items) => {
        if (!annule) setInspections(items);
      })
      .catch((error: unknown) => {
        if (!annule) toast.error(error instanceof Error ? error.message : 'Impossible de charger les états des lieux.');
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [bailId]);

  const telecharger = async (url: string, nomFichier: string) => {
    try {
      await telechargerFichierApi(url, nomFichier);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de télécharger la photo.');
    }
  };

  const enregistrer = async (
    inspection: { type: 'ENTREE' | 'SORTIE'; date: string; observations: string },
    photos: File[],
  ) => {
    try {
      const created = await creerEtatDesLieuxApi(bailId, { ...inspection, photos });
      setInspections((precedent) => [created, ...precedent]);
      toast.success('État des lieux enregistré.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer l’état des lieux.');
      throw error;
    }
  };

  return (
    <section className="rentila-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="rentila-section-title">États des lieux</h3>
          <p className="mt-1 text-[12px] text-slate-500">Entrée et sortie du logement, avec photos et observations.</p>
        </div>
        {canModify && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            iconLeft={<Plus size={14} />}
            onClick={() => setOuvert(true)}
          >
            Nouvel état des lieux
          </Button>
        )}
      </div>

      {chargement ? (
        <p className="py-4 text-[13px] text-slate-400">Chargement des états des lieux…</p>
      ) : inspections.length === 0 ? (
        <p className="py-4 text-[13px] text-slate-400">Aucun état des lieux enregistré.</p>
      ) : (
        <div className="space-y-3">
          {inspections.map((inspection) => (
            <div key={inspection.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
                    {inspection.type === 'ENTREE' ? 'Entrée' : 'Sortie'}
                  </span>
                  <Badge variant="actif">Le {formatDateFR(inspection.date)}</Badge>
                </div>
                <span className="text-[12px] text-slate-400">
                  {inspection.fichiers.length} photo(s)
                </span>
              </div>
              <p className="text-[13px] text-slate-600 dark:text-slate-300">{inspection.observations}</p>
              {inspection.fichiers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {inspection.fichiers.map((file) => (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => void telecharger(file.url, file.nomFichier)}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-[#0071D7] shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
                    >
                      <Download size={12} /> {file.nomFichier}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {ouvert && canModify && (
        <InspectionModal
          isOpen
          onClose={() => setOuvert(false)}
          bailId={bailId}
          logementDesignation={logementDesignation}
          locataireNom={locataireNom}
          onSubmit={enregistrer}
        />
      )}
    </section>
  );
};
