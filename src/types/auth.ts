export type NiveauDroit = 'AUCUN' | 'LECTURE' | 'MODIFICATION';

export interface DroitFonction {
  fonction: string; // 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS', 'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'ADMINISTRATION'
  niveau: NiveauDroit;
}

export interface Role {
  id: number;
  nom: 'Administrateur' | 'Gestionnaire' | 'Agent' | string;
  droits: DroitFonction[];
  protege?: boolean; // true pour Administrateur
}

export interface Utilisateur {
  id: number;
  nom: string;
  prenom: string;
  identifiant: string; // unique
  motDePasse: string;
  role: Role;
  droitsPersonnalises?: DroitFonction[];
  doitChangerMotDePasse?: boolean;
  questionSecrete?: string;
  reponseSecrete?: string;
  actif: boolean;
  echecsConnexion: number;
  bloque: boolean;
  derniereConnexion?: string; // ISO date
  proprietesAutorisees?: number[]; // IDs des propriétés autorisées (restriction de scope)
}
