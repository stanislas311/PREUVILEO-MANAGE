import type {
  AffectationPaiement,
  AvanceLoyer,
  Bail,
  Echeance,
  JournalOperation,
  Locataire,
  Logement,
  ModePaiement,
  Paiement,
  Propriete,
  Quittance,
} from '@/types';
import { affecterPaiementFIFO } from '@/utils/financialCalculations';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { numberToFrenchWords } from '@/utils/numberToWords';
import {
  createQuittanceNumberCounter,
  formatNumeroQuittance,
} from '@/services/quittanceNumberService';

export interface PaymentInput {
  locataireId: number;
  montant: number;
  datePaiement: string; // AAAA-MM-JJ
  mode: ModePaiement;
  referenceMM?: string;
  motif?: string;
  confirmeDoublon?: boolean;
  utilisateurSaisieId: number;
}

export interface PaymentSnapshot {
  echeances: Echeance[];
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  baux: Bail[];
  locataires: Locataire[];
  logements: Logement[];
  proprietes: Propriete[];
  prochainNumeroQuittance: number;
  journal: JournalOperation[];
}

export interface DuplicateWarning {
  isDuplicate: boolean;
  message?: string;
  paiementExistantId?: number;
}

export interface AllocationPreview {
  affectations: { echeanceId: number; mois: number; annee: number; montant: number; statutApres: string }[];
  surplusAvance: number;
  soldeRestantDuTotal: number;
  periodeCouverte: string;
}

export type CommitResult =
  | {
      ok: true;
      snapshot: PaymentSnapshot;
      paiement: Paiement;
      quittance: Quittance;
      numeroFormate: string;
    }
  | { ok: false; error: string; consumedNumber: false };

/** Détecte un doublon probable : même locataire, même montant, même jour. */
export function checkDuplicatePayment(
  paiements: Paiement[],
  locataireId: number,
  montant: number,
  datePaiement: string
): DuplicateWarning {
  const hit = paiements.find(
    (p) =>
      !p.annule &&
      p.locataireId === locataireId &&
      p.montant === montant &&
      p.datePaiement === datePaiement
  );
  if (!hit) return { isDuplicate: false };
  return {
    isDuplicate: true,
    paiementExistantId: hit.id,
    message: `Un paiement de ${montant.toLocaleString('fr-FR')} FCFA a déjà été enregistré pour ce locataire le ${datePaiement.split('-').reverse().join('/')}.`,
  };
}

/** Aperçu FIFO sans mutation. */
export function previewAllocation(
  echeancesBail: Echeance[],
  montant: number
): AllocationPreview {
  const ouvertes = echeancesBail.filter((e) => e.statut !== 'SOLDEE' || e.resteDu > 0);
  const res = affecterPaiementFIFO(ouvertes, montant);

  const affectations = res.echeancesMisesAJour
    .map((apres) => {
      const avant = echeancesBail.find((e) => e.id === apres.id)!;
      const delta = apres.montantPaye - avant.montantPaye;
      if (delta <= 0) return null;
      return {
        echeanceId: apres.id,
        mois: apres.mois,
        annee: apres.annee,
        montant: delta,
        statutApres: apres.statut,
      };
    })
    .filter(Boolean) as AllocationPreview['affectations'];

  const periodes = affectations.map((a) => formatMoisAnnee(a.mois, a.annee));
  let periodeCouverte = periodes[0] || '';
  if (periodes.length > 1) {
    periodeCouverte = `${periodes[0]} – ${periodes[periodes.length - 1]}`;
  }
  if (res.surplusAvance > 0) {
    periodeCouverte = periodeCouverte
      ? `${periodeCouverte} (+ avance)`
      : 'Avance sur loyers futurs';
  }

  return {
    affectations,
    surplusAvance: res.surplusAvance,
    soldeRestantDuTotal: res.soldeRestantDuTotal,
    periodeCouverte,
  };
}

/**
 * Validation atomique : paiement + affectations + quittance + compteur.
 * En cas d'échec, rien n'est persisté et le numéro n'est pas consommé.
 */
