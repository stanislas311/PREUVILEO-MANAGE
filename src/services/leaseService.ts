import type {
  AffectationPaiement,
  AvanceLoyer,
  Bail,
  Caution,
  Echeance,
  FraisEntree,
  JournalOperation,
  Locataire,
  Logement,
  Paiement,
  Propriete,
  Quittance,
} from '@/types';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { numberToFrenchWords } from '@/utils/numberToWords';
import {
  createQuittanceNumberCounter,
  formatNumeroQuittance,
} from '@/services/quittanceNumberService';
import { affecterPaiementFIFO } from '@/utils/financialCalculations';

export interface LeaseCreatePayload {
  bail: Omit<Bail, 'id' | 'statut' | 'dateCreation'>;
  modeVersementEntree: 'COMBINE' | 'SEPARE';
  motifsQuittancesEntree?: {
    combinee?: string;
    caution?: string;
    avance?: string;
  };
  fraisEntreeSplit: {
    nombreParties: 2 | 3;
    partDemarcheur: number;
    partProprietaire: number;
    partEntreprise?: number;
  };
}

export interface LeaseActivationInput {
  bail: Omit<Bail, 'id' | 'statut' | 'dateCreation'>;
  modeVersementEntree?: 'COMBINE' | 'SEPARE';
  motifsQuittancesEntree?: LeaseCreatePayload['motifsQuittancesEntree'];
  /** Durée en mois si pas de dateSortie (défaut 12). */
  dureeMoisDefaut?: number;
  utilisateurId: number;
  prochainNumeroQuittance: number;
  /** Prochains ids (évite collisions Date.now en tests). */
  nextBailId?: number;
  nextEcheanceId?: number;
  nextPaiementId?: number;
  nextQuittanceId?: number;
  nextCautionId?: number;
  nextAffectationId?: number;
  nextAvanceId?: number;
  nextFraisId?: number;
  nextJournalId?: number;
  logements: Logement[];
  proprietes: Propriete[];
  locataires: Locataire[];
  /** Répartition frais d'entrée (Lot 3 / US-036). */
  fraisEntreeSplit?: {
    nombreParties: 2 | 3;
    partDemarcheur: number;
    partProprietaire: number;
    partEntreprise?: number;
  };
}

export interface LeaseActivationResult {
  bail: Bail;
  echeances: Echeance[];
  caution: Caution;
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  fraisEntree?: FraisEntree;
  prochainNumeroQuittance: number;
  journal: JournalOperation[];
}

function parseYmd(s: string): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}

function addMonths(y: number, m: number, delta: number): { y: number; m: number } {
  let mm = m + delta;
  let yy = y;
  while (mm > 12) {
    mm -= 12;
    yy += 1;
  }
  while (mm < 1) {
    mm += 12;
    yy -= 1;
  }
  return { y: yy, m: mm };
}

function monthsBetweenInclusive(
  startY: number,
  startM: number,
  endY: number,
  endM: number
): { y: number; m: number }[] {
  const out: { y: number; m: number }[] = [];
  let y = startY;
  let m = startM;
  while (y < endY || (y === endY && m <= endM)) {
    out.push({ y, m });
    const n = addMonths(y, m, 1);
    y = n.y;
    m = n.m;
    if (out.length > 120) break; // garde-fou 10 ans
  }
  return out;
}

/**
 * Génère les échéances mensuelles (échéance le 10) pour la durée du bail.
 * Si dateSortie absente : dureeMoisDefaut mois à partir du mois d'entrée.
 */
export function generateEcheancesForBail(
  bailId: number,
  loyer: number,
  dateEntree: string,
  dateSortie: string | undefined,
  startId: number,
  dureeMoisDefaut = 12
): Echeance[] {
  const start = parseYmd(dateEntree);
  let endY: number;
  let endM: number;
  if (dateSortie) {
    const end = parseYmd(dateSortie);
    endY = end.y;
    endM = end.m;
  } else {
    const end = addMonths(start.y, start.m, dureeMoisDefaut - 1);
    endY = end.y;
    endM = end.m;
  }

  const months = monthsBetweenInclusive(start.y, start.m, endY, endM);
  let id = startId;
  return months.map(({ y, m }) => {
    const dateLimite = `${y}-${String(m).padStart(2, '0')}-10`;
    const isFutureOrCurrent = dateLimite >= dateEntree.slice(0, 7) + '-01';
    void isFutureOrCurrent;
    return {
      id: id++,
      bailId,
      mois: m,
      annee: y,
      montant: loyer,
      dateLimite,
      montantPaye: 0,
      resteDu: loyer,
      statut: 'A_ECHOIR' as const,
    };
  });
}

/**
 * Assure qu'une échéance existe pour chaque bail actif au mois donné
 * (changement / ouverture de mois).
 */
