import type { Locataire } from '@/types';
import { apiRequest } from './client';

type TenantRow = Record<string, unknown> & {
  id: unknown;
  code: string;
  name: string;
  first_name: string;
  phone: string;
  identity_type: string;
  identity_number: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function dbInteger(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error('Identifiant locataire API invalide.');
  return parsed;
}

function decodeTenant(value: unknown): Locataire {
  if (
    !isRecord(value)
    || !Number.isSafeInteger(Number(value.id))
    || typeof value.code !== 'string'
    || typeof value.name !== 'string'
    || typeof value.first_name !== 'string'
    || typeof value.phone !== 'string'
    || !['CNI', 'Passeport', 'Attestation'].includes(String(value.identity_type))
    || typeof value.identity_number !== 'string'
  ) {
    throw new Error('Données locataire API invalides.');
  }
  const row = value as TenantRow;
  return {
    id: dbInteger(row.id),
    code: row.code,
    nom: row.name,
    prenom: row.first_name,
    telephone: row.phone,
    telephoneSecondaire: typeof row.secondary_phone === 'string' ? row.secondary_phone : undefined,
    typeIdentite: row.identity_type,
    numeroIdentite: row.identity_number,
    dateExpirationPiece: typeof row.identity_expiration === 'string' ? row.identity_expiration.slice(0, 10) : undefined,
    dateDelivrancePiece: typeof row.identity_issue_date === 'string' ? row.identity_issue_date.slice(0, 10) : undefined,
    profession: typeof row.profession === 'string' ? row.profession : undefined,
    dateCreation: typeof row.created_at === 'string' ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
  };
}

function decodeTenantList(payload: unknown): Locataire[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Réponse de la liste des locataires API invalide.');
  }
  return payload.data.map(decodeTenant);
}

export async function chargerLocatairesApi(): Promise<Locataire[]> {
  const data = await apiRequest('/tenants?page=1&limit=100', decodeTenantList);
  if (!data) throw new Error('Aucune réponse de la liste des locataires API.');
  return data;
}

export async function creerLocataireApi(
  input: Omit<Locataire, 'id' | 'code' | 'dateCreation'>,
): Promise<Locataire> {
  const data = await apiRequest(
    '/tenants',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de création du locataire API invalide.');
      }
      return decodeTenant(payload.data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        name: input.nom,
        firstName: input.prenom,
        phone: input.telephone,
        secondaryPhone: input.telephoneSecondaire,
        identityType: input.typeIdentite,
        identityNumber: input.numeroIdentite,
        identityExpiration: input.dateExpirationPiece,
        identityIssueDate: input.dateDelivrancePiece,
        profession: input.profession,
      }),
    },
  );
  if (!data) throw new Error('Aucune réponse de création du locataire API.');
  return data;
}
