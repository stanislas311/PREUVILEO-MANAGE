import { Echeance } from '@/types';

const MOIS_FR = [
  '', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

/**
 * Formate une date ISO ou "AAAA-MM-JJ" en "JJ/MM/AAAA"
 */
export function formatDateFR(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const clean = dateStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Nom du mois et année (ex: mois=10, annee=2026 -> "Octobre 2026")
 */
export function formatMoisAnnee(mois: number, annee: number): string {
  return `${MOIS_FR[mois] || mois} ${annee}`;
}

/**
 * Règle de gestion RG-30 & US-045 :
 * Le retard n'est pas un statut stocké mais un calcul dynamique.
 * Une échéance est en retard si elle n'est pas soldée ET que la date du jour
 * dépasse la date limite (le 10 du mois). S'applique aussi aux échéances partielles.
 */
export function estEnRetard(echeance: Pick<Echeance, 'statut' | 'dateLimite'>, dateReference: string): boolean {
  if (echeance.statut === 'SOLDEE') {
    return false;
  }
  // Comparaison de chaînes ISO AAAA-MM-JJ (ordonnancement lexicographique fiable)
  return dateReference > echeance.dateLimite;
}

/**
 * Calcul du nombre de jours de retard par rapport à la date de référence
 */
export function joursDeRetard(echeance: Pick<Echeance, 'statut' | 'dateLimite'>, dateReference: string): number {
  if (!estEnRetard(echeance, dateReference)) {
    return 0;
  }
  const dateLim = new Date(echeance.dateLimite);
  const dateRef = new Date(dateReference);
  const diffTime = dateRef.getTime() - dateLim.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}
