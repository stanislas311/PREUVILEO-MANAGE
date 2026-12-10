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
  modeleId?: number | null;
  contenuDisponible?: boolean;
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

export type DocumentTemplateTarget = 'BAIL' | 'MANDAT' | 'DOCUMENT';

export interface DocumentTemplate {
  id: number;
  code: string;
  nom: string;
  description: string;
  cible: DocumentTemplateTarget;
  categorie: string;
  contenuHtml: string;
  version: number;
  ordre: number;
  placeholders: string[];
  modifieParId: number | null;
  dateCreation: string;
  dateModification: string;
}

export interface DocumentTemplateCible {
  type: 'bail' | 'mandat' | 'propriete' | 'proprietaire' | 'locataire';
  id: number;
  module: 'LOCATAIRES' | 'LOGEMENTS' | 'PROPRIETAIRES';
  propertyIds: number[];
}

export interface PreparedDocument {
  modele: DocumentTemplate;
  cible: DocumentTemplateCible;
  contenuHtml: string;
  placeholders: string[];
  impayes: Array<{
    periode: string;
    dateLimite: string;
    montant: number;
    resteDu: number;
  }>;
}

export interface DocumentTemplateVersion {
  id: number;
  modeleId: number;
  version: number;
  creeParId: number | null;
  dateCreation: string;
}

export interface DocumentContent {
  id: number;
  modeleId: number | null;
  contenuHtml: string;
  version: number;
  categorie: string;
}
