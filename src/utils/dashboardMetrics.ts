import type { AppState } from '@/store/useAppStore';
import { estEnRetard, joursDeRetard } from '@/utils/dateUtils';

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
  moisRef: number;
  anneeRef: number;
  totalAttenduMois: number;
  totalEncaisseMois: number;
  totalResteMois: number;
  tauxRecouvrement: number;
  /** Anneau : répartition des échéances du mois courant */
  echeancesParStatut: { name: string; value: number; color: string }[];
  /** Barres 12 mois : attendu vs encaissé */
  serieMensuelle: { mois: string; attendu: number; encaisse: number }[];
  /** Impayés par ancienneté (montants reste dû) */
  impayesParAnciennete: {
    name: string;
    montant: number;
    color: string;
  }[];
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
  const logementsOccupes = state.logements.filter((l) => l.statut === 'OCCUPE').length;
  const logementsVacants = state.logements.filter((l) => l.statut === 'VACANT').length;
  const tauxOccupation =
    totalLogements > 0 ? Math.round((logementsOccupes / totalLogements) * 100) : 0;

  const bauxActifs = state.baux.filter((b) => b.statut === 'ACTIF').length;
  const totalLocataires = state.locataires.length;

  const echeancesEnRetardList = state.echeances.filter(
    (e) => e.statut !== 'SOLDEE' && estEnRetard(e, dateRef)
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

  const countStatut = (statut: string) =>
    echeancesMois.filter((e) => e.statut === statut).length;

  const echeancesParStatut = [
    { name: 'Soldées', value: countStatut('SOLDEE'), color: '#16A34A' },
    { name: 'Partielles', value: countStatut('PARTIELLE'), color: '#F59E0B' },
    { name: 'Impayées', value: countStatut('IMPAYEE'), color: '#DC2626' },
    { name: 'À échoir', value: countStatut('A_ECHOIR'), color: '#94A3B8' },
  ].filter((d) => d.value > 0);

  // 12 mois glissants se terminant au mois de référence
  const serieMensuelle: DashboardMetrics['serieMensuelle'] = [];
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
      attendu: list.reduce((s, e) => s + e.montant, 0),
      encaisse: list.reduce((s, e) => s + e.montantPaye, 0),
    });
  }

  const buckets = [
    { name: '1–7 j', min: 1, max: 7, montant: 0, color: '#FBBF24' },
    { name: '8–30 j', min: 8, max: 30, montant: 0, color: '#FC5A0F' },
    { name: '31–60 j', min: 31, max: 60, montant: 0, color: '#DC2626' },
    { name: '> 60 j', min: 61, max: 99999, montant: 0, color: '#7F1D1D' },
  ];
  for (const e of echeancesEnRetardList) {
    const j = joursDeRetard(e, dateRef);
    const bucket = buckets.find((b) => j >= b.min && j <= b.max);
    if (bucket) bucket.montant += e.resteDu;
  }
  const impayesParAnciennete = buckets.map(({ name, montant, color }) => ({
    name,
    montant,
    color,
  }));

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
    echeancesEnRetard: echeancesEnRetardList.length,
    moisRef,
    anneeRef,
    totalAttenduMois,
    totalEncaisseMois,
    totalResteMois,
    tauxRecouvrement,
    echeancesParStatut,
    serieMensuelle,
    impayesParAnciennete,
  };
}

/** Invariants métier pour tests de cohérence. */
export function assertOccupationCoherence(state: AppState): string[] {
  const errors: string[] = [];
  const occupied = state.logements.filter((l) => l.statut === 'OCCUPE');
  const vacants = state.logements.filter((l) => l.statut === 'VACANT');
  const bauxActifs = state.baux.filter((b) => b.statut === 'ACTIF');

  if (occupied.length !== bauxActifs.length) {
    errors.push(
      `Logements OCCUPE (${occupied.length}) ≠ baux ACTIF (${bauxActifs.length})`
    );
  }

  if (occupied.length + vacants.length !== state.logements.length) {
    errors.push('Somme OCCUPE+VACANT ≠ total logements');
  }

  for (const bail of bauxActifs) {
    const log = state.logements.find((l) => l.id === bail.logementId);
    if (!log) {
      errors.push(`Bail #${bail.id} : logement ${bail.logementId} introuvable`);
      continue;
    }
    if (log.statut !== 'OCCUPE') {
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
