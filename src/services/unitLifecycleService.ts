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
import { activateLease, type LeaseCreatePayload } from '@/services/leaseService';
import { creerLocataireDepuisCandidat } from '@/services/vacancyService';
import { isMonthClosed, travauxImputesSurCaution } from '@/services/lot3AccountingService';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import {
  calculerRestitutionCaution,
  validerRepartitionFraisEntree,
} from '@/utils/financialCalculations';
import { formatFCFA } from '@/utils/currency';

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

function maxId(items: ReadonlyArray<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0);
}

function isValidIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function nextLocataireCode(locataires: Locataire[]): string {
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

/**
 * Attribution atomique (tout ou rien) d'un logement vacant :
 * crée ou réutilise le locataire, convertit le candidat éventuel,
 * crée le bail, les échéances, la caution, l'avance, les quittances et écrit au journal.
 */
export function attribuerLogementAtomic(
  snapshot: UnitLifecycleSnapshot,
  input: AttribuerLogementInput
): AttribuerLogementResult {
  const logement = snapshot.logements.find((l) => l.id === input.logementId);
  if (!logement) {
    return { ok: false, error: 'Logement introuvable.' };
  }

  const propriete = snapshot.proprietes.find((p) => p.id === logement.proprieteId);
  if (!propriete) {
    return { ok: false, error: 'Propriété du logement introuvable.' };
  }

  if (estLogementOccupe(logement.id, snapshot.baux)) {
    return { ok: false, error: 'Ce logement est déjà occupé par un bail actif.' };
  }

  if (logement.statut === 'EN_TRAVAUX') {
    return {
      ok: false,
      error: 'Ce logement est en travaux et ne peut pas être attribué.',
    };
  }

  const { bail: bailInput } = input;
  if (!isValidIsoDate(bailInput.dateEntree)) {
    return { ok: false, error: 'La date d’entrée du bail est invalide.' };
  }
  if (bailInput.dateSortie !== undefined && bailInput.dateSortie !== '') {
    if (!isValidIsoDate(bailInput.dateSortie)) {
      return { ok: false, error: 'La date de sortie du bail est invalide.' };
    }
    if (bailInput.dateSortie < bailInput.dateEntree) {
      return {
        ok: false,
        error: 'La date de sortie ne peut pas être antérieure à la date d’entrée.',
      };
    }
  }

  if (isMonthClosed(snapshot.moisClotures, bailInput.dateEntree)) {
    return { ok: false, error: 'La date d’entrée appartient à un mois clôturé.' };
  }

  const loyerConvenu = bailInput.loyerConvenu;
  const moisCaution = bailInput.moisCaution;
  const moisAvance = bailInput.moisAvance;
  const montantCaution = bailInput.montantCaution ?? loyerConvenu * moisCaution;
  const montantAvance = bailInput.montantAvance ?? loyerConvenu * moisAvance;
  const fraisEntree = bailInput.fraisEntree ?? loyerConvenu;

  if (!Number.isSafeInteger(loyerConvenu) || loyerConvenu <= 0) {
    return {
      ok: false,
      error: 'Le loyer convenu doit être un entier positif en FCFA.',
    };
  }
  if (!Number.isSafeInteger(moisCaution) || moisCaution < 0) {
    return { ok: false, error: 'Le nombre de mois de caution est invalide.' };
  }
  if (!Number.isSafeInteger(moisAvance) || moisAvance < 0) {
    return { ok: false, error: 'Le nombre de mois d’avance est invalide.' };
  }
  if (!Number.isSafeInteger(montantCaution) || montantCaution < 0) {
    return { ok: false, error: 'Le montant de la caution est invalide.' };
  }
  if (!Number.isSafeInteger(montantAvance) || montantAvance < 0) {
    return { ok: false, error: 'Le montant de l’avance est invalide.' };
  }
  if (!Number.isSafeInteger(fraisEntree) || fraisEntree < 0) {
    return { ok: false, error: 'Le montant des frais d’entrée est invalide.' };
  }

  if (input.fraisEntreeSplit && fraisEntree > 0) {
    const splitCheck = validerRepartitionFraisEntree(
      fraisEntree,
      input.fraisEntreeSplit.partDemarcheur,
      input.fraisEntreeSplit.partProprietaire,
      input.fraisEntreeSplit.partEntreprise
    );
    if (!splitCheck.valide) {
      return {
        ok: false,
        error: splitCheck.message ?? 'Répartition des frais d’entrée invalide.',
      };
    }
  }

  const hasCandidat = input.candidatId != null;
  const hasLocataireId = input.locataireId != null;
  const hasNouveauLocataire = input.nouveauLocataire != null;

  if (!hasCandidat && !hasLocataireId && !hasNouveauLocataire) {
    return {
      ok: false,
      error: 'Un candidat, un locataire existant ou un nouveau locataire est requis.',
    };
  }
  if (hasNouveauLocataire && (hasCandidat || hasLocataireId)) {
    return {
      ok: false,
      error: 'Indiquez soit un candidat/locataire existant, soit un nouveau locataire.',
    };
  }

  let locataire: Locataire | undefined;
  let locataireCree = false;
  let candidatMisAJour: Candidat | undefined;
  let candidatConvertiMaintenant = false;
  let updatedLocataires = snapshot.locataires;
  let updatedCandidats = snapshot.candidats;

  if (hasCandidat) {
    const candidat = snapshot.candidats.find((c) => c.id === input.candidatId);
    if (!candidat) {
      return { ok: false, error: 'Candidat introuvable.' };
    }

    if (candidat.transformeEnLocataire && candidat.locataireId) {
      if (hasLocataireId && input.locataireId !== candidat.locataireId) {
        return {
          ok: false,
          error: 'Le locataire sélectionné ne correspond pas au candidat.',
        };
      }
      locataire = snapshot.locataires.find((l) => l.id === candidat.locataireId);
      if (!locataire) {
        return { ok: false, error: 'Le locataire lié à ce candidat est introuvable.' };
      }
      candidatMisAJour = candidat;
    } else {
      if (hasLocataireId) {
        return {
          ok: false,
          error: 'Impossible de combiner un candidat non converti et un autre locataire.',
        };
      }
      const nextLocId = maxId(snapshot.locataires) + 1;
      const code = nextLocataireCode(snapshot.locataires);
      const conversion = creerLocataireDepuisCandidat(
        candidat,
        nextLocId,
        code,
        snapshot.dateReference
      );
      if (!conversion.ok) {
        return { ok: false, error: conversion.error };
      }
      locataire = conversion.locataire;
      locataireCree = true;
      candidatMisAJour = conversion.candidat;
      candidatConvertiMaintenant = true;
      updatedLocataires = [...snapshot.locataires, locataire];
      updatedCandidats = snapshot.candidats.map((c) =>
        c.id === candidat.id ? conversion.candidat : c
      );
    }
  } else if (hasLocataireId) {
    locataire = snapshot.locataires.find((l) => l.id === input.locataireId);
    if (!locataire) {
      return { ok: false, error: 'Locataire introuvable.' };
    }
  } else if (input.nouveauLocataire) {
    const { nom, prenom, telephone } = input.nouveauLocataire;
    if (!nom?.trim() || !prenom?.trim() || !telephone?.trim()) {
      return {
        ok: false,
        error: 'Nom, prénom et téléphone du nouveau locataire sont obligatoires.',
      };
    }
    const nextLocId = maxId(snapshot.locataires) + 1;
    locataire = {
      id: nextLocId,
      code: nextLocataireCode(snapshot.locataires),
      nom: nom.trim(),
      prenom: prenom.trim(),
      telephone: telephone.trim(),
      telephoneSecondaire: input.nouveauLocataire.telephoneSecondaire?.trim() || undefined,
      typeIdentite: input.nouveauLocataire.typeIdentite?.trim() || 'CNI',
      numeroIdentite: input.nouveauLocataire.numeroIdentite?.trim() || '',
      dateExpirationPiece:
        input.nouveauLocataire.typeIdentite === 'Passeport'
          ? input.nouveauLocataire.dateExpirationPiece?.trim() || undefined
          : undefined,
      dateDelivrancePiece:
        input.nouveauLocataire.typeIdentite === 'Attestation'
          ? input.nouveauLocataire.dateDelivrancePiece?.trim() || undefined
          : undefined,
      profession: input.nouveauLocataire.profession?.trim() || undefined,
      dateCreation: snapshot.dateReference,
    };
    locataireCree = true;
    updatedLocataires = [...snapshot.locataires, locataire];
  }

  if (!locataire) {
    return { ok: false, error: 'Locataire introuvable.' };
  }

  const nextJStart = maxId(snapshot.journal) + 1;

  let leaseResult;
  try {
    leaseResult = activateLease({
      bail: {
        locataireId: locataire.id,
        logementId: logement.id,
        dateEntree: bailInput.dateEntree,
        dateSortie: bailInput.dateSortie || undefined,
        loyerConvenu,
        moisCaution,
        montantCaution,
        moisAvance,
        montantAvance,
        fraisEntree,
      },
      modeVersementEntree: input.modeVersementEntree,
      motifsQuittancesEntree: input.motifsQuittancesEntree,
      dureeMoisDefaut: input.dureeMoisDefaut,
      utilisateurId: input.utilisateurId,
      prochainNumeroQuittance: snapshot.prochainNumeroQuittance,
      nextBailId: maxId(snapshot.baux) + 1,
      nextEcheanceId: maxId(snapshot.echeances) + 1,
      nextPaiementId: maxId(snapshot.paiements) + 1,
      nextQuittanceId: maxId(snapshot.quittances) + 1,
      nextCautionId: maxId(snapshot.cautions) + 1,
      nextAffectationId: maxId(snapshot.affectations) + 1,
      nextAvanceId: maxId(snapshot.avances) + 1,
      nextFraisId: maxId(snapshot.fraisEntrees) + 1,
      nextJournalId: nextJStart,
      logements: snapshot.logements,
      proprietes: snapshot.proprietes,
      locataires: updatedLocataires,
      fraisEntreeSplit: input.fraisEntreeSplit,
    });
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Impossible d’activer le bail pour ce logement.',
    };
  }

  const updatedBaux = [...snapshot.baux, leaseResult.bail];
  const updatedLogements = synchroniserStatutLogements(snapshot.logements, updatedBaux);
  const updatedLogement = updatedLogements.find((l) => l.id === logement.id)!;

  const userName = input.utilisateurNom?.trim() || 'Système';
  const dateHeure = input.dateHeure ?? new Date().toISOString();
  const quittancesStr =
    leaseResult.quittances.length > 0
      ? leaseResult.quittances.map((q) => formatNumeroQuittance(q.numero)).join(', ')
      : 'aucune';

  let jId = nextJStart;
  const journalEntries: JournalOperation[] = [];

  if (locataireCree) {
    journalEntries.push({
      id: jId++,
      utilisateurId: input.utilisateurId,
      utilisateurNom: userName,
      dateHeure,
      action: 'Création locataire',
      entite: 'Locataire',
      entiteId: locataire.id,
      details: `${locataire.prenom} ${locataire.nom} (${locataire.code}) · tél. ${locataire.telephone}`,
    });
  }

  if (candidatConvertiMaintenant && candidatMisAJour) {
    journalEntries.push({
      id: jId++,
      utilisateurId: input.utilisateurId,
      utilisateurNom: userName,
      dateHeure,
      action: 'Candidat converti en locataire',
      entite: 'Candidat',
      entiteId: candidatMisAJour.id,
      details: `${candidatMisAJour.prenom} ${candidatMisAJour.nom} → ${locataire.code} · ${logement.designation}`,
    });
  }

  journalEntries.push({
    id: jId++,
    utilisateurId: input.utilisateurId,
    utilisateurNom: userName,
    dateHeure,
    action: 'Attribution logement',
    entite: 'Bail',
    entiteId: leaseResult.bail.id,
    details: `Logement ${logement.designation} (${propriete.nom}) · Locataire ${locataire.prenom} ${locataire.nom} (${locataire.code}) · Entrée ${leaseResult.bail.dateEntree} · Loyer ${formatFCFA(loyerConvenu)} · Caution ${formatFCFA(montantCaution)} · Avance ${formatFCFA(montantAvance)} · ${leaseResult.echeances.length} échéance(s) · Quittances ${quittancesStr}`,
  });

  // Plus récent en tête, cohérent avec logAction
  const orderedJournalEntries = [...journalEntries].reverse();

  const nextSnapshot: UnitLifecycleSnapshot = {
    ...snapshot,
    logements: updatedLogements,
    locataires: updatedLocataires,
    candidats: updatedCandidats,
    baux: updatedBaux,
    echeances: [...snapshot.echeances, ...leaseResult.echeances],
    cautions: [...snapshot.cautions, leaseResult.caution],
    paiements: [...snapshot.paiements, ...leaseResult.paiements],
    quittances: [...snapshot.quittances, ...leaseResult.quittances],
    affectations: [...snapshot.affectations, ...leaseResult.affectations],
    avances: [...snapshot.avances, ...leaseResult.avances],
    fraisEntrees: leaseResult.fraisEntree
      ? [...snapshot.fraisEntrees, leaseResult.fraisEntree]
      : snapshot.fraisEntrees,
    prochainNumeroQuittance: leaseResult.prochainNumeroQuittance,
    journal: [...orderedJournalEntries, ...snapshot.journal],
  };

  return {
    ok: true,
    snapshot: nextSnapshot,
    bail: leaseResult.bail,
    logement: updatedLogement,
    locataire,
    candidat: candidatMisAJour,
    echeances: leaseResult.echeances,
    caution: leaseResult.caution,
    paiements: leaseResult.paiements,
    quittances: leaseResult.quittances,
    affectations: leaseResult.affectations,
    avances: leaseResult.avances,
    fraisEntree: leaseResult.fraisEntree,
    journal: orderedJournalEntries,
  };
}

