import type { Mandat, Proprietaire } from '@/types';
import { apiRequest } from './client';

type ApiOwner = {
  id: number | string;
  code: string;
  name: string;
  first_name: string | null;
  phone: string;
  secondary_phone: string | null;
  address: string | null;
  payment_details: string | null;
  is_ramia_group: boolean;
  created_at?: string;
};

function decodeOwner(payload: unknown): Proprietaire {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('Réponse propriétaire API invalide.');
  }
  const row = payload as ApiOwner;
  if (
    !Number.isSafeInteger(Number(row.id))
    || typeof row.code !== 'string'
    || typeof row.name !== 'string'
    || typeof row.phone !== 'string'
    || typeof row.is_ramia_group !== 'boolean'
  ) {
    throw new Error('Réponse propriétaire API invalide.');
  }
  return {
    id: Number(row.id),
    code: row.code,
    nom: row.name,
    prenom: row.first_name ?? undefined,
    telephone: row.phone,
    telephoneSecondaire: row.secondary_phone ?? undefined,
    adresse: row.address ?? undefined,
    coordonneesPaiement: row.payment_details ?? undefined,
    estRamiaGroup: row.is_ramia_group,
    archive: false,
    dateCreation: row.created_at?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
  };
}

export async function chargerProprietairesApi(): Promise<Proprietaire[]> {
  const response = await apiRequest(
    '/owners?page=1&limit=100',
    (payload) => {
      if (typeof payload !== 'object' || payload === null || !Array.isArray((payload as { data?: unknown }).data)) {
        throw new Error('Réponse de liste des propriétaires API invalide.');
      }
      return (payload as { data: unknown[] }).data.map(decodeOwner);
    },
  );
  if (!response) throw new Error('Aucune réponse de la liste des propriétaires API.');
  return response;
}

export async function creerProprietaireApi(
  input: Omit<Proprietaire, 'id' | 'code' | 'archive' | 'dateCreation'>,
): Promise<Proprietaire> {
  const response = await apiRequest(
    '/owners',
    (payload) => {
      if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
        throw new Error('Réponse de création du propriétaire API invalide.');
      }
      return decodeOwner((payload as { data: unknown }).data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        name: input.nom,
        firstName: input.prenom,
        phone: input.telephone,
        secondaryPhone: input.telephoneSecondaire,
        address: input.adresse,
        paymentDetails: input.coordonneesPaiement,
        isRamiaGroup: input.estRamiaGroup,
      }),
    },
  );
  if (!response) throw new Error('Aucune réponse de création du propriétaire API.');
  return response;
}

function decodeMandat(row: Record<string, unknown>, label: string): Mandat {
  if (
    !Number.isSafeInteger(Number(row.id))
    || !Number.isSafeInteger(Number(row.owner_id))
    || !Number.isSafeInteger(Number(row.property_id))
  ) {
    throw new Error(`Réponse ${label} du mandat API invalide.`);
  }
  return {
    id: Number(row.id),
    proprietaireId: Number(row.owner_id),
    proprieteId: Number(row.property_id),
    dateDebut: String(row.start_date).slice(0, 10),
    dureeMois: Number(row.duration_months),
    dateFin: String(row.end_date).slice(0, 10),
    tauxCommission: Number(row.commission_percent),
    actif: Boolean(row.active ?? true),
  };
}

export async function chargerMandatsApi(): Promise<Mandat[]> {
  const response = await apiRequest(
    '/mandates',
    (payload) => {
      if (typeof payload !== 'object' || payload === null || !Array.isArray((payload as { data?: unknown }).data)) {
        throw new Error('Réponse de liste des mandats API invalide.');
      }
      return (payload as { data: unknown[] }).data.map((row) => {
        if (typeof row !== 'object' || row === null) {
          throw new Error('Réponse de liste des mandats API invalide.');
        }
        return decodeMandat(row as Record<string, unknown>, 'de liste');
      });
    },
  );
  if (!response) throw new Error('Aucune réponse de la liste des mandats API.');
  return response;
}

export async function creerMandatApi(input: Omit<Mandat, 'id' | 'actif'>): Promise<Mandat> {
  if (!Number.isSafeInteger(input.tauxCommission)) {
    throw new Error('L’API accepte uniquement un taux de commission entier.');
  }
  const response = await apiRequest(
    '/mandates',
    (payload) => {
      if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
        throw new Error('Réponse de création du mandat API invalide.');
      }
      const row = (payload as { data: unknown }).data;
      if (typeof row !== 'object' || row === null) {
        throw new Error('Réponse de création du mandat API invalide.');
      }
      return decodeMandat(row as Record<string, unknown>, 'de création');
    },
    {
      method: 'POST',
      body: JSON.stringify({
        ownerId: input.proprietaireId,
        propertyId: input.proprieteId,
        startDate: input.dateDebut,
        durationMonths: input.dureeMois,
        endDate: input.dateFin,
        commissionPercent: input.tauxCommission,
      }),
    },
  );
  if (!response) throw new Error('Aucune réponse de création du mandat API.');
  return response;
}
