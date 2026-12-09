import type { Bail, StatutBail } from '@/types';
import { apiRequest } from './client';

type LeaseRow = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${field}.`);
  return parsed;
}

function decodeLease(value: unknown): Bail {
  if (
    !isRecord(value)
    || !Number.isSafeInteger(Number(value.id))
    || !Number.isSafeInteger(Number(value.tenant_id))
    || !Number.isSafeInteger(Number(value.unit_id))
    || typeof value.start_date !== 'string'
    || !['ACTIF', 'TERMINE'].includes(String(value.status))
  ) {
    throw new Error('Données de bail API invalides.');
  }
  const row = value as LeaseRow;
  return {
    id: integer(row.id, 'id bail'),
    locataireId: integer(row.tenant_id, 'id locataire'),
    logementId: integer(row.unit_id, 'id logement'),
    dateEntree: String(row.start_date).slice(0, 10),
    dateSortie: typeof row.end_date === 'string' ? row.end_date.slice(0, 10) : undefined,
    loyerConvenu: integer(row.agreed_rent, 'loyer convenu'),
    moisCaution: integer(row.deposit_months, 'mois de caution'),
    montantCaution: integer(row.deposit_amount, 'montant de caution'),
    moisAvance: integer(row.advance_months, 'mois d’avance'),
    montantAvance: integer(row.advance_amount, 'montant d’avance'),
    fraisEntree: integer(row.entry_fee, 'frais d’entrée'),
    statut: row.status as StatutBail,
    dateCreation: typeof row.created_at === 'string'
      ? row.created_at.slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  };
}

function decodeList(payload: unknown): Bail[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Réponse de la liste des baux API invalide.');
  }
  return payload.data.map(decodeLease);
}

export async function chargerBauxApi(): Promise<Bail[]> {
  const data = await apiRequest('/leases?page=1&limit=100', decodeList);
  if (!data) throw new Error('Aucune réponse de la liste des baux API.');
  return data;
}

export async function creerBailApi(
  input: Omit<Bail, 'id' | 'statut' | 'dateCreation'>,
): Promise<Bail> {
  const data = await apiRequest(
    '/leases',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de création du bail API invalide.');
      }
      return decodeLease(payload.data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.locataireId,
        unitId: input.logementId,
        startDate: input.dateEntree,
        endDate: input.dateSortie,
        agreedRent: input.loyerConvenu,
        depositMonths: input.moisCaution,
        depositAmount: input.montantCaution,
        advanceMonths: input.moisAvance,
        advanceAmount: input.montantAvance,
        entryFee: input.fraisEntree,
      }),
    },
  );
  if (!data) throw new Error('Aucune réponse de création du bail API.');
  return data;
}

export async function renouvelerBailApi(id: number, dateSortie: string): Promise<void> {
  await apiRequest(`/leases/${id}/renew`, () => undefined, {
    method: 'POST',
    body: JSON.stringify({ endDate: dateSortie }),
  });
}

export interface RevisionLoyer {
  id: number;
  bailId: number;
  ancienLoyer: number;
  nouveauLoyer: number;
  dateEffet: string;
  motif: string;
  utilisateurId: number;
  dateCreation: string;
}

function decodeRevision(value: unknown): RevisionLoyer {
  if (
    !isRecord(value)
    || typeof value.dateEffet !== 'string'
    || typeof value.motif !== 'string'
  ) {
    throw new Error('Données de révision de loyer API invalides.');
  }
  return {
    id: integer(value.id, 'id révision'),
    bailId: integer(value.bailId, 'id bail'),
    ancienLoyer: integer(value.ancienLoyer, 'ancien loyer'),
    nouveauLoyer: integer(value.nouveauLoyer, 'nouveau loyer'),
    dateEffet: value.dateEffet.slice(0, 10),
    motif: value.motif,
    utilisateurId: integer(value.utilisateurId, 'id utilisateur'),
    dateCreation: String(value.dateCreation ?? ''),
  };
}

export async function reviserLoyerApi(
  id: number,
  input: { nouveauLoyer: number; dateEffet: string; motif: string },
): Promise<RevisionLoyer> {
  const revision = await apiRequest(
    `/leases/${id}/revision`,
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de révision de loyer API invalide.');
      }
      return decodeRevision(payload.data);
    },
    { method: 'POST', body: JSON.stringify(input) },
  );
  if (!revision) throw new Error('Aucune révision de loyer retournée.');
  return revision;
}

export async function cloturerBailApi(id: number, dateSortie?: string): Promise<void> {
  await apiRequest(`/leases/${id}/close`, () => undefined, {
    method: 'POST',
    body: JSON.stringify(dateSortie ? { endDate: dateSortie } : {}),
  });
}
