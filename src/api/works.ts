import type { StatutTravaux, Travaux } from '@/types';
import { apiRequest } from './client';

const STATUTS: StatutTravaux[] = ['EN_COURS', 'TERMINE'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodeTravaux(value: unknown): Travaux {
  if (
    !isRecord(value)
    || typeof value.description !== 'string'
    || typeof value.date !== 'string'
    || !STATUTS.includes(value.statut as StatutTravaux)
  ) {
    throw new Error('Données de travaux API invalides.');
  }
  return {
    id: integer(value.id, 'id travaux'),
    logementId: integer(value.logementId, 'id logement'),
    proprieteId: integer(value.proprieteId, 'id propriété'),
    nature: typeof value.nature === 'string' ? value.nature : undefined,
    description: value.description,
    montant: integer(value.montant, 'montant'),
    date: value.date.slice(0, 10),
    statut: value.statut as StatutTravaux,
    estRemiseEnEtat: value.estRemiseEnEtat === true,
    bailId: value.bailId == null ? undefined : integer(value.bailId, 'id bail'),
    accordProprietaire: value.accordProprietaire === true,
    justificatifs: Array.isArray(value.justificatifs)
      ? value.justificatifs.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function decodeEnveloppe(payload: unknown): Travaux {
  if (!isRecord(payload) || !('data' in payload)) {
    throw new Error('Réponse de travaux API invalide.');
  }
  return decodeTravaux(payload.data);
}

export interface TravauxFiltres {
  proprieteId?: number;
  logementId?: number;
}

export async function chargerTravauxApi(filtres: TravauxFiltres = {}): Promise<Travaux[]> {
  const params = new URLSearchParams({ page: '1', pageSize: '100' });
  if (filtres.proprieteId !== undefined) params.set('proprieteId', String(filtres.proprieteId));
  if (filtres.logementId !== undefined) params.set('logementId', String(filtres.logementId));
  const travaux = await apiRequest(
    `/works?${params.toString()}`,
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.data)) {
        throw new Error('Réponse de liste des travaux API invalide.');
      }
      return payload.data.map(decodeTravaux);
    },
  );
  if (!travaux) throw new Error('Aucune liste de travaux reçue.');
  return travaux;
}

function versContrat(data: Omit<Travaux, 'id'>): Record<string, unknown> {
  return {
    logementId: data.logementId,
    proprieteId: data.proprieteId,
    nature: data.nature,
    description: data.description,
    montant: Math.round(data.montant),
    date: data.date,
    statut: data.statut,
    estRemiseEnEtat: data.estRemiseEnEtat,
    bailId: data.bailId,
    accordProprietaire: data.accordProprietaire,
    justificatifs: data.justificatifs ?? [],
  };
}

export async function creerTravauxApi(data: Omit<Travaux, 'id'>): Promise<Travaux> {
  const travaux = await apiRequest(
    '/works',
    decodeEnveloppe,
    { method: 'POST', body: JSON.stringify(versContrat(data)) },
  );
  if (!travaux) throw new Error('Aucun travaux retourné après création.');
  return travaux;
}

export async function modifierTravauxApi(
  id: number,
  data: Omit<Travaux, 'id'>,
): Promise<Travaux> {
  const travaux = await apiRequest(
    `/works/${id}`,
    decodeEnveloppe,
    { method: 'PUT', body: JSON.stringify(versContrat(data)) },
  );
  if (!travaux) throw new Error('Aucun travaux retourné après modification.');
  return travaux;
}
