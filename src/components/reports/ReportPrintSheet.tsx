import React from 'react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';
import type { ConfigurationApp } from '@/types';
import type { ExcelColumnKind } from '@/services/reportService';
import { formatFCFA } from '@/utils/currency';

export interface ReportSheetKpi {
  label: string;
  value: string;
  helper?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
}

export interface ReportSheetDataset {
  key: string;
  category: string;
  reference: string;
  title: string;
  subtitle: string;
  headers: string[];
  columnTypes: ExcelColumnKind[];
  rows: (string | number)[][];
  kpis: ReportSheetKpi[];
  signatureLabel?: string;
}

interface ReportPrintSheetProps {
  dataset: ReportSheetDataset;
  agence: Pick<
    ConfigurationApp,
    | 'nomAgence'
    | 'localite'
    | 'activitesAgence'
    | 'adresseAgence'
    | 'ccAgence'
    | 'rccmAgence'
    | 'telephoneAgence'
    | 'emailAgence'
  >;
  auteur: string;
  dateEdition: string;
  withPrintId?: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  SOLDEE: 'Soldée',
  PARTIELLE: 'Partielle',
  IMPAYEE: 'Impayée',
  A_ECHOIR: 'À échoir',
  EN_RETARD: 'En retard',
  A_VERSER: 'À verser',
  VERSE: 'Versé',
  CLOTURE: 'Clôturé',
  TERMINE: 'Terminé',
  EN_COURS: 'En cours',
  PLANIFIE: 'Planifié',
  A_VENIR: 'À venir',
  ANNULE: 'Annulé',
};

function formatStatusLabel(value: string | number): string {
  const key = String(value ?? '').trim();
  return STATUS_LABELS[key] ?? key;
}

function formatCellValue(value: string | number, kind: ExcelColumnKind): string {
  if (value === '' || value === null || value === undefined) return '—';
  if (kind === 'currency' && typeof value === 'number') {
    return formatFCFA(value);
  }
  if (kind === 'percent' && typeof value === 'number') {
    return `${value} %`;
  }
  if (kind === 'number' && typeof value === 'number') {
    return value.toLocaleString('fr-FR');
  }
  if (kind === 'status') {
    return formatStatusLabel(value);
  }
  return String(value);
}

const KPI_TONE_CLASSES: Record<NonNullable<ReportSheetKpi['tone']>, string> = {
  default: 'border-slate-200 bg-slate-50/90 text-slate-900',
  primary: 'border-blue-200 bg-blue-50/70 text-[#0052A3]',
  success: 'border-emerald-200 bg-emerald-50/70 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50/70 text-amber-800',
  danger: 'border-red-200 bg-red-50/70 text-red-700',
};

