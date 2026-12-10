import React, { useEffect, useMemo, useState } from 'react';
import { FileText, History, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import type { DocumentTemplate, DocumentTemplateVersion } from '@/types';
import {
  listerModelesDocumentsApi,
  listerVersionsModeleDocumentApi,
  mettreAJourModeleDocumentApi,
  restaurerModeleDocumentApi,
} from '@/api/files';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { RichTextEditor } from './RichTextEditor';

interface DocumentTemplatesPanelProps {
  canModify: boolean;
}

function dateHeure(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

export const DocumentTemplatesPanel: React.FC<DocumentTemplatesPanelProps> = ({ canModify }) => {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<DocumentTemplateVersion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const selected = useMemo(
    () => templates.find((template) => template.id === selectedId) ?? null,
    [templates, selectedId],
  );
  const dirty = Boolean(selected && html !== selected.contenuHtml);

  useEffect(() => {
    let annule = false;
    setLoading(true);
    void listerModelesDocumentsApi()
      .then((items) => {
        if (annule) return;
        setTemplates(items);
        const first = items[0] ?? null;
        setSelectedId(first?.id ?? null);
        setHtml(first?.contenuHtml ?? '');
      })
      .catch((error: unknown) => {
        if (!annule) toast.error(error instanceof Error ? error.message : 'Impossible de charger les modèles.');
      })
      .finally(() => {
        if (!annule) setLoading(false);
      });
    return () => {
      annule = true;
    };
  }, []);

  const choisir = (template: DocumentTemplate) => {
    setSelectedId(template.id);
    setHtml(template.contenuHtml);
    setHistoryOpen(false);
    setVersions([]);
  };

  const enregistrer = async () => {
    if (!selected || !canModify) return;
    setSaving(true);
    try {
      const updated = await mettreAJourModeleDocumentApi(selected.id, html);
      setTemplates((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setHtml(updated.contenuHtml);
      toast.success(`Modèle enregistré en version ${updated.version}.`);
      if (historyOpen) await chargerVersions(updated.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le modèle.');
    } finally {
      setSaving(false);
    }
  };

  const restaurer = async () => {
    if (!selected || !canModify) return;
    if (!window.confirm(`Rétablir le modèle d’origine « ${selected.nom} » ?`)) return;
    setRestoring(true);
    try {
      const updated = await restaurerModeleDocumentApi(selected.id);
      setTemplates((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setHtml(updated.contenuHtml);
      setVersions([]);
      setHistoryOpen(false);
      toast.success(`Modèle d’origine rétabli en version ${updated.version}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de rétablir le modèle.');
    } finally {
      setRestoring(false);
    }
  };

  const chargerVersions = async (modeleId: number) => {
    setHistoryLoading(true);
    try {
      const rows = await listerVersionsModeleDocumentApi(modeleId);
      setVersions(rows);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de charger l’historique.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const basculerHistorique = async () => {
    if (!selected) return;
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    setHistoryOpen(true);
    await chargerVersions(selected.id);
  };

  if (loading) {
    return <p className="rentila-card p-5 text-[13px] text-slate-500">Chargement des modèles…</p>;
  }

  if (templates.length === 0) {
    return <p className="rentila-card p-5 text-[13px] text-slate-500">Aucun modèle de document n’est disponible.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="rentila-card h-fit overflow-hidden p-2">
        <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Modèles disponibles
        </div>
        <div className="space-y-1">
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => choisir(template)}
              className={cn(
                'flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors',
                template.id === selectedId
                  ? 'bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60',
              )}
            >
              <FileText size={16} className="mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{template.nom}</span>
                <span className="block truncate text-[11px] opacity-70">
                  {template.categorie} · v{template.version}
                </span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <section className="rentila-card min-w-0 p-4 sm:p-5">
        {selected ? (
          <>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="rentila-section-title">{selected.nom}</h3>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
                  {selected.description}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {selected.cible === 'BAIL' ? 'Bail' : selected.cible === 'MANDAT' ? 'Mandat' : 'Tous documents'}
                  {' · '}
                  version {selected.version}
                  {' · '}
                  modifié le {dateHeure(selected.dateModification)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconLeft={<History size={14} />}
                  onClick={() => void basculerHistorique()}
                >
                  {historyOpen ? 'Masquer l’historique' : 'Historique'}
                </Button>
                {canModify && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconLeft={<RotateCcw size={14} />}
                    loading={restoring}
                    onClick={() => void restaurer()}
                  >
                    Rétablir l’original
                  </Button>
                )}
                {canModify && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    iconLeft={<Save size={14} />}
                    loading={saving}
                    disabled={!dirty}
                    onClick={() => void enregistrer()}
                  >
                    Enregistrer
                  </Button>
                )}
              </div>
            </div>

            {selected.placeholders.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {selected.placeholders.map((placeholder) => (
                  <span key={placeholder} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {`{{${placeholder}}}`}
                  </span>
                ))}
              </div>
            )}

            {!canModify && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                Seule la directrice peut modifier les modèles. Vous pouvez consulter le texte.
              </p>
            )}

            {historyOpen && (
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/40">
                <div className="mb-2 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  Versions enregistrées
                </div>
                {historyLoading ? (
                  <p className="text-[12px] text-slate-400">Chargement…</p>
                ) : versions.length === 0 ? (
                  <p className="text-[12px] text-slate-400">Aucune version enregistrée.</p>
                ) : (
                  <ul className="space-y-1">
                    {versions.map((version) => (
                      <li key={version.id} className="flex items-center justify-between gap-3 text-[12px] text-slate-600 dark:text-slate-300">
                        <span>Version {version.version}</span>
                        <span className="text-slate-400">{dateHeure(version.dateCreation)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="max-h-[66vh] overflow-auto rounded-xl bg-slate-200/60 p-3 dark:bg-slate-950/50">
              <RichTextEditor
                value={html}
                onChange={setHtml}
                readOnly={!canModify}
                minHeightClassName="min-h-[190mm]"
              />
            </div>
          </>
        ) : (
          <p className="text-[13px] text-slate-500">Sélectionnez un modèle.</p>
        )}
      </section>
    </div>
  );
};
