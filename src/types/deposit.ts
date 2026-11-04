export type StatutCaution = 'ACTIVE' | 'RESTITUEE' | 'RESTITUEE_PARTIELLEMENT';

export interface Caution {
  id: number;
  bailId: number;
  montantVerse: number; // Entier FCFA (2 mois de loyer par défaut)
  montantRestitue?: number; // Caution - Travaux de remise en état
  dateVersement: string;
  dateRestitution?: string;
  montantTravauxDeduits?: number;
  statut: StatutCaution;
}

export interface FraisEntree {
  id: number;
  bailId: number;
  montantTotal: number; // 1 mois de loyer (entier FCFA)
  nombreParties: 2 | 3;
  partDemarcheur: number; // Entier FCFA
  partProprietaire: number; // Entier FCFA
  partEntreprise?: number; // Entier FCFA si 3 parties
  dateReglement: string;
}
