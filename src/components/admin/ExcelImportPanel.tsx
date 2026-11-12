import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  analyserFichierExcel,
  type AnalyseImportResult,
} from '@/services/excelImportService';
import {
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  UploadCloud,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useConfirmation } from '@/components/ui/confirmContext';

export const ExcelImportPanel: React.FC = () => {
  const { state, appliquerImportExcel, annulerImportExcel } = useAppStore();
  const requestConfirmation = useConfirmation();

  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';

  const [analyseResult, setAnalyseResult] = useState<AnalyseImportResult | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [dernierImportSucces, setDernierImportSucces] = useState<string | null>(null);

  if (!isDirectrice) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-900/50 dark:bg-amber-950/30">
        <ShieldAlert size={36} className="mx-auto mb-2 text-amber-600" />
        <h4 className="text-[15px] font-semibold text-amber-900 dark:text-amber-200">
          Accès restreint à la Directrice
        </h4>
        <p className="mt-1 text-[13px] text-amber-800 dark:text-amber-300">
          La reprise et l&apos;importation en masse de données comptables et locatives sont strictement réservées au compte de la Directrice.
        </p>
      </div>
    );
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessing(true);
      const buffer = await file.arrayBuffer();
      const res = analyserFichierExcel(buffer, file.name);
      setAnalyseResult(res);

      // Initialiser les résolutions par défaut
      const defaultRes: Record<string, string> = {};
      res.anomalies.forEach((a) => {
        defaultRes[a.id] = a.resolutionChoisie;
      });
      setResolutions(defaultRes);
      toast.success(`Fichier ${file.name} analysé : ${res.totalLignes} lignes, ${res.anomalies.length} anomalie(s)`);
    } catch {
      toast.error('Erreur lors de la lecture du fichier Excel (.xlsx)');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadDemoFile = async () => {
    try {
      setIsProcessing(true);
      const resp = await fetch('/sample-import-ramia.xlsx');
      const buffer = await resp.arrayBuffer();
      const res = analyserFichierExcel(buffer, 'sample-import-ramia.xlsx');
      setAnalyseResult(res);

      const defaultRes: Record<string, string> = {};
      res.anomalies.forEach((a) => {
        defaultRes[a.id] = a.resolutionChoisie;
      });
      setResolutions(defaultRes);
      toast.success('Exemple de démonstration chargé et analysé avec anomalies représentatives.');
    } catch {
      toast.error('Impossible de charger le fichier modèle d’exemple.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleValiderImport = () => {
    if (!analyseResult) return;
    const batchId = `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const res = appliquerImportExcel(
      batchId,
      analyseResult.fichierNom,
      analyseResult.lignes,
      resolutions
    );

    if (!res.success) {
      toast.error(res.message);
      return;
    }

    toast.success(`Lot ${batchId} importé avec succès dans la base locale.`);
    setDernierImportSucces(batchId);
    setAnalyseResult(null);
  };

  const handleRollback = async (batchId: string) => {
    const confirmed = await requestConfirmation({
      title: 'Annuler le lot importé',
      message: `Confirmez-vous l'annulation en bloc du lot d'import ${batchId} ?\n\nTous les locataires, logements et baux générés lors de cet import seront supprimés et l'opération sera tracée au journal d'audit.`,
      confirmLabel: 'Annuler le lot',
    });
    if (!confirmed) return;

    const res = annulerImportExcel(batchId);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success(`Lot ${batchId} annulé en bloc avec succès.`);
  };

  return (
    <div className="space-y-6">
      {/* En-tête de section avec téléchargement de modèle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0071D7]/10 text-[#0071D7]">
            <FileSpreadsheet size={22} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Reprise de données & Import Excel (.xlsx)
            </h3>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Analyse en 2 temps sans écriture préalable · Arbitrage des 5 anomalies métier · Annulation en bloc
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/sample-import-ramia.xlsx"
            download="modele_import_ramia_2026.xlsx"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download size={14} />
            <span>Télécharger le modèle .xlsx</span>
          </a>
        </div>
      </div>

      {/* Étape 1 : Zone de sélection / Drag & Drop de fichier */}
      {!analyseResult && (
        <Card className="p-8 text-center border-dashed border-2 border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-950/40">
          <UploadCloud size={40} className="mx-auto text-[#0071D7] mb-3" />
          <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            Sélectionner un fichier Excel (.xlsx) à analyser
          </h4>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            L&apos;analyse est exécutée intégralement en local dans votre navigateur. Aucune donnée n&apos;est transmise sur internet ni écrite dans votre base sans votre accord.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#0071D7] hover:bg-[#005bb0] text-white cursor-pointer transition-colors shadow-xs">
              <UploadCloud size={14} />
              <span>Choisir un fichier .xlsx</span>
              <input
                type="file"
                accept=".xlsx, .xls"
                className="hidden"
                onChange={handleFileSelect}
                disabled={isProcessing}
              />
            </label>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLoadDemoFile}
              disabled={isProcessing}
            >
              Charger l&apos;exemple de démonstration
            </Button>
          </div>
        </Card>
      )}

      {/* Étape 2 : Rapport d'analyse et arbitrage des anomalies */}
      {analyseResult && (
        <div className="space-y-4">
          <Card className="p-5 border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold uppercase text-[#0071D7]">
                  Phase 1 : Rapport d&apos;analyse (Aucune écriture effectuée)
                </div>
                <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white mt-0.5">
                  Fichier : {analyseResult.fichierNom}
                </h4>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-xs text-slate-500">
                  Total : <strong className="text-slate-900 dark:text-white">{analyseResult.totalLignes}</strong> lignes ·{' '}
                  <span className="text-red-600 font-semibold">{analyseResult.anomalies.length}</span> anomalie(s) à trancher
                </div>
                <Button variant="outline" size="sm" onClick={() => setAnalyseResult(null)}>
                  Changer de fichier
                </Button>
              </div>
            </div>

            {/* Liste des anomalies détectées à trancher */}
            <div className="mt-4 space-y-3.5">
              <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Arbitrage des anomalies identifiées
              </h5>

              {analyseResult.anomalies.map((anom) => (
                <div
                  key={anom.id}
                  className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/40 dark:bg-amber-950/20 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                      <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
                        Ligne {anom.ligneIndex} : {anom.titre}
                      </span>
                    </div>
                    <Badge variant="partiel">
                      {anom.type}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {anom.description}
                  </p>

                  <div className="text-[11.5px] text-slate-500 font-mono bg-white/80 dark:bg-slate-900/80 p-2 rounded border border-slate-200/60 dark:border-slate-700">
                    Donnée détectée : {anom.valeurDetectee}
                  </div>

                  {/* Choix d'arbitrage */}
                  <div className="pt-1">
                    <label className="text-[12px] font-medium text-slate-700 dark:text-slate-300 block mb-1">
                      Décision d&apos;arbitrage :
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {anom.optionsResolution.map((opt) => (
                        <label
                          key={opt.id}
                          className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            resolutions[anom.id] === opt.id
                              ? 'border-[#0071D7] bg-white font-medium text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                              : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`res-${anom.id}`}
                            value={opt.id}
                            checked={resolutions[anom.id] === opt.id}
                            onChange={() =>
                              setResolutions((prev) => ({ ...prev, [anom.id]: opt.id }))
                            }
                            className="text-[#0071D7]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Action finale de validation */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between dark:border-slate-800">
              <span className="text-xs text-slate-500">
                Toutes les anomalies sélectionnées seront appliquées selon vos choix.
              </span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setAnalyseResult(null)}>
                  Annuler
                </Button>
                <Button variant="accent" onClick={handleValiderImport}>
                  Valider et importer ({analyseResult.totalLignes} lignes)
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Confirmation du dernier import */}
      {dernierImportSucces && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={22} className="text-emerald-600" />
            <div>
              <div className="text-[13px] font-semibold">
                Importation réussie · Lot #{dernierImportSucces}
              </div>
              <div className="text-xs text-emerald-800 dark:text-emerald-300">
                Les enregistrements ont été écrits dans la base locale et tracés au journal d&apos;audit.
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDernierImportSucces(null)}
          >
            Masquer
          </Button>
        </div>
      )}

      {/* Tableau des lots d'importation & Annulation en bloc (Rollback) */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-semibold">
              Historique des imports & Annulation en bloc (Rollback)
            </CardTitle>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Possibilité d&apos;annuler l&apos;intégralité d&apos;un lot d&apos;importation en un clic
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {state.importBatches.length} lot(s) enregistré(s)
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {state.importBatches.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Aucun lot d&apos;importation enregistré pour l&apos;instant.
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">N° Lot</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Fichier source</th>
                  <th className="px-4 py-3 text-right font-medium">Lignes</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 text-right">Action Rollback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.importBatches.map((batch) => (
                  <tr key={batch.id}>
                    <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-white">
                      {batch.id}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {batch.date}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {batch.fichierNom}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {batch.lignesImportees}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={batch.statut === 'VALIDE' ? 'solde' : 'neutre'}>
                        {batch.statut === 'VALIDE' ? 'Actif' : 'Annulé (Rollback)'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {batch.statut === 'VALIDE' ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          iconLeft={<RotateCcw size={13} />}
                          onClick={() => handleRollback(batch.id)}
                        >
                          Annuler ce lot
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Lot annulé</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
