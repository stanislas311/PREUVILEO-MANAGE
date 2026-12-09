import React, { useEffect, useRef, useState } from 'react';
import type { PieceIdentiteDocument, TypePieceIdentite } from '@/types';
import {
  ajouterPieceIdentiteApi,
  listerPiecesIdentiteApi,
  supprimerPieceIdentiteApi,
  telechargerFichierApi,
} from '@/api/files';
import { Button } from '@/components/ui/Button';
import { Download, FileText, Shield, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

interface TenantIdentityDocumentsProps {
  locataireId: number;
  typeInitial: string;
  canModify: boolean;
}

const TYPES: TypePieceIdentite[] = ['CNI', 'Passeport', 'Attestation'];

function libelleType(value: string): string {
  return value === 'CNI' ? 'Carte nationale d’identité' : value;
}

export const TenantIdentityDocuments: React.FC<TenantIdentityDocumentsProps> = ({
  locataireId,
  typeInitial,
  canModify,
}) => {
  const [documents, setDocuments] = useState<PieceIdentiteDocument[]>([]);
  const [type, setType] = useState<TypePieceIdentite>(
    TYPES.includes(typeInitial as TypePieceIdentite) ? typeInitial as TypePieceIdentite : 'CNI',
  );
  const [cote, setCote] = useState<'RECTO' | 'VERSO'>('RECTO');
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let annule = false;
    setChargement(true);
    void listerPiecesIdentiteApi(locataireId)
      .then((items) => {
        if (!annule) setDocuments(items);
      })
      .catch((error: unknown) => {
        if (!annule) toast.error(error instanceof Error ? error.message : 'Impossible de charger les pièces.');
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [locataireId]);

  const ajouter = async (file: File) => {
    setEnvoi(true);
    try {
      const created = await ajouterPieceIdentiteApi(locataireId, {
        typePiece: type,
        cote: type === 'CNI' ? cote : undefined,
        fichier: file,
      });
      setDocuments((precedent) => [created, ...precedent]);
      toast.success('Pièce d’identité ajoutée.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’ajouter la pièce.');
    } finally {
      setEnvoi(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const supprimer = async (document: PieceIdentiteDocument) => {
    if (!window.confirm(`Supprimer « ${document.nomFichier} » ?`)) return;
    try {
      await supprimerPieceIdentiteApi(locataireId, document.id);
      setDocuments((precedent) => precedent.filter((item) => item.id !== document.id));
      toast.success('Pièce supprimée.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de supprimer la pièce.');
    }
  };

  const telecharger = async (document: PieceIdentiteDocument) => {
    try {
      await telechargerFichierApi(document.url, document.nomFichier);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de télécharger la pièce.');
    }
  };

  return (
    <section className="rentila-card p-5">
      <div className="mb-4">
        <h3 className="rentila-section-title">Pièces d’identité</h3>
        <p className="mt-1 text-[12px] text-slate-500">
          Pour une CNI, ajoutez le recto et le verso. JPEG, PNG ou PDF, 5 Mo pour une image et 10 Mo pour un PDF.
        </p>
      </div>

      {canModify && (
        <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40">
          <label className="flex flex-col gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300">
            Type
            <select
              value={type}
              onChange={(event) => setType(event.target.value as TypePieceIdentite)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0071D7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {TYPES.map((item) => <option key={item} value={item}>{libelleType(item)}</option>)}
            </select>
          </label>
          {type === 'CNI' && (
            <label className="flex flex-col gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300">
              Côté
              <select
                value={cote}
                onChange={(event) => setCote(event.target.value as 'RECTO' | 'VERSO')}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0071D7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="RECTO">Recto</option>
                <option value="VERSO">Verso</option>
              </select>
            </label>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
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
            Ajouter une pièce
          </Button>
        </div>
      )}

      {chargement ? (
        <p className="py-4 text-[13px] text-slate-400">Chargement des pièces…</p>
      ) : documents.length === 0 ? (
        <p className="py-4 text-[13px] text-slate-400">Aucune pièce d’identité enregistrée.</p>
      ) : (
        <div className="space-y-2">
          {documents.map((document) => (
            <div
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-3 dark:border-slate-800"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Shield size={18} className="shrink-0 text-[#0071D7]" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-slate-900 dark:text-white">
                    {document.nomFichier}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {libelleType(document.typePiece)}
                    {document.cote ? ` · ${document.cote === 'RECTO' ? 'Recto' : 'Verso'}` : ''}
                    {' · '}{document.mimeType}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void telecharger(document)}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0071D7] dark:hover:bg-slate-800"
                  title="Télécharger"
                  aria-label={`Télécharger ${document.nomFichier}`}
                >
                  <Download size={15} />
                </button>
                {canModify && (
                  <button
                    type="button"
                    onClick={() => void supprimer(document)}
                    className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    title="Supprimer"
                    aria-label={`Supprimer ${document.nomFichier}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {documents.length === 0 && !chargement && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
          <FileText size={14} /> La fiche du locataire reste disponible, mais la copie de la pièce n’est pas encore jointe.
        </div>
      )}
    </section>
  );
};