export function commitPaymentAtomic(
  snap: PaymentSnapshot,
  input: PaymentInput,
  options?: { forceFailAfterNumber?: boolean }
): CommitResult {
  const montant = Math.round(input.montant);
  if (!input.locataireId) {
    return { ok: false, error: 'Locataire obligatoire.', consumedNumber: false };
  }
  if (!Number.isFinite(montant) || montant <= 0) {
    return { ok: false, error: 'Montant invalide.', consumedNumber: false };
  }
  if (!input.datePaiement) {
    return { ok: false, error: 'Date de paiement obligatoire.', consumedNumber: false };
  }
  if (input.mode === 'MOBILE_MONEY' && !input.referenceMM?.trim()) {
    return { ok: false, error: 'Référence Mobile Money obligatoire.', consumedNumber: false };
  }

  const bail = snap.baux.find(
    (b) => b.locataireId === input.locataireId && b.statut === 'ACTIF'
  );
  if (!bail) {
    return { ok: false, error: 'Aucun bail actif pour ce locataire.', consumedNumber: false };
  }

  const dup = checkDuplicatePayment(
    snap.paiements,
    input.locataireId,
    montant,
    input.datePaiement
  );
  if (dup.isDuplicate && !input.confirmeDoublon) {
    return {
      ok: false,
      error: dup.message || 'Doublon probable — confirmation requise.',
      consumedNumber: false,
    };
  }

  // Travail sur copies — pas de mutation du snapshot d'entrée
  const echeances = snap.echeances.map((e) => ({ ...e }));
  const counter = createQuittanceNumberCounter(snap.prochainNumeroQuittance);
  const numeroAttribue = counter.consume();

  try {
    if (options?.forceFailAfterNumber) {
      throw new Error('Échec simulé après réservation du numéro.');
    }

    const echeancesBail = echeances.filter((e) => e.bailId === bail.id);
    const preview = previewAllocation(echeancesBail, montant);
    const fifo = affecterPaiementFIFO(
      echeancesBail.filter((e) => e.statut !== 'SOLDEE' || e.resteDu > 0),
      montant
    );

    // Appliquer les échéances mises à jour
    const byId = new Map(fifo.echeancesMisesAJour.map((e) => [e.id, e]));
    for (let i = 0; i < echeances.length; i++) {
      const updated = byId.get(echeances[i].id);
      if (updated) echeances[i] = updated;
    }

    const paiementId = Math.max(0, ...snap.paiements.map((p) => p.id)) + 1;
    const paiement: Paiement = {
      id: paiementId,
      bailId: bail.id,
      locataireId: input.locataireId,
      montant,
      datePaiement: input.datePaiement,
      mode: input.mode,
      referenceMM: input.referenceMM,
      annule: false,
      confirmeDoublon: Boolean(input.confirmeDoublon),
      utilisateurSaisieId: input.utilisateurSaisieId,
      dateSaisie: new Date().toISOString(),
    };

    const nextAffId = Math.max(0, ...snap.affectations.map((a) => a.id)) + 1;
    const nouvellesAffectations: AffectationPaiement[] = preview.affectations.map(
      (a, idx) => ({
        id: nextAffId + idx,
        paiementId,
        echeanceId: a.echeanceId,
        montant: a.montant,
      })
    );

    const nouvellesAvances: AvanceLoyer[] = [];
    if (fifo.surplusAvance > 0) {
      nouvellesAvances.push({
        id: Math.max(0, ...snap.avances.map((a) => a.id)) + 1,
        bailId: bail.id,
        locataireId: input.locataireId,
        paiementId,
        montant: fifo.surplusAvance,
        date: input.datePaiement,
      });
    }

    const logement = snap.logements.find((l) => l.id === bail.logementId);
    const propriete = logement
      ? snap.proprietes.find((p) => p.id === logement.proprieteId)
      : undefined;
    if (!logement || !propriete) {
      throw new Error('Logement ou propriété introuvable pour la quittance.');
    }

    const quittanceId = Math.max(0, ...snap.quittances.map((q) => q.id)) + 1;
    const periodeCouverte =
      preview.periodeCouverte ||
      formatMoisAnnee(
        Number(input.datePaiement.slice(5, 7)),
        Number(input.datePaiement.slice(0, 4))
      );
    const periodeEnLettresMinuscules = periodeCouverte.toLocaleLowerCase('fr-FR');
    const articlePeriode = /^[aeiouàâäéèêëïîôöùûü]/i.test(periodeEnLettresMinuscules)
      ? "d'"
      : 'de ';
    const affectationPartielle = [...preview.affectations]
      .reverse()
      .find((affectation) => affectation.statutApres === 'PARTIELLE');
    const echeancePartielle = affectationPartielle
      ? fifo.echeancesMisesAJour.find((e) => e.id === affectationPartielle.echeanceId)
      : undefined;
    const quittance: Quittance = {
      id: quittanceId,
      numero: numeroAttribue,
      paiementId,
      dateEmission: input.datePaiement,
      locataireId: input.locataireId,
      logementId: logement.id,
      proprietaireId: propriete.proprietaireId,
      periodeCouverte,
      montant,
      montantEnLettres: numberToFrenchWords(montant),
      motif:
        input.motif?.trim() ||
        `Loyer ${articlePeriode}${periodeEnLettresMinuscules} · ${propriete.nom}, ${logement.designation}`,
      avance: affectationPartielle?.montant,
      reste: echeancePartielle?.resteDu,
      modePaiement: input.mode,
      referenceMM: input.referenceMM,
      soldeRestantDu: fifo.soldeRestantDuTotal,
      annulee: false,
      estDuplicata: false,
    };

    const journalEntry: JournalOperation = {
      id: Date.now(),
      utilisateurId: input.utilisateurSaisieId,
      utilisateurNom: 'Système',
      dateHeure: new Date().toISOString(),
      action: 'Enregistrement paiement',
      entite: 'Paiement',
      entiteId: paiementId,
      details: `Quittance ${formatNumeroQuittance(numeroAttribue)} · ${montant.toLocaleString('fr-FR')} FCFA`,
    };

    return {
      ok: true,
      paiement,
      quittance,
      numeroFormate: formatNumeroQuittance(numeroAttribue),
      snapshot: {
        ...snap,
        echeances,
        paiements: [...snap.paiements, paiement],
        quittances: [...snap.quittances, quittance],
        affectations: [...snap.affectations, ...nouvellesAffectations],
        avances: [...snap.avances, ...nouvellesAvances],
        prochainNumeroQuittance: counter.current(),
        journal: [journalEntry, ...snap.journal],
      },
    };
  } catch (err) {
    // Numéro non persisté : le compteur local est abandonné
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Échec de validation du paiement.',
      consumedNumber: false,
    };
  }
}

