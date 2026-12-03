import * as XLSX from 'xlsx';
import type { ConfigurationApp } from '@/types';
import type { AppState, MoisCloture } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';

export type ExcelColumnKind = 'text' | 'currency' | 'percent' | 'number' | 'date' | 'status';

export interface RapportExcelKpi {
  label: string;
  value: string | number;
  isCurrency?: boolean;
}

export interface CreerClasseurRapportOptions {
  key: string;
  title: string;
  subtitle: string;
  reference: string;
  dateEdition: string;
  auteur: string;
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
  headers: string[];
  columnTypes?: ExcelColumnKind[];
  rows: (string | number)[][];
  kpis?: RapportExcelKpi[];
  includeTotalsRow?: boolean;
}

function inferColumnKind(header: string): ExcelColumnKind {
  const lower = header.toLocaleLowerCase('fr-FR');
  if (lower.includes('fcfa')) return 'currency';
  if (lower.includes('%') || lower.includes('taux')) return 'percent';
  if (lower.includes('date') || lower.includes('échéance')) return 'date';
  if (lower.includes('statut')) return 'status';
  return 'text';
}

function formatExcelDisplayLength(value: string | number, kind: ExcelColumnKind): number {
  if (typeof value === 'number') {
    if (kind === 'currency') {
      return formatFCFA(value).length + 2;
    }
    if (kind === 'percent') {
      return `${value} %`.length + 2;
    }
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').length + 2;
  }
  return String(value ?? '').length;
}

function applyColumnWidthsAndFormats(
  worksheet: XLSX.WorkSheet,
  headers: string[],
  rows: (string | number)[][],
  kinds: ExcelColumnKind[],
  headerRowIndex: number,
  extraColMinWidths: number[] = []
) {
  const colCount = Math.max(headers.length, extraColMinWidths.length);
  const widths = Array.from({ length: colCount }, (_, idx) =>
    Math.max(headers[idx] ? headers[idx].length + 4 : 10, extraColMinWidths[idx] ?? 10)
  );

  rows.forEach((row, rOffset) => {
    const excelRow = headerRowIndex + 1 + rOffset;
    row.forEach((val, cIdx) => {
      const kind = kinds[cIdx] ?? 'text';
      const len = formatExcelDisplayLength(val, kind);
      if (len + 3 > (widths[cIdx] ?? 10)) {
        widths[cIdx] = len + 3;
      }
      if (typeof val === 'number') {
        const ref = XLSX.utils.encode_cell({ r: excelRow, c: cIdx });
        const cell = worksheet[ref];
        if (cell) {
          cell.t = 'n';
          cell.v = val;
          if (kind === 'currency') {
            cell.z = '#,##0 "FCFA"';
          } else if (kind === 'percent') {
            cell.z = '0.##" %"';
          } else {
            cell.z = '#,##0';
          }
        }
      }
    });
  });

  worksheet['!cols'] = widths.map((wch) => ({
    wch: Math.min(Math.max(wch, 12), 48),
  }));

  worksheet['!margins'] = {
    left: 0.4,
    right: 0.4,
    top: 0.5,
    bottom: 0.5,
    header: 0.25,
    footer: 0.25,
  };
}

export function creerClasseurExcel(
  headers: string[],
  rows: (string | number)[][],
  sheetName: string
): XLSX.WorkBook {
  const kinds = headers.map(inferColumnKind);
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  applyColumnWidthsAndFormats(worksheet, headers, rows, kinds, 0);

  worksheet['!rows'] = [
    { hpt: 24 },
    ...rows.map(() => ({ hpt: 20 })),
  ];

  if (headers.length > 0) {
    worksheet['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: Math.max(rows.length, 1), c: headers.length - 1 },
      }),
    };
  }

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: sheetName,
    Author: 'PREUVILEO-MANAGE',
    CreatedDate: new Date(),
  };
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  return workbook;
}

