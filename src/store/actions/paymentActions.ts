import {
  cancelPaymentAtomic,
  cancelQuittance,
  commitPaymentAtomic,
  markQuittanceDuplicata,
  type PaymentInput,
} from '@/services/paymentService';
import { isMonthClosed, travauxImputesSurCaution } from '@/services/lot3AccountingService';
import { cloturerDossiersRegles } from '@/services/arrearsService';
import { calculerRestitutionCaution } from '@/utils/financialCalculations';
import type { StoreContext } from '../storeContext';

export function createPaymentActions(ctx: StoreContext) {
  const toPaymentSnapshot = () => ({
    echeances: ctx.state.echeances,
    paiements: ctx.state.paiements,
    quittances: ctx.state.quittances,
    affectations: ctx.state.affectations,
    avances: ctx.state.avances,
    baux: ctx.state.baux,
    locataires: ctx.state.locataires,
    logements: ctx.state.logements,
    proprietes: ctx.state.proprietes,
    prochainNumeroQuittance: ctx.state.config.prochainNumeroQuittance,
    journal: ctx.state.journal,
  });

  const applyPaymentSnapshot = (
    snap: ReturnType<typeof toPaymentSnapshot> & {
      prochainNumeroQuittance: number;
    }
  ) => {
    ctx.state.echeances = snap.echeances;
    ctx.state.paiements = snap.paiements;
    ctx.state.quittances = snap.quittances;
    ctx.state.affectations = snap.affectations;
    ctx.state.avances = snap.avances;
    ctx.state.journal = snap.journal;
    ctx.state.config = {
      ...ctx.state.config,
      prochainNumeroQuittance: snap.prochainNumeroQuittance,
    };
  };

  const enregistrerPaiement = (
    input: Omit<PaymentInput, 'utilisateurSaisieId'> & { utilisateurSaisieId?: number }
  ): { success: boolean; message?: string; quittanceId?: number; numero?: string } => {
    if (isMonthClosed(ctx.state.moisClotures, input.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const result = commitPaymentAtomic(toPaymentSnapshot(), {
      ...input,
      utilisateurSaisieId:
        input.utilisateurSaisieId ?? ctx.state.currentUser?.id ?? 1,
    });
    if (!result.ok) {
      return { success: false, message: result.error };
    }
    const userName = ctx.state.currentUser
      ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
      : 'Système';
    result.snapshot.journal = result.snapshot.journal.map((j, i) =>
      i === 0 ? { ...j, utilisateurNom: userName } : j
    );
    applyPaymentSnapshot(result.snapshot);

    // Auto-clôture de dossier impayé si dette soldée (Point B)
    ctx.state.dossiersImpayes = cloturerDossiersRegles(
      ctx.state.dossiersImpayes,
      ctx.state.echeances,
      ctx.state.baux,
      input.locataireId,
      input.datePaiement
    );
    ctx.notify();
    return {
      success: true,
      quittanceId: result.quittance.id,
      numero: result.numeroFormate,
    };
  };

  const annulerPaiement = (
    paiementId: number,
    motif: string
  ): { success: boolean; message?: string } => {
    const paiement = ctx.state.paiements.find((item) => item.id === paiementId);
    if (paiement && isMonthClosed(ctx.state.moisClotures, paiement.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const result = cancelPaymentAtomic(
      toPaymentSnapshot(),
      paiementId,
      motif,
      ctx.state.currentUser?.id ?? 1
    );
    if (!result.ok) {
      return { success: false, message: result.error };
    }
    applyPaymentSnapshot(result.snapshot);
    ctx.notify();
    return { success: true };
  };

  const annulerQuittance = (
    quittanceId: number,
    motif: string
  ): { success: boolean; message?: string } => {
    const res = cancelQuittance(ctx.state.quittances, quittanceId, motif);
    if (!res.ok) return { success: false, message: res.error };
    ctx.state.quittances = res.quittances;
    ctx.logAction('Annulation quittance', 'Quittance', quittanceId, motif);
    ctx.notify();
    return { success: true };
  };

  const genererDuplicataQuittance = (quittanceId: number) => {
    ctx.state.quittances = ctx.state.quittances.map((q) =>
      q.id === quittanceId ? markQuittanceDuplicata(q) : q
    );
    ctx.logAction('Duplicata quittance', 'Quittance', quittanceId, 'Marquage duplicata');
    ctx.notify();
  };

  const restituerCaution = (
    cautionId: number
  ): { success: boolean; message?: string; montantRestitue?: number } => {
    const caution = ctx.state.cautions.find((c) => c.id === cautionId);
    if (!caution || caution.statut !== 'ACTIVE') {
      return { success: false, message: 'Caution introuvable ou déjà restituée.' };
    }
    const travaux = travauxImputesSurCaution(ctx.state.travaux, caution.bailId);
    const montantRestitue = calculerRestitutionCaution(caution.montantVerse, travaux);
    ctx.state.cautions = ctx.state.cautions.map((c) =>
      c.id === cautionId
        ? {
            ...c,
            montantTravauxDeduits: travaux,
            montantRestitue,
            dateRestitution: ctx.state.config.dateReferenceSimulation,
            statut:
              travaux > 0 && montantRestitue < c.montantVerse
                ? ('RESTITUEE_PARTIELLEMENT' as const)
                : ('RESTITUEE' as const),
          }
        : c
    );
    ctx.logAction(
      'Restitution caution',
      'Caution',
      cautionId,
      `Restitué ${montantRestitue} FCFA (travaux ${travaux} FCFA)`
    );
    ctx.notify();
    return { success: true, montantRestitue };
  };

  return {
    toPaymentSnapshot,
    applyPaymentSnapshot,
    enregistrerPaiement,
    annulerPaiement,
    annulerQuittance,
    genererDuplicataQuittance,
    restituerCaution,
  };
}
