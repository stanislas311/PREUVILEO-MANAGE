import type { AppState } from '@/store/useAppStore';
import type { StatutEcheance } from '@/types';
import { estEnRetard, formatMoisAnnee, joursDeRetard } from '@/utils/dateUtils';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';

export interface StatutEcheanceMetric {
  statut: StatutEcheance;
  name: string;
  value: number;
  montant: number;
  pourcentage: number;
  color: string;
}

export interface SerieMensuellePoint {
  mois: string;
  moisAnnee: string;
  attendu: number;
  encaisse: number;
}

export interface ImpayeTrancheDetail {
  echeanceId: number;
  locataireNom: string;
  logementDesignation: string;
  resteDu: number;
  joursRetard: number;
}

export interface TrancheAnciennete {
  id: '1-7' | '8-30' | '31-60' | 'plus-60';
  name: string;
  montant: number;
  nombreEcheances: number;
  color: string;
  details: ImpayeTrancheDetail[];
}

export interface DashboardMetrics {
  totalProprietaires: number;
  totalProprietes: number;
  totalProprietesTiers: number;
  totalProprietesRamia: number;
  totalLogements: number;
  logementsOccupes: number;
  logementsVacants: number;
  tauxOccupation: number;
  totalLocataires: number;
  bauxActifs: number;
  echeancesEnRetard: number;
  /** Parmi les échéances en retard : statut IMPAYEE (aucun paiement). */
  echeancesEnRetardImpayees: number;
  /** Parmi les échéances en retard : statut PARTIELLE. */
  echeancesEnRetardPartielles: number;
  moisRef: number;
  anneeRef: number;
  totalAttenduMois: number;
  totalEncaisseMois: number;
  totalResteMois: number;
  tauxRecouvrement: number;
  /** Anneau : répartition des échéances du mois courant */
  echeancesParStatut: StatutEcheanceMetric[];
  /** Barres 12 mois : attendu vs encaissé */
  serieMensuelle: SerieMensuellePoint[];
  /** Impayés par ancienneté (4 tranches empilées) */
  impayesParAnciennete: TrancheAnciennete[];
  totalImpayesMontant: number;
  totalImpayesEcheances: number;
}

const MOIS_COURTS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Aoû',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

function parseDateRef(dateRef: string): { mois: number; annee: number } {
  const [y, m] = dateRef.split('-').map(Number);
  return { mois: m, annee: y };
}