export function creerClasseurRapportEntreprise(
  options: CreerClasseurRapportOptions
): XLSX.WorkBook {
  const {
    title,
    subtitle,
    reference,
    dateEdition,
    auteur,
    agence,
    headers,
    rows,
    kpis = [],
    includeTotalsRow = true,
  } = options;

  const kinds =
    options.columnTypes && options.columnTypes.length === headers.length
      ? options.columnTypes
      : headers.map(inferColumnKind);

  const totalCols = Math.max(headers.length, 4);
  const lastCol = totalCols - 1;
  const aoa: (string | number)[][] = [];
  const merges: XLSX.Range[] = [];
  const rowHeights: XLSX.RowInfo[] = [];

  const pushMergedRow = (text: string, heightPt: number) => {
    const r = aoa.length;
    const row = Array.from({ length: totalCols }, (_, idx) => (idx === 0 ? text : ''));
    aoa.push(row);
    merges.push({ s: { r, c: 0 }, e: { r, c: lastCol } });
    rowHeights.push({ hpt: heightPt });
  };

  // Bloc 1 : Identité officielle de l'agence
  pushMergedRow(
    `${agence.nomAgence} — ${agence.activitesAgence}`,
    24
  );
  pushMergedRow(
    `${agence.adresseAgence} · ${agence.localite} · Tél. : ${agence.telephoneAgence} · E-mail : ${agence.emailAgence}`,
    19
  );
  pushMergedRow(
    `CC N° ${agence.ccAgence} · RCCM : ${agence.rccmAgence} · Édité le ${dateEdition} par ${auteur}`,
    19
  );
  aoa.push([]);
  rowHeights.push({ hpt: 10 });

  // Bloc 2 : Titre et périmètre du rapport
  pushMergedRow(`${title.toLocaleUpperCase('fr-FR')}  |  Réf. ${reference}`, 26);
  pushMergedRow(subtitle, 20);
  aoa.push([]);
  rowHeights.push({ hpt: 10 });

  // Bloc 3 : Indicateurs clés de synthèse
  const kpiRowEntries: { rowIdx: number; kpi: RapportExcelKpi; valueCol: number }[] = [];
  if (kpis.length > 0) {
    pushMergedRow('SYNTHÈSE & INDICATEURS CLÉS', 21);
    for (let i = 0; i < kpis.length; i += 2) {
      const left = kpis[i];
      const right = kpis[i + 1];
      const r = aoa.length;
      const line: (string | number)[] = Array.from({ length: totalCols }, () => '');
      line[0] = left.label;
      line[1] = left.value;
      kpiRowEntries.push({ rowIdx: r, kpi: left, valueCol: 1 });
      if (right && totalCols >= 4) {
        line[2] = right.label;
        line[3] = right.value;
        kpiRowEntries.push({ rowIdx: r, kpi: right, valueCol: 3 });
      } else if (right) {
        aoa.push(line);
        rowHeights.push({ hpt: 20 });
        const r2 = aoa.length;
        const line2: (string | number)[] = Array.from({ length: totalCols }, () => '');
        line2[0] = right.label;
        line2[1] = right.value;
        kpiRowEntries.push({ rowIdx: r2, kpi: right, valueCol: 1 });
        aoa.push(line2);
        rowHeights.push({ hpt: 20 });
        continue;
      }
      aoa.push(line);
      rowHeights.push({ hpt: 20 });
    }
    aoa.push([]);
    rowHeights.push({ hpt: 10 });
  }

  // Bloc 4 : Tableau principal structuré
  const tableHeaderRowIdx = aoa.length;
  aoa.push([...headers]);
  rowHeights.push({ hpt: 25 });

  const firstDataRowIdx = aoa.length;
  for (const row of rows) {
    aoa.push([...row]);
    rowHeights.push({ hpt: 20 });
  }
  const lastDataRowIdx = aoa.length - 1;

  const currencyCols = kinds
    .map((kind, idx) => (kind === 'currency' ? idx : -1))
    .filter((idx) => idx >= 0);

  let totalsRowIdx = -1;
  if (includeTotalsRow && rows.length > 0 && currencyCols.length > 0) {
    totalsRowIdx = aoa.length;
    const totalRow: (string | number)[] = headers.map((_, colIdx) => {
      if (colIdx === 0) return 'TOTAL GÉNÉRAL';
      if (currencyCols.includes(colIdx)) {
        return rows.reduce(
          (sum, current) =>
            sum + (typeof current[colIdx] === 'number' ? Number(current[colIdx]) : 0),
          0
        );
      }
      return '';
    });
    aoa.push(totalRow);
    rowHeights.push({ hpt: 23 });
  }

  aoa.push([]);
  rowHeights.push({ hpt: 12 });
  pushMergedRow(
    `Document généré localement par PREUVILEO-MANAGE · ${agence.nomAgence} (${agence.localite})`,
    18
  );

  const reportSheet = XLSX.utils.aoa_to_sheet(aoa);
  reportSheet['!merges'] = merges;
  reportSheet['!rows'] = rowHeights;

  // Formatage des KPI numériques
  for (const entry of kpiRowEntries) {
    if (typeof entry.kpi.value === 'number') {
      const ref = XLSX.utils.encode_cell({ r: entry.rowIdx, c: entry.valueCol });
      const cell = reportSheet[ref];
      if (cell) {
        cell.t = 'n';
        cell.v = entry.kpi.value;
        cell.z = entry.kpi.isCurrency ? '#,##0 "FCFA"' : '#,##0';
      }
    }
  }

  // Minimum widths prenant en compte les KPIs sans être faussés par les bandeaux fusionnés
  const minWidths = Array.from({ length: totalCols }, (_, colIdx) => {
    let w = headers[colIdx] ? headers[colIdx].length + 4 : 14;
    for (const entry of kpiRowEntries) {
      if (colIdx === 0 || colIdx === 2) {
        w = Math.max(w, entry.kpi.label.length + 3);
      }
      if (colIdx === entry.valueCol) {
        const valLen =
          typeof entry.kpi.value === 'number'
            ? formatFCFA(entry.kpi.value).length + 3
            : String(entry.kpi.value).length + 3;
        w = Math.max(w, valLen);
      }
    }
    return w;
  });

  applyColumnWidthsAndFormats(
    reportSheet,
    headers,
    rows,
    kinds,
    tableHeaderRowIdx,
    minWidths
  );

  // Injecter les formules Excel SUM réelles sur la ligne TOTAL GÉNÉRAL
  if (totalsRowIdx >= 0 && lastDataRowIdx >= firstDataRowIdx) {
    for (const colIdx of currencyCols) {
      const colLetter = XLSX.utils.encode_col(colIdx);
      const ref = XLSX.utils.encode_cell({ r: totalsRowIdx, c: colIdx });
      const cachedTotal = rows.reduce(
        (sum, current) =>
          sum + (typeof current[colIdx] === 'number' ? Number(current[colIdx]) : 0),
        0
      );
      reportSheet[ref] = {
        t: 'n',
        v: cachedTotal,
        f: `SUM(${colLetter}${firstDataRowIdx + 1}:${colLetter}${lastDataRowIdx + 1})`,
        z: '#,##0 "FCFA"',
      };
      if (reportSheet['!cols']?.[colIdx]) {
        const totalWidth = formatFCFA(cachedTotal).length + 4;
        reportSheet['!cols'][colIdx].wch = Math.min(
          Math.max(reportSheet['!cols'][colIdx].wch ?? 12, totalWidth),
          48
        );
      }
    }
  }

  if (headers.length > 0) {
    reportSheet['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: tableHeaderRowIdx, c: 0 },
        e: { r: Math.max(lastDataRowIdx, tableHeaderRowIdx), c: headers.length - 1 },
      }),
    };
  }

  // Onglet 2 : Données brutes structurées (sans cellules fusionnées)
  const rawSheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  applyColumnWidthsAndFormats(rawSheet, headers, rows, kinds, 0);
  rawSheet['!rows'] = [{ hpt: 24 }, ...rows.map(() => ({ hpt: 20 }))];
  if (headers.length > 0) {
    rawSheet['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: Math.max(rows.length, 1), c: headers.length - 1 },
      }),
    };
  }

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: title,
    Subject: subtitle,
    Author: auteur,
    Company: agence.nomAgence,
    CreatedDate: new Date(),
  };
  XLSX.utils.book_append_sheet(workbook, reportSheet, 'Rapport');
  XLSX.utils.book_append_sheet(workbook, rawSheet, 'Donnees');
  return workbook;
}

