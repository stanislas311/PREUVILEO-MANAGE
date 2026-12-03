import type {
  AffectationPaiement,
  AvanceLoyer,
  Bail,
  Candidat,
  Caution,
  Echeance,
  FraisEntree,
  JournalOperation,
  Locataire,
  Logement,
  Paiement,
  Propriete,
  Quittance,
  StatutLogement,
  Travaux,
} from '@/types';
import type { MoisCloture } from '@/store/useAppStore';
import type { LeaseCreatePayload } from '@/services/leaseService';

export interface UnitLifecycleSnapshot {
  logements: Logement[];
  proprietes: Propriete[];
  locataires: Locataire[];
  candidats: Candidat[];
  baux: Bail[];
  echeances: Echeance[];
  cautions: Caution[];
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  fraisEntrees: FraisEntree[];
  travaux: Travaux[];
  moisClotures: MoisCloture[];
  journal: JournalOperation[];
  prochainNumeroQuittance: number;
  dateReference: string;
}

export interface NouveauLocataireAttributionInput {
  nom: string;
  prenom: string;
  telephone: string;
  telephoneSecondaire?: string;
  typeIdentite?: 'CNI' | 'Passeport' | 'Attestation' | string;
  numeroIdentite?: string;
  dateExpirationPiece?: string;
  dateDelivrancePiece?: string;
  profession?: string;
}

export interface AttribuerLogementInput {
  logementId: number;
  candidatId?: number;
  locataireId?: number;
  nouveauLocataire?: NouveauLocataireAttributionInput;
  bail: {
    dateEntree: string;
    dateSortie?: string;
    loyerConvenu: number;
    moisCaution: number;
    montantCaution?: number;
    moisAvance: number;
    montantAvance?: number;
    fraisEntree?: number;
  };
  modeVersementEntree?: 'COMBINE' | 'SEPARE';
  motifsQuittancesEntree?: LeaseCreatePayload['motifsQuittancesEntree'];
  fraisEntreeSplit?: LeaseCreatePayload['fraisEntreeSplit'];
  dureeMoisDefaut?: number;
  utilisateurId: number;
  utilisateurNom?: string;
  dateHeure?: string;
}

export type AttribuerLogementResult =
  | {
      ok: true;
      snapshot: UnitLifecycleSnapshot;
      bail: Bail;
      logement: Logement;
      locataire: Locataire;
      candidat?: Candidat;
      echeances: Echeance[];
      caution: Caution;
      paiements: Paiement[];
      quittances: Quittance[];
      affectations: AffectationPaiement[];
      avances: AvanceLoyer[];
      fraisEntree?: FraisEntree;
      journal: JournalOperation[];
    }
  | { ok: false; error: string };

export interface TravauxRemiseEnEtatInput {
  description?: string;
  montant: number;
  date?: string;
  accordProprietaire?: boolean;
  justificatifs?: string[];
}

export interface EtatDesLieuxSortieInput {
  date?: string;
  observations: string;
}

export interface LibererLogementInput {
  logementId: number;
  dateSortie?: string;
  loyerDemande?: number;
  travauxRemiseEnEtat?: TravauxRemiseEnEtatInput;
  etatDesLieuxSortie?: EtatDesLieuxSortieInput;
  utilisateurId: number;
  utilisateurNom?: string;
  dateHeure?: string;
}

export interface ImpayesSortieSummary {
  existe: boolean;
  nombreEcheances: number;
  montantTotal: number;
  echeanceIds: number[];
}

export type LibererLogementResult =
  | {
      ok: true;
      snapshot: UnitLifecycleSnapshot;
      bail: Bail;
      logement: Logement;
      caution?: Caution;
      montantRestitue: number;
      travauxDeduits: number;
      travauxRemiseEnEtat?: Travaux;
      impayesSortie: ImpayesSortieSummary;
      alerteImpayes?: string;
      journal: JournalOperation;
    }
  | { ok: false; error: string };

export function maxId(items: ReadonlyArray<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0);
}

export function isValidIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function nextLocataireCode(locataires: Locataire[]): string {
  let maxNum = locataires.length;
  for (const loc of locataires) {
    const match = /^LOC-(\d+)$/.exec(loc.code.trim().toUpperCase());
    if (match) maxNum = Math.max(maxNum, Number(match[1]));
  }
  return `LOC-${String(maxNum + 1).padStart(4, '0')}`;
}

/**
 * Un logement est occupé si et seulement s'il possède un bail ACTIF.
 */
export function estLogementOccupe(
  logementId: number,
  baux: ReadonlyArray<Pick<Bail, 'logementId' | 'statut'>>
): boolean {
  return baux.some((bail) => bail.logementId === logementId && bail.statut === 'ACTIF');
}

/**
 * Statut dérivé d'un logement à partir des baux actifs.
 */
export function getStatutLogementDerive(
  logement: Pick<Logement, 'id' | 'statut'>,
  baux: ReadonlyArray<Pick<Bail, 'logementId' | 'statut'>>
): StatutLogement {
  if (estLogementOccupe(logement.id, baux)) {
    return 'OCCUPE';
  }
  if (logement.statut === 'EN_TRAVAUX') {
    return 'EN_TRAVAUX';
  }
  return 'VACANT';
}

/**
 * Synchronise le champ `statut` des logements avec les baux actifs.
 */
export function synchroniserStatutLogements(
  logements: Logement[],
  baux: ReadonlyArray<Pick<Bail, 'logementId' | 'statut'>>
): Logement[] {
  return logements.map((logement) => {
    const statut = getStatutLogementDerive(logement, baux);
    if (statut === 'OCCUPE') {
      return logement.statut === 'OCCUPE' && logement.dateLiberation === undefined
        ? logement
        : { ...logement, statut: 'OCCUPE', dateLiberation: undefined };
    }
    return logement.statut === statut ? logement : { ...logement, statut };
  });
}
