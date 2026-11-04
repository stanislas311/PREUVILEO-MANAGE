export type StatutLogement = 'OCCUPE' | 'VACANT' | 'EN_TRAVAUX';

export interface Logement {
  id: number;
  code: string; // format LOG-XXXX (ex: PAL-01)
  proprieteId: number;
  designation: string; // "PAL-01", "Studio A", etc.
  type: string; // "Studio", "2 pièces", "3 pièces", "Villa"
  description?: string;
  loyerMensuel: number; // Entier FCFA
  statut: StatutLogement;
  compteurEau?: string;
  compteurElectricite?: string;
  dateLiberation?: string; // si vacant
}

export interface Propriete {
  id: number;
  code: string; // format BIEN-XXXX (ex: PAL-SAMO)
  proprietaireId: number;
  nom: string; // "Résidence Les Palmiers"
  adresse: string;
  localite: 'Samo' | 'Bassam' | 'Port-Bouët' | 'Abobo' | 'Marcory' | string;
  description?: string;
  photoUrl?: string;
  nombreLogements: number;
  archive: boolean;
}