/** Indicateurs tableau de bord — uniquement dérivés du store. */
export function computeDashboardMetrics(state: AppState): DashboardMetrics {
  const dateRef = state.config.dateReferenceSimulation;
  const { mois: moisRef, annee: anneeRef } = parseDateRef(dateRef);

  const totalProprietaires = state.proprietaires.filter((p) => !p.archive).length;
  const totalProprietes = state.proprietes.filter((p) => !p.archive).length;
  const totalProprietesTiers = state.proprietes.filter((p) => {
    if (p.archive) return false;
    const owner = state.proprietaires.find((o) => o.id === p.proprietaireId);
    return owner && !owner.estRamiaGroup;
  }).length;
  const totalProprietesRamia = totalProprietes - totalProprietesTiers;

  const totalLogements = state.logements.length;
  const logementsOccupes = state.logements.filter(
    (l) => getStatutLogementDerive(l, state.baux) === 'OCCUPE'
  ).length;
  const logementsVacants = state.logements.filter(
    (l) => getStatutLogementDerive(l, state.baux) === 'VACANT'
  ).length;
  const tauxOccupation =
    totalLogements > 0 ? Math.round((logementsOccupes / totalLogements) * 100) : 0;

  const bauxActifs = state.baux.filter((b) => b.statut === 'ACTIF').length;
  const totalLocataires = state.locataires.length;

  const echeancesEnRetardList = state.echeances.filter(
    (e) => e.statut !== 'SOLDEE' && e.resteDu > 0 && estEnRetard(e, dateRef)
  );

  const echeancesMois = state.echeances.filter(
    (e) => e.mois === moisRef && e.annee === anneeRef
  );
  const totalAttenduMois = echeancesMois.reduce((s, e) => s + e.montant, 0);
  const totalEncaisseMois = echeancesMois.reduce((s, e) => s + e.montantPaye, 0);
  const totalResteMois = echeancesMois.reduce((s, e) => s + e.resteDu, 0);
  const tauxRecouvrement =
    totalAttenduMois > 0
      ? Math.round((totalEncaisseMois / totalAttenduMois) * 100)
      : 0;

  const totalEcheancesMois = echeancesMois.length;
  const buildStatutMetric = (
    statut: StatutEcheance,
    name: string,
    color: string
  ): StatutEcheanceMetric => {
    const subset = echeancesMois.filter((e) => e.statut === statut);
    const value = subset.length;
    const montant = subset.reduce((s, e) => s + e.montant, 0);
    const pourcentage =
      totalEcheancesMois > 0 ? Math.round((value / totalEcheancesMois) * 100) : 0;
    return { statut, name, value, montant, pourcentage, color };
  };

  const echeancesParStatut: StatutEcheanceMetric[] = [
    buildStatutMetric('SOLDEE', 'Soldées', '#10B981'),
    buildStatutMetric('PARTIELLE', 'Partielles', '#F59E0B'),
    buildStatutMetric('IMPAYEE', 'Impayées', '#EF4444'),
    buildStatutMetric('A_ECHOIR', 'À échoir', '#94A3B8'),
  ];

  // 12 mois glissants se terminant au mois de référence
  const serieMensuelle: SerieMensuellePoint[] = [];
  for (let i = 11; i >= 0; i--) {
    let m = moisRef - i;
    let y = anneeRef;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const list = state.echeances.filter((e) => e.mois === m && e.annee === y);
    serieMensuelle.push({
      mois: MOIS_COURTS[m - 1],
      moisAnnee: formatMoisAnnee(m, y),
      attendu: list.reduce((s, e) => s + e.montant, 0),
      encaisse: list.reduce((s, e) => s + e.montantPaye, 0),
    });
  }

  const buckets: Array<{
    id: TrancheAnciennete['id'];
    name: string;
    min: number;
    max: number;
    montant: number;
    nombreEcheances: number;
    color: string;
    details: ImpayeTrancheDetail[];
  }> = [
    { id: '1-7', name: '1 à 7 jours', min: 1, max: 7, montant: 0, nombreEcheances: 0, color: '#FACC15', details: [] },
    { id: '8-30', name: '8 à 30 jours', min: 8, max: 30, montant: 0, nombreEcheances: 0, color: '#FC5A0F', details: [] },
    { id: '31-60', name: '31 à 60 jours', min: 31, max: 60, montant: 0, nombreEcheances: 0, color: '#DC2626', details: [] },
    { id: 'plus-60', name: 'Plus de 60 jours', min: 61, max: Infinity, montant: 0, nombreEcheances: 0, color: '#991B1B', details: [] },
  ];
  for (const e of echeancesEnRetardList) {
    const j = joursDeRetard(e, dateRef);
    const bucket = buckets.find((b) => j >= b.min && j <= b.max);
    if (!bucket) continue;
    bucket.montant += e.resteDu;
    bucket.nombreEcheances += 1;
    const bail = state.baux.find((b) => b.id === e.bailId);
    const locataire = bail ? state.locataires.find((l) => l.id === bail.locataireId) : undefined;
    const logement = bail ? state.logements.find((lg) => lg.id === bail.logementId) : undefined;
    bucket.details.push({
      echeanceId: e.id,
      locataireNom: locataire
        ? `${locataire.prenom || ''} ${locataire.nom}`.trim()
        : 'Locataire inconnu',
      logementDesignation: logement ? logement.designation : `Lot #${e.bailId}`,
      resteDu: e.resteDu,
      joursRetard: j,
    });
  }
  const impayesParAnciennete: TrancheAnciennete[] = buckets.map(
    ({ id, name, montant, nombreEcheances, color, details }) => ({
      id,
      name,
      montant,
      nombreEcheances,
      color,
      details,
    })
  );
  const totalImpayesMontant = echeancesEnRetardList.reduce((s, e) => s + e.resteDu, 0);
  const totalImpayesEcheances = echeancesEnRetardList.length;

  return {
    totalProprietaires,
    totalProprietes,
    totalProprietesTiers,
    totalProprietesRamia,
    totalLogements,
    logementsOccupes,
    logementsVacants,
    tauxOccupation,
    totalLocataires,
    bauxActifs,
    echeancesEnRetard: totalImpayesEcheances,
    echeancesEnRetardImpayees: echeancesEnRetardList.filter((e) => e.statut === 'IMPAYEE').length,
    echeancesEnRetardPartielles: echeancesEnRetardList.filter((e) => e.statut === 'PARTIELLE').length,
    moisRef,
    anneeRef,
    totalAttenduMois,
    totalEncaisseMois,
    totalResteMois,
    tauxRecouvrement,
    echeancesParStatut,
    serieMensuelle,
    impayesParAnciennete,
    totalImpayesMontant,
    totalImpayesEcheances,
  };
}

