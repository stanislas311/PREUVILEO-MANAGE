import type { Echeance, StatutEcheance } from '@/types';
import { apiRequest } from './client';

const STATUSES: StatutEcheance[] = ['A_ECHOIR', 'IMPAYEE', 'PARTIELLE', 'SOLDEE'];
const PAGE_SIZE = 100;

export interface DueDateFilters {
  leaseId?: number;
  month?: number;
  year?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodeDueDate(value: unknown): Echeance {
  if (
    !isRecord(value)
    || typeof value.due_date !== 'string'
    || !STATUSES.includes(value.status as StatutEcheance)
  ) {
    throw new Error('Données d’échéance API invalides.');
  }
  const montant = integer(value.amount, 'montant échéance');
  const montantPaye = integer(value.paid_amount ?? 0, 'montant payé');
  return {
    id: integer(value.id, 'id échéance'),
    bailId: integer(value.lease_id, 'id bail'),
    mois: integer(value.month, 'mois'),
    annee: integer(value.year, 'année'),
    montant,
    dateLimite: value.due_date.slice(0, 10),
    montantPaye,
    resteDu: Math.max(0, montant - montantPaye),
    statut: value.status as StatutEcheance,
    penalite: integer(value.penalty ?? 0, 'pénalité'),
  };
}

function buildQuery(filters: DueDateFilters, page: number): string {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (filters.leaseId !== undefined) params.set('leaseId', String(filters.leaseId));
  if (filters.month !== undefined) params.set('month', String(filters.month));
  if (filters.year !== undefined) params.set('year', String(filters.year));
  return params.toString();
}

export async function chargerEcheancesApi(filters: DueDateFilters = {}): Promise<Echeance[]> {
  const echeances: Echeance[] = [];
  for (let page = 1; ; page += 1) {
    const batch = await apiRequest(
      `/echeances?${buildQuery(filters, page)}`,
      (payload) => {
        if (!isRecord(payload) || !Array.isArray(payload.data)) {
          throw new Error('Réponse de liste des échéances API invalide.');
        }
        return payload.data.map(decodeDueDate);
      },
    );
    if (!batch) throw new Error('Aucune liste d’échéances reçue.');
    echeances.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return echeances;
}
