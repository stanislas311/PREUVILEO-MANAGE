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
import { isApiConfigured, ApiClientError } from '@/api/client';
import {
  annulerPaiementApi,
  chargerPaiementsApi,
  creerPaiementApi,
  dupliquerQuittanceApi,
} from '@/api/payments';
import { chargerEcheancesApi, type DueDateFilters } from '@/api/dueDates';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';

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

  const chargerPaiements = async () => {
    if (!isApiConfigured()) return;
    const result = await chargerPaiementsApi();
    ctx.state.paiements = result.payments;
    ctx.state.quittances = result.receipts;
    ctx.notify();
  };

  const chargerEcheances = async (filters?: DueDateFilters) => {
    if (!isApiConfigured()) return;
    ctx.state.echeances = await chargerEcheancesApi(filters);
    ctx.notify();
  };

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

  const enregistrerPaiement = async (
    input: Omit<PaymentInput, 'utilisateurSaisieId'> & { utilisateurSaisieId?: number }
  ): Promise<{ success: boolean; message?: string; quittanceId?: number; numero?: string; duplicate?: boolean }> => {
    if (!isApiConfigured() && isMonthClosed(ctx.state.moisClotures, input.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    if (isApiConfigured()) {
      const activeLeases = ctx.state.baux.filter((lease) =>
        lease.locataireId === input.locataireId && lease.statut === 'ACTIF'
      );
      if (activeLeases.length !== 1) {
        return { success: false, message: 'Un seul bail actif doit être associé au locataire pour enregistrer le paiement.' };
      }
      try {
        const result = await creerPaiementApi({
          leaseId: activeLeases[0].id,
          tenantId: input.locataireId,
          amount: input.montant,
          paidOn: input.datePaiement,
          mode: input.mode,
          referenceMM: input.referenceMM,
          confirmerDoublon: Boolean(input.confirmeDoublon),
          utilisateurSaisieId: input.utilisateurSaisieId ?? ctx.state.currentUser?.id ?? 0,
        });
        ctx.state.paiements = [...ctx.state.paiements, result.payment];
        ctx.state.quittances = [...ctx.state.quittances, result.receipt];
        await chargerEcheances().catch(() => undefined);
        ctx.notify();
        return {
          success: true,
          quittanceId: result.receipt.id,
          numero: formatNumeroQuittance(result.receipt.numero),
        };
      } catch (error) {
        return {
          success: false,
          duplicate: error instanceof ApiClientError && error.code === 'PAYMENT_DUPLICATE',
          message: error instanceof Error ? error.message : 'L’enregistrement du paiement a échoué.',
        };
      }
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

  const annulerPaiement = async (
    paiementId: number,
    motif: string
  ): Promise<{ success: boolean; message?: string }> => {
    const paiement = ctx.state.paiements.find((item) => item.id === paiementId);
    if (!isApiConfigured() && paiement && isMonthClosed(ctx.state.moisClotures, paiement.datePaiement)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    if (isApiConfigured()) {
      try {
        await annulerPaiementApi(paiementId, motif);
        ctx.state.paiements = ctx.state.paiements.map((item) =>
          item.id === paiementId
            ? {
                ...item,
                annule: true,
                motifAnnulation: motif,
                dateAnnulation: new Date().toISOString(),
                utilisateurAnnulationId: ctx.state.currentUser?.id,
              }
            : item
        );
        ctx.state.quittances = ctx.state.quittances.map((receipt) =>
          receipt.paiementId === paiementId
            ? { ...receipt, annulee: true, motifAnnulation: motif }
            : receipt
        );
        await chargerEcheances().catch(() => undefined);
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'L’annulation du paiement a échoué.',
        };
      }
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

  const annulerQuittance = async (
    quittanceId: number,
    motif: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (isApiConfigured()) {
      const receipt = ctx.state.quittances.find((item) => item.id === quittanceId);
      if (!receipt) return { success: false, message: 'Quittance introuvable.' };
      return annulerPaiement(receipt.paiementId, motif);
    }
    const res = cancelQuittance(ctx.state.quittances, quittanceId, motif);
    if (!res.ok) return { success: false, message: res.error };
    ctx.state.quittances = res.quittances;
    ctx.logAction('Annulation quittance', 'Quittance', quittanceId, motif);
    ctx.notify();
    return { success: true };
  };

  const genererDuplicataQuittance = async (quittanceId: number) => {
    if (isApiConfigured()) {
      const receipt = ctx.state.quittances.find((item) => item.id === quittanceId);
      if (!receipt) throw new Error('Quittance introuvable.');
      const duplicated = await dupliquerQuittanceApi(receipt.paiementId);
      ctx.state.quittances = ctx.state.quittances.map((item) =>
        item.id === duplicated.id ? duplicated : item
      );
      ctx.notify();
      return;
    }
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
    chargerPaiements,
    chargerEcheances,
    enregistrerPaiement,
    annulerPaiement,
    annulerQuittance,
    genererDuplicataQuittance,
    restituerCaution,
  };
}
