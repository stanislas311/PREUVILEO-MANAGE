import * as XLSX from 'xlsx';
import type { AppState, MoisCloture } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';

export function creerClasseurExcel(
  headers: string[],
  rows: (string | number)[][],
  sheetName: string
): XLSX.WorkBook {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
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