export function ensureEcheancesForMonth(
  baux: Bail[],
  echeances: Echeance[],
  mois: number,
  annee: number,
  nextIdStart: number
): { echeances: Echeance[]; added: number; nextId: number } {
  let nextId = nextIdStart;
  const list = [...echeances];
  let added = 0;

  for (const bail of baux.filter((b) => b.statut === 'ACTIF')) {
    const entree = parseYmd(bail.dateEntree);
    if (annee < entree.y || (annee === entree.y && mois < entree.m)) continue;
    if (bail.dateSortie) {
      const sortie = parseYmd(bail.dateSortie);
      if (annee > sortie.y || (annee === sortie.y && mois > sortie.m)) continue;
    }
    const exists = list.some(
      (e) => e.bailId === bail.id && e.mois === mois && e.annee === annee
    );
    if (exists) continue;
    list.push({
      id: nextId++,
      bailId: bail.id,
      mois,
      annee,
      montant: bail.loyerConvenu,
      dateLimite: `${annee}-${String(mois).padStart(2, '0')}-10`,
      montantPaye: 0,
      resteDu: bail.loyerConvenu,
      statut: 'A_ECHOIR',
    });
    added += 1;
  }

  return { echeances: list, added, nextId };
}

/**
 * Activation complète d'un bail : échéances, caution, avance (couverture FIFO
 * des N premières échéances), quittances numérotées, frais d'entrée.
 */
