import React, { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import type { CibleDocument, DocumentRattache, DocumentTemplate, PreparedDocument } from '@/types';
import {
  chargerContenuDocumentApi,
  genererDocumentDepuisModeleApi,
  listerModelesDocumentsApi,
  preparerModeleDocumentApi,
} from '@/api/files';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { RichTextEditor } from './RichTextEditor';

interface DocumentEditorModalProps {
  isOpen: boolean;
  cible: CibleDocument;
  onClose: () => void;
  onSaved: (document: DocumentRattache) => void;
  existing?: DocumentRattache | null;
  initialHtml?: string;
  initialTitle?: string;
  defaultCategorie?: string;
}

const FREE_MODEL = 'free';

function compatibleTemplates(templates: DocumentTemplate[], cible: CibleDocument): DocumentTemplate[] {
  const target = cible.bailId ? 'BAIL' : cible.mandatId ? 'MANDAT' : 'DOCUMENT';
  return templates.filter((template) => template.cible === 'DOCUMENT' || template.cible === target);
}

export const DocumentEditorModal: React.FC<DocumentEditorModalProps> = ({
  isOpen,
  cible,
  onClose,
  onSaved,
  existing = null,
  initialHtml,
  initialTitle,
  defaultCategorie,
}) => {
  const cibleKey = useMemo(() => JSON.stringify(cible), [cible]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(existing?.modeleId ?? null);
  const [freeMode, setFreeMode] = useState(false);
  const [prepared, setPrepared] = useState<PreparedDocument | null>(null);
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let annule = false;
    setLoading(true);
    setError(null);
    setPrepared(null);
    setHtml('');
    setFreeMode(false);
    setSelectedId(existing?.modeleId ?? null);

    void (async () => {
      try {
        const all = await listerModelesDocumentsApi();
        const compatible = compatibleTemplates(all, cible);
        if (annule) return;
        setTemplates(compatible);

        if (existing) {
          if (!existing.contenuDisponible) {
            throw new Error('Ce document ne contient pas de texte modifiable.');
          }
          const content = await chargerContenuDocumentApi(existing.id);
          if (annule) return;
          setSelectedId(content.modeleId);
          setFreeMode(!content.modeleId);
          setHtml(content.contenuHtml);
          return;
        }

        if (initialHtml !== undefined) {
          setFreeMode(true);
          setSelectedId(null);
          setHtml(initialHtml);
          return;
        }

        const first = compatible[0];
        if (!first) {
          setError('Aucun modèle compatible n’est disponible.');
          return;
        }
        setSelectedId(first.id);
        setPreparing(true);
        const result = await preparerModeleDocumentApi(first.id, cible);
        if (annule) return;
        setPrepared(result);
        setHtml(result.contenuHtml);
      } catch (caught) {
        if (!annule) {
          setError(caught instanceof Error ? caught.message : 'Impossible de préparer le document.');
        }
      } finally {
        if (!annule) {
          setLoading(false);
          setPreparing(false);
        }
      }
    })();

    return () => {
      annule = true;
    };
  }, [isOpen, cibleKey, existing?.id, existing?.modeleId, existing?.contenuDisponible, initialHtml]);

  const selectedTemplate = templates.find((template) => template.id === selectedId) ?? prepared?.modele ?? null;
  const categorieParDefaut = existing?.categorie ?? defaultCategorie ?? 'Courrier';

  const choisirLibre = () => {
    if (existing) return;
    setFreeMode(true);
    setSelectedId(null);
    setPrepared(null);
    setHtml('');
    setError(null);
  };

  const choisirModele = async (modeleId: number) => {
    if (existing) return;
    setFreeMode(false);
    setSelectedId(modeleId);
    setPreparing(true);
    setError(null);
    try {
      const result = await preparerModeleDocumentApi(modeleId, cible);
      setPrepared(result);
      setHtml(result.contenuHtml);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de charger ce modèle.');
    } finally {
      setPreparing(false);
    }
  };

  const enregistrer = async () => {
    if (!freeMode && !selectedId) return;
    if (!html.replace(/<[^>]*>/g, '').trim()) {
      toast.error('Le document doit contenir du texte.');
      return;
    }
    setSaving(true);
    try {
      const created = await genererDocumentDepuisModeleApi(cible, {
        modeleId: freeMode ? undefined : selectedId ?? undefined,
        categorie: freeMode ? categorieParDefaut : undefined,
        contenuHtml: html,
        nomFichier: existing?.nomFichier
          ?? `${freeMode ? initialTitle ?? 'Document libre' : selectedTemplate?.nom ?? 'Document'}.docx`,
        remplaceDocumentId: existing?.id,
      });
      toast.success(existing ? `Nouvelle version enregistrée (v${created.version}).` : 'Document Word enregistré.');
      onSaved(created);
      onClose();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Impossible d’enregistrer le document.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={existing ? `Modifier ${existing.nomFichier}` : 'Rédiger un document'}
      subtitle={existing
        ? 'La version enregistrée reste disponible dans l’historique.'
        : 'Choisissez un modèle, complétez le texte puis enregistrez une copie Word et un PDF.'}
      maxWidth="max-w-6xl"
      bodyClassName="bg-slate-100/80 p-4 sm:p-6 dark:bg-slate-950/80"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {prepared?.impayes.length ? `${prepared.impayes.length} échéance(s) impayée(s) intégrée(s).` : 'Document de travail à relire avant signature.'}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} type="button">
              Fermer
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<Save size={15} />}
              loading={saving}
              disabled={loading || preparing || (!freeMode && !selectedId)}
              onClick={() => void enregistrer()}
              type="button"
            >
              {existing ? 'Enregistrer la nouvelle version' : 'Enregistrer le document'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        <input type="hidden" value={html} readOnly aria-hidden="true" tabIndex={-1} />
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <label className="flex min-w-[230px] flex-1 flex-col gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300">
            Modèle de document
            <select
              value={freeMode ? FREE_MODEL : selectedId ?? ''}
              disabled={loading || preparing || Boolean(existing)}
              onChange={(event) => {
                const value = event.target.value;
                if (value === FREE_MODEL) {
                  choisirLibre();
                  return;
                }
                void choisirModele(Number(value));
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0071D7] focus:outline-none disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800"
            >
              <option value={FREE_MODEL}>Document libre, sans modèle</option>
              {templates.length === 0 && !freeMode && <option value="">Aucun modèle</option>}
              {templates.map((template) => (
                <option key={template.id} value={template.id}>{template.nom}</option>
              ))}
            </select>
          </label>
          {freeMode ? (
            <div className="max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">Document libre</span>
              {' — '}
              Écrivez le texte de votre choix. Le document sera rangé dans la catégorie « {categorieParDefaut} ».
            </div>
          ) : selectedTemplate && (
            <div className="max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">{selectedTemplate.categorie}</span>
              {' — '}
              {selectedTemplate.description}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="max-h-[64vh] overflow-auto rounded-2xl border border-slate-200 bg-slate-200/60 p-3 dark:border-slate-700 dark:bg-slate-950/50">
          {(loading || preparing) ? (
            <p className="px-2 py-4 text-[13px] text-slate-500">Préparation du document…</p>
          ) : (
            <RichTextEditor value={html} onChange={setHtml} />
          )}
        </div>
      </div>
    </Modal>
  );
};
