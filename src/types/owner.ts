export interface Mandat {
  id: number;
  proprietaireId: number;
  proprieteId: number;
  dateDebut: string; // AAAA-MM-JJ
  dureeMois: number;
  dateFin: string;   // AAAA-MM-JJ
  tauxCommission: number; // 10 par défaut (entier pourcent)
  actif: boolean;
}

export interface Proprietaire {
  id: number;
  code: string; // format PROP-XXXX
  nom: string;
  prenom?: string;
  telephone: string;
  telephoneSecondaire?: string;
  adresse?: string;
  coordonneesPaiement?: string; // Compte Mobile Money ou RIB bancaire
  estRamiaGroup: boolean; // true si patrimoine propre de l'agence (sans mandat ni frais)
  archive: boolean; // suppression logique (historique conservé)
  dateCreation: string;
}
