import type { Paiement, Quittance } from '@/types';
import type { ModePaiement } from '@/types';
import { apiRequest } from './client';

type PaymentInput = {
  leaseId: number;
  tenantId: number;
  amount: number;
  paidOn: string;
  mode: ModePaiement;
  referenceMM?: string;
  confirmerDoublon: boolean;
  utilisateurSaisieId: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodePayment(value: unknown): Paiement {
  if (
    !isRecord(value)
    || !['ESPECES', 'MOBILE_MONEY'].includes(String(value.mode))
    || typeof value.paid_on !== 'string'
  ) {
    throw new Error('Données de paiement API invalides.');
  }
  return {
    id: integer(value.id, 'id paiement'),
    bailId: integer(value.lease_id, 'id bail'),
    locataireId: integer(value.tenant_id, 'id locataire'),
    montant: integer(value.amount, 'montant paiement'),
    datePaiement: value.paid_on.slice(0, 10),
    mode: value.mode as ModePaiement,
    referenceMM: typeof value.reference_mm === 'string' ? value.reference_mm : undefined,
    annule: value.cancelled === true,
    motifAnnulation: typeof value.cancellation_reason === 'string' ? value.cancellation_reason : undefined,
    dateAnnulation: typeof value.cancelled_at === 'string' ? value.cancelled_at : undefined,
    utilisateurAnnulationId: value.cancelled_by == null ? undefined : integer(value.cancelled_by, 'annulée par'),
    confirmeDoublon: value.duplicate_confirmed === true,
    utilisateurSaisieId: integer(value.created_by, 'créé par'),
    dateSaisie: typeof value.created_at === 'string' ? value.created_at : '',
  };
}

function decodeReceipt(value: unknown): Quittance {
  if (
    !isRecord(value)
    || !['ESPECES', 'MOBILE_MONEY'].includes(String(value.mode))
    || typeof value.issued_on !== 'string'
    || typeof value.covered_period !== 'string'
    || typeof value.amount_words !== 'string'
  ) {
    throw new Error('Données de quittance API invalides.');
  }
  return {
    id: integer(value.id, 'id quittance'),
    numero: integer(value.number, 'numéro quittance'),
    paiementId: integer(value.payment_id, 'id paiement quittance'),
    dateEmission: value.issued_on.slice(0, 10),
    locataireId: integer(value.tenant_id, 'id locataire quittance'),
    logementId: integer(value.unit_id, 'id logement quittance'),
    proprietaireId: integer(value.owner_id, 'id propriétaire quittance'),
    periodeCouverte: value.covered_period,
    montant: integer(value.amount, 'montant quittance'),
    montantEnLettres: value.amount_words,
    motif: typeof value.reason === 'string' ? value.reason : undefined,
    avance: integer(value.advance_amount ?? 0, 'avance quittance'),
    reste: integer(value.balance_amount ?? 0, 'reste quittance'),
    modePaiement: value.mode as ModePaiement,
    referenceMM: typeof value.reference_mm === 'string' ? value.reference_mm : undefined,
    soldeRestantDu: integer(value.remaining_balance ?? 0, 'solde restant quittance'),
    annulee: value.cancelled === true,
    motifAnnulation: typeof value.cancellation_reason === 'string' ? value.cancellation_reason : undefined,
    estDuplicata: value.duplicate === true,
  };
}

export async function creerPaiementApi(input: PaymentInput): Promise<{
  payment: Paiement;
  receipt: Quittance;
  allocations: Array<{ echeanceId: number; montant: number }>;
}> {
  const preview = await apiRequest(
    '/payments/preview',
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.affectations)) {
        throw new Error('Réponse de répartition de paiement API invalide.');
      }
      return payload.affectations.map((allocation) => {
        if (!isRecord(allocation)) throw new Error('Affectation de paiement API invalide.');
        return {
          echeanceId: integer(allocation.echeanceId, 'id échéance'),
          montant: integer(allocation.montant, 'montant affecté'),
        };
      });
    },
    { method: 'POST', body: JSON.stringify({ leaseId: input.leaseId, amount: input.amount }) },
  );
  if (!preview) throw new Error('Aucune répartition de paiement reçue.');
  const result = await apiRequest(
    '/payments',
    (payload) => {
      if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error('Réponse de création du paiement API invalide.');
      }
      return {
        paymentId: integer(payload.data.paymentId, 'id paiement'),
        receipt: decodeReceipt(payload.data.receipt),
      };
    },
    {
      method: 'POST',
      body: JSON.stringify({
        leaseId: input.leaseId,
        tenantId: input.tenantId,
        amount: input.amount,
        paidOn: input.paidOn,
        mode: input.mode,
        referenceMM: input.referenceMM,
        confirmerDoublon: input.confirmerDoublon,
      }),
    },
  );
  if (!result) throw new Error('Aucune quittance reçue après création du paiement.');
  return {
    payment: {
      id: result.paymentId,
      bailId: input.leaseId,
      locataireId: input.tenantId,
      montant: input.amount,
      datePaiement: input.paidOn,
      mode: input.mode,
      referenceMM: input.referenceMM,
      annule: false,
      confirmeDoublon: input.confirmerDoublon,
      utilisateurSaisieId: input.utilisateurSaisieId,
      dateSaisie: new Date().toISOString(),
    },
    receipt: result.receipt,
    allocations: preview,
  };
}

export async function annulerPaiementApi(paymentId: number, motif: string): Promise<void> {
  await apiRequest(`/payments/${paymentId}/cancel`, () => undefined, {
    method: 'POST',
    body: JSON.stringify({ reason: motif }),
  });
}

export async function dupliquerQuittanceApi(paymentId: number): Promise<Quittance> {
  const receipt = await apiRequest(
    `/payments/${paymentId}/receipt/duplicate`,
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse du duplicata de quittance API invalide.');
      }
      return decodeReceipt(payload.data);
    },
    { method: 'POST' },
  );
  if (!receipt) throw new Error('Aucune quittance retournée pour le duplicata.');
  return receipt;
}

export async function chargerPaiementsApi(): Promise<{ payments: Paiement[]; receipts: Quittance[] }> {
  const payments: Paiement[] = [];
  for (let page = 1; ; page += 1) {
    const batch = await apiRequest(
      `/payments?page=${page}&pageSize=100`,
      (payload) => {
        if (!isRecord(payload) || !Array.isArray(payload.data)) {
          throw new Error('Réponse de liste des paiements API invalide.');
        }
        return payload.data.map(decodePayment);
      },
    );
    if (!batch) throw new Error('Aucune liste de paiements reçue.');
    payments.push(...batch);
    if (batch.length < 100) break;
  }
  const receipts = await Promise.all(payments.map(async (payment) => {
    const receipt = await apiRequest(
      `/payments/${payment.id}/receipt`,
      (payload) => {
        if (!isRecord(payload) || !('data' in payload)) {
          throw new Error('Réponse de quittance API invalide.');
        }
        return decodeReceipt(payload.data);
      },
    );
    if (!receipt) throw new Error(`Aucune quittance reçue pour le paiement ${payment.id}.`);
    return receipt;
  }));
  return { payments, receipts };
}