/** Invariants métier pour tests de cohérence. */
export function assertOccupationCoherence(state: AppState): string[] {
  const errors: string[] = [];
  const bauxActifs = state.baux.filter((b) => b.statut === 'ACTIF');
  const statutsDerives = new Map(
    state.logements.map((logement) => [
      logement.id,
      getStatutLogementDerive(logement, state.baux),
    ])
  );
  const occupied = state.logements.filter(
    (l) => statutsDerives.get(l.id) === 'OCCUPE'
  );
  const vacants = state.logements.filter(
    (l) => statutsDerives.get(l.id) === 'VACANT'
  );
  const enTravaux = state.logements.filter(
    (l) => statutsDerives.get(l.id) === 'EN_TRAVAUX'
  );

  if (occupied.length !== bauxActifs.length) {
    errors.push(
      `Logements OCCUPE (${occupied.length}) ≠ baux ACTIF (${bauxActifs.length})`
    );
  }

  if (occupied.length + vacants.length + enTravaux.length !== state.logements.length) {
    errors.push('Somme OCCUPE+VACANT+EN_TRAVAUX ≠ total logements');
  }

  for (const logement of state.logements) {
    const derive = statutsDerives.get(logement.id);
    if (logement.statut !== derive) {
      errors.push(
        `Logement ${logement.code} : statut ${logement.statut} incohérent avec les baux (${derive})`
      );
    }
  }

  for (const bail of bauxActifs) {
    const log = state.logements.find((l) => l.id === bail.logementId);
    if (!log) {
      errors.push(`Bail #${bail.id} : logement ${bail.logementId} introuvable`);
      continue;
    }
    if (statutsDerives.get(log.id) !== 'OCCUPE') {
      errors.push(`Bail #${bail.id} actif mais logement ${log.code} n'est pas OCCUPE`);
    }
    const loc = state.locataires.find((l) => l.id === bail.locataireId);
    if (!loc) {
      errors.push(`Bail #${bail.id} : locataire ${bail.locataireId} introuvable`);
    }
  }

  for (const log of occupied) {
    const bail = bauxActifs.find((b) => b.logementId === log.id);
    if (!bail) {
      errors.push(`Logement ${log.code} OCCUPE sans bail actif`);
    }
  }

  const props = state.proprietes.filter((p) => !p.archive);
  if (props.length < 13) {
    errors.push(`Attendu ≥ 13 propriétés, trouvé ${props.length}`);
  }
  if (state.logements.length < 13) {
    errors.push(`Attendu ≥ 13 logements, trouvé ${state.logements.length}`);
  }

  return errors;
}