export const ReportPrintSheet: React.FC<ReportPrintSheetProps> = ({
  dataset,
  agence,
  auteur,
  dateEdition,
  withPrintId = true,
}) => {
  const currencyIndices = dataset.columnTypes
    .map((kind, idx) => (kind === 'currency' ? idx : -1))
    .filter((idx) => idx >= 0);

  const hasTotals = dataset.rows.length > 0 && currencyIndices.length > 0;
  const currencyTotals = new Map<number, number>();
  if (hasTotals) {
    for (const colIdx of currencyIndices) {
      const sum = dataset.rows.reduce(
        (acc, row) => acc + (typeof row[colIdx] === 'number' ? Number(row[colIdx]) : 0),
        0
      );
      currencyTotals.set(colIdx, sum);
    }
  }

  return (
    <div
      id={withPrintId ? `report-print-${dataset.key}` : undefined}
      data-print-root={withPrintId ? '' : undefined}
      className="report-sheet report-print-active rounded-sm border border-slate-200 bg-white p-7 sm:p-9 text-slate-900 shadow-md print:border-0 print:p-0 print:shadow-none"
    >
      {/* En-tête officiel de l'entreprise avec logo */}
      <header className="flex items-start justify-between gap-4 border-b-2 border-[#0071D7] pb-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <img
            src={ramiaLogo}
            alt={agence.nomAgence}
            className="h-14 w-auto shrink-0 object-contain"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#0071D7]">
              {dataset.category}
            </div>
            <div className="text-[17px] font-bold text-slate-900 leading-tight">
              {agence.nomAgence}
            </div>
            <div className="mt-0.5 text-[10.5px] font-medium text-[#d64a42]">
              {agence.activitesAgence}
            </div>
            <div className="mt-0.5 text-[10.5px] text-slate-600">
              {agence.adresseAgence} · {agence.localite}
            </div>
            <div className="text-[10px] text-slate-500">
              CC N° {agence.ccAgence} · RCCM : {agence.rccmAgence} · Tél. {agence.telephoneAgence} · {agence.emailAgence}
            </div>
          </div>
        </div>

        <div className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Document officiel
          </div>
          <div className="mt-0.5 text-[12px] font-bold text-slate-900">
            Réf. {dataset.reference}
          </div>
          <div className="mt-1 text-[10.5px] text-slate-600">
            Édité le {dateEdition}
          </div>
          <div className="text-[10px] text-slate-500">
            Par : {auteur}
          </div>
        </div>
      </header>

      {/* Bandeau Titre & Périmètre */}
      <section className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-[18px] font-bold text-[#0052A3] leading-snug">
            {dataset.title}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-600">
            {dataset.subtitle}
          </p>
        </div>
        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-semibold text-slate-700">
          {dataset.rows.length} {dataset.rows.length > 1 ? 'lignes' : 'ligne'}
        </span>
      </section>

      {/* Synthèse KPI structurée */}
      {dataset.kpis.length > 0 && (
        <section
          className="report-kpi-grid mt-4 grid gap-2.5"
          style={{
            gridTemplateColumns: `repeat(${Math.min(dataset.kpis.length, 4)}, minmax(0, 1fr))`,
          }}
        >
          {dataset.kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={`rounded-lg border px-3 py-2.5 ${KPI_TONE_CLASSES[kpi.tone ?? 'default']}`}
            >
              <div className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">
                {kpi.label}
              </div>
              <div className="mt-1 text-[13.5px] font-bold tabular-nums leading-tight">
                {kpi.value}
              </div>
              {kpi.helper && (
                <div className="mt-0.5 text-[9.5px] text-slate-500">
                  {kpi.helper}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Tableau principal structuré */}
      <section className="mt-4">
        {dataset.rows.length > 0 ? (
          <table className="report-sheet-table">
            <thead>
              <tr>
                {dataset.headers.map((header, idx) => {
                  const kind = dataset.columnTypes[idx] ?? 'text';
                  const alignClass =
                    kind === 'currency' || kind === 'percent' || kind === 'number'
                      ? 'cell-numeric'
                      : '';
                  return (
                    <th key={header} className={alignClass}>
                      {header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {dataset.rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {row.map((cell, cellIdx) => {
                    const kind = dataset.columnTypes[cellIdx] ?? 'text';
                    const isNumeric =
                      kind === 'currency' || kind === 'percent' || kind === 'number';
                    return (
                      <td
                        key={cellIdx}
                        className={isNumeric ? 'cell-numeric font-medium' : ''}
                      >
                        {formatCellValue(cell, kind)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {hasTotals && (
              <tfoot>
                <tr>
                  {dataset.headers.map((_, colIdx) => {
                    if (colIdx === 0) {
                      return <td key={colIdx}>TOTAL GÉNÉRAL ({dataset.rows.length})</td>;
                    }
                    if (currencyTotals.has(colIdx)) {
                      return (
                        <td key={colIdx} className="cell-numeric">
                          {formatFCFA(currencyTotals.get(colIdx) ?? 0)}
                        </td>
                      );
                    }
                    return <td key={colIdx} />;
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-[12px] text-slate-500">
            Aucune écriture enregistrée pour la période sélectionnée.
          </div>
        )}
      </section>

      {/* Pied de page officiel & signature */}
      <footer className="report-footer-signature mt-7 flex items-end justify-between gap-6 border-t border-slate-200 pt-4 text-[10.5px] text-slate-500">
        <div>
          <div className="font-semibold text-slate-700">
            {agence.nomAgence} · Agence de {agence.localite}
          </div>
          <div className="mt-0.5 text-[9.5px] text-slate-400">
            Document généré localement par PREUVILEO-MANAGE · CC {agence.ccAgence} · RCCM {agence.rccmAgence}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-semibold text-slate-700">
            {dataset.signatureLabel ?? 'Visa & Cachet de la Direction'}
          </div>
          <div className="mt-2 inline-block h-11 w-44 border-b border-dashed border-slate-400" />
          <div className="mt-0.5 text-[9px] text-slate-400">
            Signature autorisée · Date : {dateEdition}
          </div>
        </div>
      </footer>
    </div>
  );
};
