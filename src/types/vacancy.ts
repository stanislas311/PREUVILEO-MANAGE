export type StatutVisite = 'PLANIFIEE' | 'EFFECTUEE' | 'ANNULEE';

export interface Candidat {
  id: number;
  nom: string;
  prenom: string;
  telephone: string;
  logementViseId: number;
  dateVisite?: string; // AAAA-MM-JJ
  heureVisite?: string; // HH:mm
  canalContact?: 'TELEPHONE' | 'WHATSAPP';
  statutVisite: StatutVisite;
  transformeEnLocataire: boolean;
  locataireId?: number;
  enregistreParId: number;
  dateEnregistrement: string;
}
