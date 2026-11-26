export type StatutLogement = 'OCCUPE' | 'VACANT' | 'EN_TRAVAUX';

export interface PhotoPropriete {
  id: string;
  proprieteId: number;
  dataUrl: string;
  nomFichier: string;
  taille: number;
  estCouverture: boolean;
  ordre: number;
  dateAjout: string;
}

export interface Logement {
  id: number;
  code: string; // référence unique dans la propriété (ex: PAL-01)
  proprieteId: number;
  designation: string; // "PAL-01", "Studio A", etc.
  type: string; // "Studio", "2 pièces", "3 pièces", "Villa"
  description?: string;
  loyerMensuel: number; // Entier FCFA
  statut: StatutLogement;
  compteurEau?: string; // SODECI
  compteurElectricite?: string; // CIE
  dateLiberation?: string; // si vacant
  etat?: string; // "Très bon état", "Bon état", "Moyen", "À rénover"
  tauxCommissionSpecifique?: number;
  aConfigurer?: boolean; // loyer / compteurs à compléter ultérieurement
}

export interface Propriete {
  id: number;
  code: string; // format BIEN-XXXX (ex: PAL-SAMO)
  proprietaireId: number;
  nom: string; // "Résidence Les Palmiers"
  adresse: string;
  localite: 'Samo' | 'Bassam' | 'Port-Bouët' | 'Abobo' | 'Marcory' | string;
  description?: string;
  etatGeneral?: string; // "Très bon état", "Bon état", "Travaux à prévoir", "Rénovation"
  notes?: string;
  photoUrl?: string;
  photoCouvertureId?: string;
  nombrePhotos?: number;
  photos?: PhotoPropriete[];
  nombreLogements: number;
  archive: boolean;
}
