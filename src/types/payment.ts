export type StatutEcheance = 'A_ECHOIR' | 'IMPAYEE' | 'PARTIELLE' | 'SOLDEE';
export type ModePaiement = 'ESPECES' | 'MOBILE_MONEY';

export interface Echeance {
  id: number;
  bailId: number;
  mois: number; // 1-12
  annee: number;
  montant: number; // Entier FCFA
  dateLimite: string; // AAAA-MM-10 (toujours le 10 du mois)
  montantPaye: number; // Entier FCFA
  resteDu: number; // montant - montantPaye (entier FCFA)
  statut: StatutEcheance; // A_ECHOIR, IMPAYEE, PARTIELLE, SOLDEE
  penalite?: number; // Facultative, 0 par défaut
}

export interface Paiement {
  id: number;
  bailId: number;
  locataireId: number;
  montant: number; // Entier FCFA
  datePaiement: string; // AAAA-MM-JJ
  mode: ModePaiement;
  referenceMM?: string;
  annule: boolean;
  motifAnnulation?: string;
  dateAnnulation?: string;
  utilisateurAnnulationId?: number;
  confirmeDoublon?: boolean;
  utilisateurSaisieId: number;
  dateSaisie: string;
}

export interface Quittance {
  id: number;
  numero: number; // Entier séquentiel à 7 chiffres (ex: 0004521)
  paiementId: number;
  dateEmission: string; // AAAA-MM-JJ
  locataireId: number;
  logementId: number;
  proprietaireId: number;
  periodeCouverte: string; // Ex: "Octobre 2026" ou "Janvier - Février 2026"
  montant: number; // Entier FCFA
  montantEnLettres: string; // "quatre-vingt mille francs CFA"
  motif?: string;
  avance?: number;
  reste?: number;
  modePaiement: ModePaiement;
  referenceMM?: string;
  soldeRestantDu: number; // Entier FCFA (0 si soldé)
  annulee: boolean;
  motifAnnulation?: string;
  estDuplicata: boolean;
}

/** Lien d'imputation FIFO d'un paiement sur une échéance (pour annulation exacte). */
export interface AffectationPaiement {
  id: number;
  paiementId: number;
  echeanceId: number;
  montant: number; // Entier FCFA
}

/** Avance de loyer issue d'un surplus de paiement. */
export interface AvanceLoyer {
  id: number;
  bailId: number;
  locataireId: number;
  paiementId: number;
  montant: number; // Entier FCFA
  date: string;
}