export function activateLease(input: LeaseActivationInput): LeaseActivationResult {
  const bailId = input.nextBailId ?? Date.now();
  const bail: Bail = {
    ...input.bail,
    id: bailId,
    statut: 'ACTIF',
    dateCreation: new Date().toISOString().slice(0, 10),
  };

  const logement = input.logements.find((l) => l.id === bail.logementId);
  const propriete = logement
    ? input.proprietes.find((p) => p.id === logement.proprieteId)
    : undefined;
  if (!logement || !propriete) {
    throw new Error('Logement ou propriété introuvable pour le bail.');
  }

  let nextEch = input.nextEcheanceId ?? 1;
  let nextPay = input.nextPaiementId ?? 1;
  let nextQuit = input.nextQuittanceId ?? 1;
  let nextAff = input.nextAffectationId ?? 1;
  let nextAv = input.nextAvanceId ?? 1;
  let nextCaut = input.nextCautionId ?? 1;
  let nextFrais = input.nextFraisId ?? 1;
  let nextJ = input.nextJournalId ?? Date.now();

  const echeances = generateEcheancesForBail(
    bailId,
    bail.loyerConvenu,
    bail.dateEntree,
    bail.dateSortie,
    nextEch,
    input.dureeMoisDefaut ?? 12
  );
  nextEch += echeances.length;

  const counter = createQuittanceNumberCounter(input.prochainNumeroQuittance);
  const paiements: Paiement[] = [];
  const quittances: Quittance[] = [];
  const affectations: AffectationPaiement[] = [];
  const avances: AvanceLoyer[] = [];
  const journal: JournalOperation[] = [];

  const emitQuittance = (
    paiement: Paiement,
    montant: number,
    periode: string,
    soldeRestantDu: number,
    details: { motif?: string; avance?: number; reste?: number } = {}
  ) => {
    const numero = counter.consume();
    const q: Quittance = {
      id: nextQuit++,
      numero,
      paiementId: paiement.id,
      dateEmission: bail.dateEntree,
      locataireId: bail.locataireId,
      logementId: bail.logementId,
      proprietaireId: propriete.proprietaireId,
      periodeCouverte: periode,
      montant,
      montantEnLettres: numberToFrenchWords(montant),
      motif: details.motif ?? periode,
      avance: details.avance,
      reste: details.reste,
      modePaiement: paiement.mode,
      soldeRestantDu,
      annulee: false,
      estDuplicata: false,
    };
    quittances.push(q);
    return q;
  };

  // --- Caution ---
  const caution: Caution = {
    id: nextCaut++,
    bailId,
    montantVerse: bail.montantCaution,
    dateVersement: bail.dateEntree,
    statut: 'ACTIVE',
  };

  const versementCombine =
    input.modeVersementEntree !== 'SEPARE' &&
    bail.montantCaution > 0 &&
    bail.montantAvance > 0;
  const paiementCombine: Paiement | undefined = versementCombine
    ? {
        id: nextPay++,
        bailId,
        locataireId: bail.locataireId,
        montant: bail.montantCaution + bail.montantAvance,
        datePaiement: bail.dateEntree,
        mode: 'ESPECES',
        annule: false,
        utilisateurSaisieId: input.utilisateurId,
        dateSaisie: new Date().toISOString(),
      }
    : undefined;
  if (paiementCombine) paiements.push(paiementCombine);

  if (bail.montantCaution > 0) {
    if (!versementCombine) {
      const payCaution: Paiement = {
        id: nextPay++,
        bailId,
        locataireId: bail.locataireId,
        montant: bail.montantCaution,
        datePaiement: bail.dateEntree,
        mode: 'ESPECES',
        annule: false,
        utilisateurSaisieId: input.utilisateurId,
        dateSaisie: new Date().toISOString(),
      };
      paiements.push(payCaution);
      emitQuittance(
        payCaution,
        bail.montantCaution,
        `Caution (${bail.moisCaution} mois)`,
        0,
        { motif: input.motifsQuittancesEntree?.caution }
      );
    }
  }

  // --- Avance : couvre les N premières échéances ---
  if (bail.montantAvance > 0 && echeances.length > 0) {
    const payAvance: Paiement = paiementCombine ?? {
      id: nextPay++,
      bailId,
      locataireId: bail.locataireId,
      montant: bail.montantAvance,
      datePaiement: bail.dateEntree,
      mode: 'ESPECES',
      annule: false,
      utilisateurSaisieId: input.utilisateurId,
      dateSaisie: new Date().toISOString(),
    };
    if (!paiementCombine) paiements.push(payAvance);

    const fifo = affecterPaiementFIFO(echeances, bail.montantAvance);
    const byId = new Map(fifo.echeancesMisesAJour.map((e) => [e.id, e]));
    for (let i = 0; i < echeances.length; i++) {
      const u = byId.get(echeances[i].id);
      if (u) echeances[i] = u;
    }

    for (const apres of fifo.echeancesMisesAJour) {
      const avant = { montantPaye: 0 };
      const delta = apres.montantPaye - avant.montantPaye;
      if (delta <= 0) continue;
      affectations.push({
        id: nextAff++,
        paiementId: payAvance.id,
        echeanceId: apres.id,
        montant: delta,
      });
    }

    if (fifo.surplusAvance > 0) {
      avances.push({
        id: nextAv++,
        bailId,
        locataireId: bail.locataireId,
        paiementId: payAvance.id,
        montant: fifo.surplusAvance,
        date: bail.dateEntree,
      });
    }

    const covered = affectations
      .filter((a) => a.paiementId === payAvance.id)
      .map((a) => echeances.find((e) => e.id === a.echeanceId)!)
      .filter(Boolean)
      .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite));
    let periode = 'Avance sur loyer';
    if (covered.length === 1) {
      periode = `Avance · ${formatMoisAnnee(covered[0].mois, covered[0].annee)}`;
    } else if (covered.length > 1) {
      periode = `Avance · ${formatMoisAnnee(covered[0].mois, covered[0].annee)} – ${formatMoisAnnee(covered[covered.length - 1].mois, covered[covered.length - 1].annee)}`;
    }

    if (versementCombine && paiementCombine) {
      const dateEntree = parseYmd(bail.dateEntree);
      const moisAvance = Array.from({ length: bail.moisAvance }, (_, index) => {
        const month = addMonths(dateEntree.y, dateEntree.m, index);
        return formatMoisAnnee(month.m, month.y).toLocaleLowerCase('fr-FR');
      });
      const periodeCombinee =
        `Avance ${bail.moisAvance} mois + Caution ${bail.moisCaution} mois` +
        (moisAvance.length ? ` : ${moisAvance.join(' / ')}` : '');
      const motifCombine =
        input.motifsQuittancesEntree?.combinee?.trim() ||
        `${periodeCombinee} · ${propriete.nom}, ${logement.designation}`;
      emitQuittance(
        paiementCombine,
        paiementCombine.montant,
        periodeCombinee,
        fifo.soldeRestantDuTotal,
        { motif: motifCombine, avance: bail.montantAvance }
      );
    } else {
      const moisCouverts = covered.map((e) =>
        formatMoisAnnee(e.mois, e.annee).toLocaleLowerCase('fr-FR')
      );
      emitQuittance(payAvance, bail.montantAvance, periode, fifo.soldeRestantDuTotal, {
        motif:
          input.motifsQuittancesEntree?.avance?.trim() ||
          (moisCouverts.length
            ? `Avance ${moisCouverts.length} mois : ${moisCouverts.join(' / ')} · ${propriete.nom}, ${logement.designation}`
            : `Avance · ${propriete.nom}, ${logement.designation}`),
        avance: bail.montantAvance,
        reste: fifo.soldeRestantDuTotal > 0 ? fifo.soldeRestantDuTotal : undefined,
      });
    }
  }

  let fraisEntree: FraisEntree | undefined;
  if (input.fraisEntreeSplit && bail.fraisEntree > 0) {
    fraisEntree = {
      id: nextFrais++,
      bailId,
      montantTotal: bail.fraisEntree,
      nombreParties: input.fraisEntreeSplit.nombreParties,
      partDemarcheur: input.fraisEntreeSplit.partDemarcheur,
      partProprietaire: input.fraisEntreeSplit.partProprietaire,
      partEntreprise: input.fraisEntreeSplit.partEntreprise,
      dateReglement: bail.dateEntree,
    };
  }

  journal.push({
    id: nextJ++,
    utilisateurId: input.utilisateurId,
    utilisateurNom: 'Système',
    dateHeure: new Date().toISOString(),
    action: 'Création bail',
    entite: 'Bail',
    entiteId: bailId,
    details: `Caution ${bail.montantCaution} · Avance ${bail.montantAvance} · Quittances ${quittances.map((q) => formatNumeroQuittance(q.numero)).join(', ')}`,
  });

  return {
    bail,
    echeances,
    caution,
    paiements,
    quittances,
    affectations,
    avances,
    fraisEntree,
    prochainNumeroQuittance: counter.current(),
    journal,
  };
}
