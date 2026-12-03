import type { Bail, Locataire, Logement, Quittance } from '@/types';

export type TenantMode = 'CANDIDAT' | 'EXISTANT' | 'NOUVEAU';

export interface NouveauLocataireForm {
  nom: string;
  prenom: string;
  telephone: string;
  telephoneSecondaire: string;
  typeIdentite: string;
  numeroIdentite: string;
  dateExpirationPiece: string;
  dateDelivrancePiece: string;
  profession: string;
}

export interface AttributionResult {
  bail: Bail;
  logement: Logement;
  locataire: Locataire;
  quittances: Quittance[];
}

export const STEPS = [
  { id: 1, label: 'Locataire' },
  { id: 2, label: 'Bail' },
  { id: 3, label: 'Confirmation' },
];

export const emptyNouveauLocataire = (): NouveauLocataireForm => ({
  nom: '',
  prenom: '',
  telephone: '',
  telephoneSecondaire: '',
  typeIdentite: 'CNI',
  numeroIdentite: '',
  dateExpirationPiece: '',
  dateDelivrancePiece: '',
  profession: '',
});

export function nextMonthStart(date: string): string {
  const [year, month] = date.split('-').map(Number);
  const first = new Date(Date.UTC(year, month, 1));
  return `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

export function computeDateSortie(dateEntree: string, dureeMois: number): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateEntree) || dureeMois < 1) return undefined;
  const [year, month] = dateEntree.split('-').map(Number);
  const end = new Date(Date.UTC(year, month - 1 + dureeMois, 0));
  return `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}-${String(
    end.getUTCDate()
  ).padStart(2, '0')}`;
}

export function formatNom(prenom: string, nom: string): string {
  return `${prenom} ${nom}`.trim();
}
