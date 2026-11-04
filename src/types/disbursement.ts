import { ModePaiement } from './payment';

export type StatutVersement = 'A_VERSER' | 'VERSE';

export interface Versement {
  id: number;
  proprietaireId: number;
  proprieteId: number;
  moisConcerne: number; // 1-12
  anneeConcernee: number;
  loyersEncaisses: number; // Entier FCFA
  fraisAgence: number;     // Entier FCFA (tauxApplique * loyersEncaisses / 100)
  tauxApplique: number;    // Taux figé sur la ligne (ex: 10)
  montantTravaux: number;  // Entier FCFA déduit
  montantAVerser: number;  // loyersEncaisses - fraisAgence - montantTravaux
  datePrevisionnelle: string; // 15 du mois suivant (AAAA-MM-15)
  dateVersement?: string;  // AAAA-MM-JJ si versé
  mode?: ModePaiement | 'VIREMENT' | 'CHEQUE';
  reference?: string;
  statut: StatutVersement; // A_VERSER, VERSE
  valideParId?: number;
}
