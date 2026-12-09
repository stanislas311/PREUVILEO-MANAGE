export interface PhotoProprieteApi {
  id: string;
  proprieteId: number;
  nomFichier: string;
  mimeType: string | null;
  taille: number;
  estCouverture: boolean;
  ordre: number;
  dateAjout: string;
  url: string;
}

export interface PieceIdentiteDocument {
  id: number;
  locataireId: number;
  typePiece: 'CNI' | 'Passeport' | 'Attestation';
  cote: 'RECTO' | 'VERSO' | null;
  nomFichier: string;
  mimeType: string;
  taille: number;
  ajouteParId: number | null;
  dateAjout: string;
  url: string;
}

export interface FichierInspection {
  id: number;
  nomFichier: string;
  mimeType: string;
  taille: number;
  dateAjout: string;
  url: string;
}

export interface EtatDesLieuxApi {
  id: number;
  bailId: number;
  type: 'ENTREE' | 'SORTIE';
  date: string;
  observations: string;
  photos: string[];
  fichiers: FichierInspection[];
  responsableId: number;
}

export interface DocumentTravaux {
  id: number;
  travauxId: number;
  nomFichier: string;
  mimeType: string;
  taille: number;
  ajouteParId: number;
  dateAjout: string;
  url: string;
}

export interface DocumentRattache {
  id: number;
  bailId: number | null;
  mandatId: number | null;
  proprieteId: number | null;
  proprietaireId: number | null;
  locataireId: number | null;
  categorie: string;
  nomFichier: string;
  mimeType: string;
  taille: number;
  version: number;
  versionPrecedenteId: number | null;
  derniereVersion: boolean;
  ajouteParId: number;
  dateAjout: string;
  url: string;
}

export interface CibleDocument {
  bailId?: number;
  mandatId?: number;
  proprieteId?: number;
  proprietaireId?: number;
  locataireId?: number;
}
