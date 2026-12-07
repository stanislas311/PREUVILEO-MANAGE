import type { Versement } from '@/types';
import { apiRequest } from './client';

type PaymentMode = NonNullable<Versement['mode']>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodeVersement(value: unknown): Versement {
  if (
    !isRecord(value)
    || !['A_VERSER', 'VERSE'].includes(String(value.status))
    || (value.payment_mode != null && !['ESPECES', 'MOBILE_MONEY', 'VIREMENT', 'CHEQUE'].includes(String(value.payment_mode)))
    || typeof value.expected_date !== 'string'
  ) {
    throw new Error('Données de versement API invalides.');
  }
  return {
    id: integer(value.id, 'id versement'),
    proprietaireId: integer(value.owner_id, 'id propriétaire'),
    proprieteId: integer(value.property_id, 'id propriété'),
    moisConcerne: integer(value.month, 'mois'),
    anneeConcernee: integer(value.year, 'année'),
    loyersEncaisses: integer(value.rent_collected, 'loyers encaissés'),
    fraisAgence: integer(value.agency_fee, 'frais agence'),
    tauxApplique: integer(value.commission_percent, 'taux commission'),
    montantTravaux: integer(value.work_amount, 'montant travaux'),
    montantAVerser: integer(value.amount_to_pay, 'montant à verser'),
    datePrevisionnelle: value.expected_date.slice(0, 10),
    dateVersement: typeof value.paid_date === 'string' ? value.paid_date.slice(0, 10) : undefined,
    mode: value.payment_mode as PaymentMode | undefined,
    reference: typeof value.reference === 'string' ? value.reference : undefined,
    statut: value.status as Versement['statut'],
    valideParId: value.validated_by == null ? undefined : integer(value.validated_by, 'validé par'),
  };
}

export async function chargerVersementsApi(month?: number, year?: number): Promise<Versement[]> {
  const query = month != null && year != null ? `?month=${month}&year=${year}` : '';
  const versements = await apiRequest(
    `/disbursements${query}`,
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.data)) {
        throw new Error('Réponse de liste des versements API invalide.');
      }
      return payload.data.map(decodeVersement);
    },
  );
  if (!versements) throw new Error('Aucune liste de versements reçue.');
  return versements;
}

export async function genererVersementApi(
  propertyId: number,
  month: number,
  year: number,
): Promise<Versement> {
  const versement = await apiRequest(
    '/disbursements/generate',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de génération du versement API invalide.');
      }
      return decodeVersement(payload.data);
    },
    { method: 'POST', body: JSON.stringify({ propertyId, month, year }) },
  );
  if (!versement) throw new Error('Aucun versement retourné après génération.');
  return versement;
}

export async function cloturerMoisApi(month: number, year: number): Promise<void> {
  await apiRequest(
    '/month-closures',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de clôture de mois invalide.');
      }
      return true;
    },
    { method: 'POST', body: JSON.stringify({ month, year }) },
  );
}

export async function validerVersementApi(
  id: number,
  data: { dateVersement: string; mode: PaymentMode; reference?: string },
): Promise<Versement> {
  const versement = await apiRequest(
    `/disbursements/${id}/settle`,
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de validation du versement API invalide.');
      }
      return decodeVersement(payload.data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        paidDate: data.dateVersement,
        paymentMode: data.mode,
        reference: data.reference,
      }),
    },
  );
  if (!versement) throw new Error('Aucun versement retourné après validation.');
  return versement;
}
