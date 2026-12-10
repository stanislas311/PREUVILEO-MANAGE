import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CibleDocument, DocumentRattache } from '@/types';
import {
  ajouterDocumentApi,
  listerDocumentsApi,
  supprimerDocumentApi,
  telechargerExportDocumentApi,
  telechargerFichierApi,
} from '@/api/files';
import { Button } from '@/components/ui/Button';
import { Download, FileDown, FileText, History, PenLine, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { DocumentEditorModal } from './DocumentEditorModal';

export interface DocumentCategorie {
  value: string;
  label: string;
}

interface DocumentPanelProps {
  cible: CibleDocument;
  title: string;
  description?: string;
  categories: DocumentCategorie[];
  enabled?: boolean;
  canModify: boolean;
}

function tailleLisible(octets: number): string {
  if (octets >= 1024 * 1024) return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
  if (octets >= 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${octets} octets`;
}

function dateLisible(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString('fr-FR');
}

export const DocumentPanel: React.FC<DocumentPanelProps> = ({
  cible,
  title,
  description,
  categories,
  enabled = true,
  canModify,
}) => {
  const cibleKey = useMemo(() => JSON.stringify(cible), [cible]);
  const [documents, setDocuments] = useState<DocumentRattache[]>([]);
  const [categorie, setCategorie] = useState(categories[0]?.value ?? 'AUTRE');
  const [chargement, setChargement] = useState(enabled);
  const [envoi, setEnvoi] = useState(false);
  const [historique, setHistorique] = useState(false);
  const [editeurOuvert, setEditeurOuvert] = useState(false);
  const [documentEdite, setDocumentEdite] = useState<DocumentRattache | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) return;
    let annule = false;
    setChargement(true);
    void listerDocumentsApi(cible)
      .then((items) => {
        if (!annule) setDocuments(items);
      })
      .catch((error: unknown) => {
        if (!annule) toast.error(error instanceof Error ? error.message : 'Impossible de charger les documents.');
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [cibleKey, enabled]);

  const visibles = historique
    ? documents
    : documents.filter((document) => document.derniereVersion);

  const envoyer = async (file: File, remplace?: DocumentRattache) => {
    if (!canModify) return;
    setEnvoi(true);
    try {
      const cree = await ajouterDocumentApi(cible, {
        categorie: remplace?.categorie ?? categorie,
        fichier: file,
        remplaceDocumentId: remplace?.id,
      });
      setDocuments((precedent) => [cree, ...precedent]);
      toast.success(remplace ? `Nouvelle version du document enregistrée (v${cree.version}).` : 'Document ajouté.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le document.');
    } finally {
      setEnvoi(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const supprimer = async (document: DocumentRattache) => {
    if (!canModify) return;
    if (!window.confirm(`Supprimer « ${document.nomFichier} » ?`)) return;
    try {
      await supprimerDocumentApi(document.id);
      setDocuments((precedent) => precedent.filter((item) => item.id !== document.id));
      toast.success('Document supprimé.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de supprimer le document.');
    }
  };

  const telecharger = async (document: DocumentRattache) => {
    try {
      await telechargerFichierApi(document.url, document.nomFichier);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de télécharger le document.');
    }
  };

  const telechargerPdf = async (document: DocumentRattache) => {
    try {
      await telechargerExportDocumentApi(
        document.id,
        'pdf',
        document.nomFichier.replace(/\.docx$/i, '.pdf'),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de télécharger le PDF.');
    }
  };

  const ouvrirRedaction = () => {
    setDocumentEdite(null);
    setEditeurOuvert(true);
  };

  const ouvrirModification = (document: DocumentRattache) => {
    if (!document.contenuDisponible) {
      toast.error('Ce document ne contient pas de texte modifiable.');
      return;
    }
    setDocumentEdite(document);
    setEditeurOuvert(true);
  };

  const documentEnregistre = (document: DocumentRattache) => {
    setDocuments((precedent) => [document, ...precedent]);
  };

  return (
    <section className="rentila-card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="rentila-section-title">{title}</h3>
          {description && <p className="mt-1 text-[12px] text-slate-500">{description}</p>}
        </div>
        <button
          type="button"
          onClick={() => setHistorique((value) => !value)}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0071D7] hover:underline"
        >
          <History size={14} />
          {historique ? 'Masquer les anciennes versions' : 'Voir les anciennes versions'}
        </button>
      </div>

      {canModify && (
        <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40">
          <label className="flex min-w-[190px] flex-1 flex-col gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300">
            Catégorie
            <select
              value={categorie}
              onChange={(event) => setCategorie(event.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0071D7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,image/jpeg,image/png"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void envoyer(file);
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
            Ajouter un document
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            iconLeft={<PenLine size={14} />}
            onClick={ouvrirRedaction}
          >
            Rédiger un document
          </Button>
          <span className="w-full text-[11px] text-slate-400">
            PDF et Word .docx jusqu’à 10 Mo, images JPEG ou PNG jusqu’à 5 Mo. Les fichiers .doc et .docm sont refusés.
          </span>
        </div>
      )}

      {chargement ? (
        <p className="py-4 text-[13px] text-slate-400">Chargement des documents…</p>
      ) : visibles.length === 0 ? (
        <p className="py-4 text-[13px] text-slate-400">Aucun document enregistré.</p>
      ) : (
        <div className="space-y-2">
          {visibles.map((document) => (
            <div
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-3 dark:border-slate-800"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText size={18} className="shrink-0 text-[#0071D7]" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-slate-900 dark:text-white">
                    {document.nomFichier}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {document.categorie} · version {document.version} · {tailleLisible(document.taille)} · {dateLisible(document.dateAjout)}
                    {!document.derniereVersion ? ' · ancienne version' : ''}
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
                {document.contenuDisponible && (
                  <button
                    type="button"
                    onClick={() => void telechargerPdf(document)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#FC5A0F] dark:hover:bg-slate-800"
                    title="Télécharger le PDF"
                    aria-label={`Télécharger le PDF de ${document.nomFichier}`}
                  >
                    <FileDown size={15} />
                  </button>
                )}
                {canModify && document.derniereVersion && document.contenuDisponible && (
                  <button
                    type="button"
                    onClick={() => ouvrirModification(document)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0071D7] dark:hover:bg-slate-800"
                    title="Modifier le texte et enregistrer une nouvelle version"
                    aria-label={`Modifier ${document.nomFichier}`}
                  >
                    <PenLine size={15} />
                  </button>
                )}
                {canModify && document.derniereVersion && (
                  <label
                    className="cursor-pointer rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0071D7] dark:hover:bg-slate-800"
                    title="Remplacer par une nouvelle version"
                  >
                    <Upload size={15} />
                    <input
                      type="file"
                      accept=".pdf,.docx,image/jpeg,image/png"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void envoyer(file, document);
                      }}
                    />
                  </label>
                )}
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
      {enabled && (
        <DocumentEditorModal
          isOpen={editeurOuvert}
          cible={cible}
          existing={documentEdite}
          onClose={() => setEditeurOuvert(false)}
          onSaved={documentEnregistre}
        />
      )}
    </section>
  );
};
