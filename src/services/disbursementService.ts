import type {
  Bail,
  Echeance,
  Logement,
  Mandat,
  Propriete,
  Proprietaire,
  Travaux,
  Versement,
} from '@/types';
import {
  calculerFraisAgence,
  calculerMontantAVerser,
} from '@/utils/financialCalculations';

export interface OwnerStatementLine {
  logementId: number;
  designation: string;
  loyerAttendu: number;
  loyerEncaisse: number;
  resteDu: number;
}

export interface OwnerStatement {
  proprietaireId: number;
  proprieteId: number;
  mois: number;
  annee: number;
  lignes: OwnerStatementLine[];
  loyersEncaisses: number;
  tauxApplique: number;
  fraisAgence: number;
  montantTravaux: number;
  montantAVerser: number;
  estRamiaGroup: boolean;
}

function tauxMandat(
  mandats: Mandat[],
  proprieteId: number,
  dateRef: string
): number {
  const actifs = mandats
    .filter(
      (m) =>
        m.proprieteId === proprieteId &&
        m.actif &&
        m.dateDebut <= dateRef &&
        m.dateFin >= dateRef
    )
    .sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
  return actifs[0]?.tauxCommission ?? 10;
}

/**
 * Calcule le versement d'une propriété pour un mois :
 * loyers encaissés − frais d'agence − travaux (non remise en état).
 * RAMIA GROUP : frais 0, aucun versement (montantAVerser = 0, flag).
 */
export function computeOwnerStatement(params: {
  proprietaire: Proprietaire;
  propriete: Propriete;
  mois: number;
  annee: number;
  logements: Logement[];
  baux: Bail[];
  echeances: Echeance[];
  travaux: Travaux[];
  mandats: Mandat[];
  dateRef: string;
}): OwnerStatement {
  const {
    proprietaire,
    propriete,
    mois,
    annee,
    logements,
    baux,
    echeances,
    travaux,
    mandats,
    dateRef,
  } = params;

  const units = logements.filter((l) => l.proprieteId === propriete.id);
  const lignes: OwnerStatementLine[] = [];

  for (const unit of units) {
    const bail = baux.find((b) => b.logementId === unit.id && b.statut === 'ACTIF');
    if (!bail) continue;
    const ech = echeances.find(
      (e) => e.bailId === bail.id && e.mois === mois && e.annee === annee
    );
    if (!ech) continue;
    lignes.push({
      logementId: unit.id,
      designation: unit.designation,
      loyerAttendu: ech.montant,
      loyerEncaisse: ech.montantPaye,
      resteDu: ech.resteDu,
    });
  }

  const loyersEncaisses = lignes.reduce((s, l) => s + l.loyerEncaisse, 0);
  const estRamia = Boolean(proprietaire.estRamiaGroup);
  const taux = estRamia ? 0 : tauxMandat(mandats, propriete.id, dateRef);
  const fraisAgence = calculerFraisAgence(loyersEncaisses, taux, estRamia);

  const montantTravaux = travaux
    .filter(
      (t) =>
        t.proprieteId === propriete.id &&
        !t.estRemiseEnEtat &&
        t.statut === 'TERMINE' &&
        t.date.startsWith(`${annee}-${String(mois).padStart(2, '0')}`)
    )
    .reduce((s, t) => s + t.montant, 0);

  const montantAVerser = estRamia
    ? 0
    : calculerMontantAVerser(loyersEncaisses, fraisAgence, montantTravaux);

  return {
    proprietaireId: proprietaire.id,
    proprieteId: propriete.id,
    mois,
    annee,
    lignes,
    loyersEncaisses,
    tauxApplique: taux,
    fraisAgence,
    montantTravaux,
    montantAVerser,
    estRamiaGroup: estRamia,
  };
}

/** Date prévisionnelle = 15 du mois suivant. */
export function datePrevisionnelleVersement(mois: number, annee: number): string {
  let m = mois + 1;
  let y = annee;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}-15`;
}

export function statementToVersement(
  statement: OwnerStatement,
  id: number
): Versement | null {
  if (statement.estRamiaGroup) return null;
  if (statement.loyersEncaisses <= 0 && statement.montantAVerser <= 0) return null;
  return {
    id,
    proprietaireId: statement.proprietaireId,
    proprieteId: statement.proprieteId,
    moisConcerne: statement.mois,
    anneeConcernee: statement.annee,
    loyersEncaisses: statement.loyersEncaisses,
    fraisAgence: statement.fraisAgence,
    tauxApplique: statement.tauxApplique,
    montantTravaux: statement.montantTravaux,
    montantAVerser: statement.montantAVerser,
    datePrevisionnelle: datePrevisionnelleVersement(statement.mois, statement.annee),
    statut: 'A_VERSER',
  };
}

export interface MonthlyDisbursementSummary {
  mois: number;
  annee: number;
  totalLoyersEncaisses: number;
  totalFraisAgence: number;
  totalTravaux: number;
  totalNetAVerser: number;
  nbVersements: number;
}

/**
 * Calcule la synthèse financière mensuelle à partir des données réelles du mois :
 * - Loyers encaissés dans le mois (pour les propriétaires tiers)
 * - Frais d'agence calculés selon le taux de mandat de chaque propriété
 * - Travaux rattachés à ce mois et à cette propriété (déductibles, hors remise en état)
 * - Net à verser = Loyers encaissés − Frais − Travaux
 * Sans travaux : totalTravaux = 0 et net = loyers − frais.
 */
export function computeMonthlyDisbursementSummary(params: {
  mois: number;
  annee: number;
  proprietaires: Proprietaire[];
  proprietes: Propriete[];
  logements: Logement[];
  baux: Bail[];
  echeances: Echeance[];
  travaux: Travaux[];
  mandats: Mandat[];
  dateRef: string;
}): MonthlyDisbursementSummary {
  const {
    mois,
    annee,
    proprietaires,
    proprietes,
    logements,
    baux,
    echeances,
    travaux,
    mandats,
    dateRef,
  } = params;

  let totalLoyersEncaisses = 0;
  let totalFraisAgence = 0;
  let totalTravaux = 0;
  let totalNetAVerser = 0;
  let nbVersements = 0;

  for (const prop of proprietes.filter((p) => !p.archive)) {
    const owner = proprietaires.find((o) => o.id === prop.proprietaireId);
    if (!owner || owner.estRamiaGroup) continue;

    const statement = computeOwnerStatement({
      proprietaire: owner,
      propriete: prop,
      mois,
      annee,
      logements,
      baux,
      echeances,
      travaux,
      mandats,
      dateRef,
    });

    if (statement.loyersEncaisses > 0 || statement.montantAVerser > 0) {
      nbVersements += 1;
    }
    totalLoyersEncaisses += statement.loyersEncaisses;
    totalFraisAgence += statement.fraisAgence;
    totalTravaux += statement.montantTravaux;
    totalNetAVerser += statement.montantAVerser;
  }

  return {
    mois,
    annee,
    totalLoyersEncaisses,
    totalFraisAgence,
    totalTravaux,
    totalNetAVerser,
    nbVersements,
  };
}