export interface EncaissementJournalier {
  id: string;
  date: string;
  nom: string;
  logement: string;
  mode: 'ESPECES' | 'MOBILE_MONEY';
  montant: number;
  reference?: string;
  origine: 'LOYER' | 'VISITE';
}

export interface RecapitulatifJournalier {
  date: string;
  encaissements: EncaissementJournalier[];
  totalJour: number;
  totalMois: number;
  especes: number;
  mobileMoney: number;
}

export function calculerRecapitulatifJournalier(
  state: Pick<
    AppState,
    'paiements' | 'encaissementsVisites' | 'candidats' | 'locataires' | 'baux' | 'logements'
  >,
  date: string
): RecapitulatifJournalier {
  const mois = date.slice(0, 7);
  const payments = state.paiements.filter((payment) => !payment.annule);
  const entries: EncaissementJournalier[] = [];

  for (const payment of payments) {
    if (!payment.datePaiement.startsWith(mois)) continue;
    const bail = state.baux.find((item) => item.id === payment.bailId);
    const locataire = state.locataires.find((item) => item.id === payment.locataireId);
    const logement = bail
      ? state.logements.find((item) => item.id === bail.logementId)
      : undefined;
    entries.push({
      id: `loyer-${payment.id}`,
      date: payment.datePaiement,
      nom: locataire ? `${locataire.prenom} ${locataire.nom}` : 'Locataire non identifié',
      logement: logement?.designation ?? 'Logement non identifié',
      mode: payment.mode,
      montant: payment.montant,
      reference: payment.referenceMM,
      origine: 'LOYER',
    });
  }

  for (const fee of state.encaissementsVisites) {
    if (!fee.dateEncaissement.startsWith(mois)) continue;
    const candidat = state.candidats.find((item) => item.id === fee.candidatId);
    const logement = candidat
      ? state.logements.find((item) => item.id === candidat.logementViseId)
      : undefined;
    entries.push({
      id: `visite-${fee.id}`,
      date: fee.dateEncaissement,
      nom: candidat ? `${candidat.prenom} ${candidat.nom}` : 'Candidat non identifié',
      logement: logement?.designation ?? 'Logement non identifié',
      mode: fee.mode,
      montant: fee.montant,
      origine: 'VISITE',
    });
  }

  const encaissements = entries
    .filter((entry) => entry.date === date)
    .sort((left, right) => left.nom.localeCompare(right.nom, 'fr'));
  const sum = (items: EncaissementJournalier[]) =>
    items.reduce((total, item) => total + item.montant, 0);
  const especes = sum(encaissements.filter((entry) => entry.mode === 'ESPECES'));
  const mobileMoney = sum(encaissements.filter((entry) => entry.mode === 'MOBILE_MONEY'));

  return {
    date,
    encaissements,
    totalJour: sum(encaissements),
    totalMois: sum(entries.filter((entry) => entry.date.startsWith(mois))),
    especes,
    mobileMoney,
  };
}

export function lignesClotureMois(clotures: MoisCloture[]) {
  return clotures.map((cloture) => ({
    Mois: `${String(cloture.mois).padStart(2, '0')}/${cloture.annee}`,
    'Date de clôture': cloture.dateCloture,
    'Montant attendu (FCFA)': cloture.totauxFiges.attendu,
    'Montant encaissé (FCFA)': cloture.totauxFiges.encaisse,
    'Reste dû (FCFA)': cloture.totauxFiges.reste,
  }));
}

export function formatModePaiement(mode: 'ESPECES' | 'MOBILE_MONEY'): string {
  return mode === 'ESPECES' ? 'Espèces' : 'Mobile Money';
}

export function formatMontantRapport(montant: number): string {
  return formatFCFA(montant);
}
