export type EtapeImpaye = 'RELANCE' | 'SOMMATION' | 'MISE_EN_DEMEURE' | 'HUISSIER' | 'ISSUE';
export type IssueImpaye = 'REGLEMENT' | 'EXPULSION_SANS_RECOUVREMENT' | 'POURSUITE_EN_JUSTICE';

export interface EtapeImpayeHistorique {
  id: number;
  dossierId: number;
  etape: EtapeImpaye;
  date: string; // AAAA-MM-JJ
  document?: string;
  responsableId: number;
  commentaire?: string;
}

export interface DossierImpaye {
  id: number;
  bailId: number;
  locataireId: number;
  dateOuverture: string; // AAAA-MM-JJ
  montantDu: number;     // Entier FCFA
  etapeActuelle: EtapeImpaye;
  fraisProcedure: number; // Entier FCFA imputés au propriétaire
  issue?: IssueImpaye;
  dateIssue?: string;
  commentaireIssue?: string;
  clos: boolean;
}

export interface ImportBatch {
  id: string; // ex: "BATCH-20261107-1"
  date: string;
  fichierNom: string;
  lignesImportees: number;
  anomaliesTraitees: number;
  utilisateurId: number;
  statut: 'VALIDE' | 'ANNULE_ROLLBACK';
  createdLocataireIds: number[];
  createdLogementIds: number[];
  createdBailIds: number[];
}