/**
 * Libération atomique d'un logement :
 * clôture le bail actif (dateSortie), arrête les échéances futures non payées,
 * calcule la restitution de caution (caution - travaux de remise en état),
 * signale les impayés éventuels sans bloquer, rend le logement vacant et écrit au journal.
 */
export function libererLogementAtomic(
  snapshot: UnitLifecycleSnapshot,
  input: LibererLogementInput
): LibererLogementResult {
  const logement = snapshot.logements.find((l) => l.id === input.logementId);
  if (!logement) {
    return { ok: false, error: 'Logement introuvable.' };
  }

  const bailActif = snapshot.baux.find(
    (b) => b.logementId === input.logementId && b.statut === 'ACTIF'
  );
  if (!bailActif) {
    return { ok: false, error: 'Aucun bail actif à clôturer pour ce logement.' };
  }

  const dateSortie = input.dateSortie ?? snapshot.dateReference;
  if (!isValidIsoDate(dateSortie)) {
    return { ok: false, error: 'La date de sortie est invalide.' };
  }
  if (dateSortie < bailActif.dateEntree) {
    return {
      ok: false,
      error: 'La date de sortie ne peut pas être antérieure à la date d’entrée du bail.',
    };
  }

  const loyerDemande = input.loyerDemande ?? logement.loyerMensuel;
  if (!Number.isSafeInteger(loyerDemande) || loyerDemande < 0) {
    return {
      ok: false,
      error: 'Le loyer demandǸ doit Ǧtre un entier positif ou nul en FCFA.',
    };
  }

  let updatedTravaux = snapshot.travaux;
  let travauxRemiseEnEtat: Travaux | undefined;
  if (input.travauxRemiseEnEtat && input.travauxRemiseEnEtat.montant > 0) {
    const montantTravaux = input.travauxRemiseEnEtat.montant;
    if (!Number.isSafeInteger(montantTravaux) || montantTravaux < 0) {
      return { ok: false, error: 'Le montant des travaux de remise en état est invalide.' };
    }
    const dateTravaux = input.travauxRemiseEnEtat.date ?? dateSortie;
    if (!isValidIsoDate(dateTravaux)) {
      return { ok: false, error: 'La date des travaux de remise en état est invalide.' };
    }
    travauxRemiseEnEtat = {
      id: maxId(snapshot.travaux) + 1,
      logementId: logement.id,
      proprieteId: logement.proprieteId,
      description:
        input.travauxRemiseEnEtat.description?.trim() ||
        `Travaux de remise en état - ${logement.designation}`,
      montant: montantTravaux,
      date: dateTravaux,
      statut: 'TERMINE',
      estRemiseEnEtat: true,
      bailId: bailActif.id,
      accordProprietaire: input.travauxRemiseEnEtat.accordProprietaire ?? true,
      justificatifs:
        input.travauxRemiseEnEtat.justificatifs?.filter((item) => item.trim()).length
          ? input.travauxRemiseEnEtat.justificatifs
          : ['État des lieux de sortie'],
    };
    updatedTravaux = [...snapshot.travaux, travauxRemiseEnEtat];
  }

  const [sortieAnnee, sortieMois] = dateSortie.split('-').map(Number);

  const bailClos: Bail = {
    ...bailActif,
    statut: 'TERMINE',
    dateSortie,
  };

  const updatedBaux = snapshot.baux.map((b) =>
    b.id === bailActif.id ? bailClos : b
  );

  // Supprimer les échéances futures non payées strictement postérieures au mois de sortie
  const updatedEcheances = snapshot.echeances.filter((e) => {
    if (e.bailId !== bailActif.id) return true;
    const isAfterExitMonth =
      e.annee > sortieAnnee || (e.annee === sortieAnnee && e.mois > sortieMois);
    if (isAfterExitMonth && e.montantPaye === 0) {
      return false;
    }
    return true;
  });

  // Impayés subsistants à la sortie (signalés sans bloquer la libération)
  const impayesEcheances = updatedEcheances.filter(
    (e) => e.bailId === bailActif.id && e.statut !== 'SOLDEE' && e.resteDu > 0
  );
  const montantImpayes = impayesEcheances.reduce((sum, e) => sum + e.resteDu, 0);
  const impayesSortie: ImpayesSortieSummary = {
    existe: impayesEcheances.length > 0,
    nombreEcheances: impayesEcheances.length,
    montantTotal: montantImpayes,
    echeanceIds: impayesEcheances.map((e) => e.id),
  };
  const alerteImpayes = impayesSortie.existe
    ? `${impayesSortie.nombreEcheances} échéance(s) impayée(s) pour un total de ${formatFCFA(impayesSortie.montantTotal)} subsiste(nt) à la sortie.`
    : undefined;

  // Calcul restitution de caution selon la logique existante
  const travauxDeduits = travauxImputesSurCaution(updatedTravaux, bailActif.id);
  const existingCaution = snapshot.cautions.find((c) => c.bailId === bailActif.id);
  let updatedCaution: Caution | undefined = existingCaution;
  let montantRestitue = 0;
  let updatedCautions = snapshot.cautions;

  if (existingCaution) {
    if (existingCaution.statut === 'ACTIVE') {
      montantRestitue = calculerRestitutionCaution(
        existingCaution.montantVerse,
        travauxDeduits
      );
      updatedCaution = {
        ...existingCaution,
        montantTravauxDeduits: travauxDeduits,
        montantRestitue,
        dateRestitution: dateSortie,
        statut:
          travauxDeduits > 0 && montantRestitue < existingCaution.montantVerse
            ? 'RESTITUEE_PARTIELLEMENT'
            : 'RESTITUEE',
      };
      updatedCautions = snapshot.cautions.map((c) =>
        c.id === existingCaution.id ? updatedCaution! : c
      );
    } else {
      montantRestitue = existingCaution.montantRestitue ?? 0;
    }
  } else {
    montantRestitue = calculerRestitutionCaution(
      bailActif.montantCaution,
      travauxDeduits
    );
  }

  const updatedLogementsBase = snapshot.logements.map((l) =>
    l.id === logement.id
      ? {
          ...l,
          statut: 'VACANT' as const,
          dateLiberation: dateSortie,
          loyerMensuel: loyerDemande,
        }
      : l
  );
  const updatedLogements = synchroniserStatutLogements(
    updatedLogementsBase,
    updatedBaux
  );
  const updatedLogement = updatedLogements.find((l) => l.id === logement.id)!;

  const propriete = snapshot.proprietes.find((p) => p.id === logement.proprieteId);
  const locataire = snapshot.locataires.find((l) => l.id === bailActif.locataireId);
  const locataireNom = locataire
    ? `${locataire.prenom} ${locataire.nom}`.trim()
    : `Locataire #${bailActif.locataireId}`;

  const journalEntry: JournalOperation = {
    id: maxId(snapshot.journal) + 1,
    utilisateurId: input.utilisateurId,
    utilisateurNom: input.utilisateurNom?.trim() || 'Système',
    dateHeure: input.dateHeure ?? new Date().toISOString(),
    action: 'Libération logement',
    entite: 'Logement',
    entiteId: logement.id,
    details:
      `Logement ${logement.designation} (${propriete?.nom ?? 'Propriété'}) · Bail #${bailActif.id} (${locataireNom}) clôturé le ${dateSortie} · ` +
      `Loyer demandé ${formatFCFA(loyerDemande)} · Caution restituée ${formatFCFA(montantRestitue)} (travaux ${formatFCFA(travauxDeduits)})` +
      (impayesSortie.existe
        ? ` · Impayés signalés à la sortie : ${formatFCFA(impayesSortie.montantTotal)} (${impayesSortie.nombreEcheances} échéance(s))`
        : '') +
      (input.etatDesLieuxSortie?.observations?.trim()
        ? ` · EDL sortie (${input.etatDesLieuxSortie.date ?? dateSortie}) : ${input.etatDesLieuxSortie.observations.trim()}`
        : ''),
  };

  const nextSnapshot: UnitLifecycleSnapshot = {
    ...snapshot,
    logements: updatedLogements,
    baux: updatedBaux,
    echeances: updatedEcheances,
    cautions: updatedCautions,
    travaux: updatedTravaux,
    journal: [journalEntry, ...snapshot.journal],
  };

  return {
    ok: true,
    snapshot: nextSnapshot,
    bail: bailClos,
    logement: updatedLogement,
    caution: updatedCaution,
    montantRestitue,
    travauxDeduits,
    travauxRemiseEnEtat,
    impayesSortie,
    alerteImpayes,
    journal: journalEntry,
  };
}