/** Annule un paiement : restaure les échéances, marque quittance, journal. */
export function cancelPaymentAtomic(
  snap: PaymentSnapshot,
  paiementId: number,
  motif: string,
  utilisateurId: number
): CommitResult | { ok: true; snapshot: PaymentSnapshot } | { ok: false; error: string } {
  const motifTrim = motif.trim();
  if (!motifTrim) {
    return { ok: false, error: 'Le motif d’annulation est obligatoire.' };
  }

  const paiement = snap.paiements.find((p) => p.id === paiementId);
  if (!paiement || paiement.annule) {
    return { ok: false, error: 'Paiement introuvable ou déjà annulé.' };
  }

  const echeances = snap.echeances.map((e) => ({ ...e }));
  const affs = snap.affectations.filter((a) => a.paiementId === paiementId);

  for (const aff of affs) {
    const idx = echeances.findIndex((e) => e.id === aff.echeanceId);
    if (idx < 0) continue;
    const e = echeances[idx];
    const nouveauPaye = Math.max(0, e.montantPaye - aff.montant);
    const resteDu = e.montant - nouveauPaye;
    let statut: Echeance['statut'] = 'IMPAYEE';
    if (resteDu === 0) statut = 'SOLDEE';
    else if (nouveauPaye > 0) statut = 'PARTIELLE';
    else if (e.dateLimite >= new Date().toISOString().slice(0, 10)) statut = 'A_ECHOIR';
    echeances[idx] = { ...e, montantPaye: nouveauPaye, resteDu, statut };
  }

  const paiements = snap.paiements.map((p) =>
    p.id === paiementId
      ? {
          ...p,
          annule: true,
          motifAnnulation: motifTrim,
          dateAnnulation: new Date().toISOString().slice(0, 10),
          utilisateurAnnulationId: utilisateurId,
        }
      : p
  );

  const quittances = snap.quittances.map((q) =>
    q.paiementId === paiementId
      ? { ...q, annulee: true, motifAnnulation: motifTrim }
      : q
  );

  const avances = snap.avances.filter((a) => a.paiementId !== paiementId);

  const journalEntry: JournalOperation = {
    id: Date.now(),
    utilisateurId,
    utilisateurNom: 'Système',
    dateHeure: new Date().toISOString(),
    action: 'Annulation paiement',
    entite: 'Paiement',
    entiteId: paiementId,
    details: motifTrim,
  };

  return {
    ok: true,
    snapshot: {
      ...snap,
      echeances,
      paiements,
      quittances,
      affectations: snap.affectations, // conservées pour traçabilité
      avances,
      journal: [journalEntry, ...snap.journal],
    },
  };
}

/** Annule une quittance sans toucher au paiement (numéro conservé). */
export function cancelQuittance(
  quittances: Quittance[],
  quittanceId: number,
  motif: string
): { ok: true; quittances: Quittance[] } | { ok: false; error: string } {
  const motifTrim = motif.trim();
  if (!motifTrim) return { ok: false, error: 'Le motif d’annulation est obligatoire.' };
  const q = quittances.find((x) => x.id === quittanceId);
  if (!q) return { ok: false, error: 'Quittance introuvable.' };
  if (q.annulee) return { ok: false, error: 'Quittance déjà annulée.' };
  return {
    ok: true,
    quittances: quittances.map((x) =>
      x.id === quittanceId ? { ...x, annulee: true, motifAnnulation: motifTrim } : x
    ),
  };
}

export function markQuittanceDuplicata(q: Quittance): Quittance {
  return { ...q, estDuplicata: true };
}
