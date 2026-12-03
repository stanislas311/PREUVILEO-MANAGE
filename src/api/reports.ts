import { apiRequest } from './client';

export interface SyntheseFinanciereApi {
  loyersEncaisses: number;
  cautionsEncaissees: number;
  versements: number;
  nombreBaux: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

export async function chargerSyntheseFinanciereApi(): Promise<SyntheseFinanciereApi> {
  const summary = await apiRequest(
    '/reports/financial-summary',
    (payload) => {
      if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error('Réponse de synthèse financière API invalide.');
      }
      return {
        loyersEncaisses: integer(payload.data.rent_collected, 'loyers encaissés'),
        cautionsEncaissees: integer(payload.data.deposits_collected, 'cautions encaissées'),
        versements: integer(payload.data.disbursements, 'versements'),
        nombreBaux: integer(payload.data.leases, 'nombre de baux'),
      };
    },
  );
  if (!summary) throw new Error('Aucune synthèse financière reçue.');
  return summary;
}
