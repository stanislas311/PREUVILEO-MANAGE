import type { StatutEcheance } from '@/types';

export type TabId = 'mois' | 'quittances';

export const STATUT_LABEL: Record<StatutEcheance, string> = {
  SOLDEE: 'Soldée',
  PARTIELLE: 'Partielle',
  IMPAYEE: 'Impayée',
  A_ECHOIR: 'À échoir',
};

export const STATUT_BADGE: Record<
  StatutEcheance,
  'solde' | 'partiel' | 'retard' | 'a_echoir'
> = {
  SOLDEE: 'solde',
  PARTIELLE: 'partiel',
  IMPAYEE: 'retard',
  A_ECHOIR: 'a_echoir',
};

export function shiftMonth(mois: number, annee: number, delta: number) {
  let m = mois + delta;
  let y = annee;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return { mois: m, annee: y };
}
