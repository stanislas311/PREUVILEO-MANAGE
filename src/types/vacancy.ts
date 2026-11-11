export type StatutVisite = 'PLANIFIEE' | 'EFFECTUEE' | 'ANNULEE' | 'ACCEPTEE';

export interface Candidat {
  id: number;
  nom: string;
  prenom: string;
  telephone: string;
  logementViseId: number;
  dateVisite: string;
  heureVisite: string;
  canalContact: 'APPEL' | 'WHATSAPP';
  agentId: number;
  statutVisite: StatutVisite;
  transformeEnLocataire: boolean;
  locataireId?: number;
  enregistreParId: number;
  dateEnregistrement: string;
  encaissementVisiteId?: number;
}

export interface EncaissementVisite {
  id: number;
  candidatId: number;
  montant: number;
  dateEncaissement: string;
  mode: 'ESPECES' | 'MOBILE_MONEY';
  utilisateurId: number;
}
