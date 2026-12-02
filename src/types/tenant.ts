export type StatutBail = 'ACTIF' | 'TERMINE';
export type TypeEtatDesLieux = 'ENTREE' | 'SORTIE';
export type TypePieceIdentite = 'CNI' | 'Passeport' | 'Attestation';

export interface EtatDesLieux {
  id: number;
  bailId: number;
  type: TypeEtatDesLieux;
  date: string; // AAAA-MM-JJ
  observations: string;
  photos: string[]; // Chemins ou noms de fichiers locaux
  responsableId: number;
}

export interface Locataire {
  id: number;
  code: string; // format LOC-XXXX
  nom: string;
  prenom: string;
  telephone: string;
  telephoneSecondaire?: string;
  typeIdentite: TypePieceIdentite | string;
  numeroIdentite: string;
  dateExpirationPiece?: string; // Passeport uniquement (AAAA-MM-JJ)
  dateDelivrancePiece?: string; // Attestation d'identité uniquement (AAAA-MM-JJ)
  profession?: string;
  dateCreation: string;
}

export interface Bail {
  id: number;
  locataireId: number;
  logementId: number;
  dateEntree: string; // AAAA-MM-JJ
  dateSortie?: string; // AAAA-MM-JJ si terminé
  loyerConvenu: number; // Entier FCFA
  moisCaution: number; // 2 par défaut
  montantCaution: number; // Entier FCFA
  moisAvance: number; // 2 par défaut
  montantAvance: number; // Entier FCFA
  fraisEntree: number; // Entier FCFA (équivalent 1 mois de loyer)
  statut: StatutBail;
  dateCreation: string;
}
