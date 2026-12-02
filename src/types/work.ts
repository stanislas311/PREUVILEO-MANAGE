export type StatutTravaux = 'EN_COURS' | 'TERMINE';

export interface Travaux {
  id: number;
  logementId: number;
  proprieteId: number;
  nature?: string; // Nature courte des travaux (ex. Réfection peinture)
  description: string;
  montant: number; // Entier FCFA
  date: string; // AAAA-MM-JJ
  statut: StatutTravaux;
  estRemiseEnEtat: boolean; // true si déduit de la caution du locataire à la sortie
  bailId?: number; // si remise en état
  accordProprietaire: boolean;
  justificatifs?: string[]; // Devis, factures, photos
}
