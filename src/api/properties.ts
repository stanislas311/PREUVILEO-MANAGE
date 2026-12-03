import type { Logement, Propriete } from '@/types';
import type { NouvelleProprieteInput } from '@/services/propertyService';
import { apiRequest } from './client';

type PropertyRow = Record<string, unknown> & {
  id: number;
  code: string;
  owner_id: number;
  name: string;
  address: string;
  locality: string;
};

type UnitRow = Record<string, unknown> & {
  id: number;
  code: string;
  property_id: number;
  designation: string;
  unit_type: string;
  monthly_rent: number;
  status: Logement['statut'];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function dbInteger(value: unknown, label: string): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${label}.`);
  return parsed;
}

function toProperty(row: PropertyRow, unitCount: number): Propriete {
  return {
    id: dbInteger(row.id, 'id propriété'),
    code: row.code,
    proprietaireId: dbInteger(row.owner_id, 'id propriétaire'),
    nom: row.name,
    adresse: row.address,
    localite: row.locality,
    description: typeof row.description === 'string' ? row.description : undefined,
    etatGeneral: typeof row.general_condition === 'string' ? row.general_condition : undefined,
    notes: typeof row.notes === 'string' ? row.notes : undefined,
    nombreLogements: unitCount,
    archive: row.archived === true,
  };
}

function toUnit(row: UnitRow): Logement {
  return {
    id: dbInteger(row.id, 'id logement'),
    code: row.code,
    proprieteId: dbInteger(row.property_id, 'id propriété du logement'),
    designation: row.designation,
    type: row.unit_type,
    description: typeof row.description === 'string' ? row.description : undefined,
    loyerMensuel: dbInteger(row.monthly_rent, 'loyer mensuel'),
    statut: row.status,
    compteurEau: typeof row.water_meter === 'string' ? row.water_meter : undefined,
    compteurElectricite: typeof row.electricity_meter === 'string' ? row.electricity_meter : undefined,
    dateLiberation: typeof row.release_date === 'string' ? row.release_date.slice(0, 10) : undefined,
    etat: typeof row.condition === 'string' ? row.condition : undefined,
    tauxCommissionSpecifique: typeof row.commission_percent === 'number' ? row.commission_percent : undefined,
    aConfigurer: row.needs_configuration === true,
  };
}

function decodeRows<T>(payload: unknown, mapper: (row: Record<string, unknown>) => T, name: string): T[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(`Réponse API ${name} invalide.`);
  }
  return payload.data.map((row) => {
    if (!isRecord(row)) throw new Error(`Ligne API ${name} invalide.`);
    return mapper(row);
  });
}

function decodeProperty(row: Record<string, unknown>): PropertyRow {
  if (
    !Number.isSafeInteger(Number(row.id))
    || typeof row.code !== 'string'
    || !Number.isSafeInteger(Number(row.owner_id))
    || typeof row.name !== 'string'
    || typeof row.address !== 'string'
    || typeof row.locality !== 'string'
  ) {
    throw new Error('Données de propriété API invalides.');
  }
  return {
    ...row,
    id: dbInteger(row.id, 'id propriété'),
    owner_id: dbInteger(row.owner_id, 'id propriétaire'),
  } as PropertyRow;
}

function decodeUnit(row: Record<string, unknown>): UnitRow {
  if (
    !Number.isSafeInteger(Number(row.id))
    || typeof row.code !== 'string'
    || !Number.isSafeInteger(Number(row.property_id))
    || typeof row.designation !== 'string'
    || typeof row.unit_type !== 'string'
    || !Number.isSafeInteger(Number(row.monthly_rent))
    || !['OCCUPE', 'VACANT', 'EN_TRAVAUX'].includes(String(row.status))
  ) {
    throw new Error('Données de logement API invalides.');
  }
  return {
    ...row,
    id: dbInteger(row.id, 'id logement'),
    property_id: dbInteger(row.property_id, 'id propriété du logement'),
    monthly_rent: dbInteger(row.monthly_rent, 'loyer mensuel'),
  } as UnitRow;
}

export async function chargerProprietesEtLogementsApi(): Promise<{
  proprietes: Propriete[];
  logements: Logement[];
}> {
  const [propertyRows, unitRows] = await Promise.all([
    apiRequest('/properties?page=1&limit=100', (payload) => decodeRows(payload, decodeProperty, 'propriétés')),
    apiRequest('/units?page=1&limit=100', (payload) => decodeRows(payload, decodeUnit, 'logements')),
  ]);
  if (!propertyRows || !unitRows) throw new Error('Réponse incomplète du chargement des propriétés.');
  const logements = unitRows.map(toUnit);
  return {
    proprietes: propertyRows.map((row) => toProperty(
      row,
      logements.filter((unit) => unit.proprieteId === row.id).length,
    )),
    logements,
  };
}

export async function creerProprieteApi(input: NouvelleProprieteInput): Promise<{
  propriete: Propriete;
  logements: Logement[];
}> {
  if (input.logements.some((unit) =>
    unit.compteurEau
    || unit.compteurElectricite
    || unit.etat
    || unit.tauxCommissionSpecifique !== undefined
    || unit.aConfigurer
  )) {
    throw new Error('Compteurs, état, commission spécifique et paramétrage logement ne sont pas encore pris en charge par l’API.');
  }
  const created = await apiRequest(
    '/properties',
    (payload) => {
      if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error('Réponse de création de propriété API invalide.');
      }
      return decodeProperty(payload.data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        code: input.code,
        ownerId: input.proprietaireId,
        name: input.nom,
        address: input.adresse,
        locality: input.localite,
        description: input.description,
        units: input.logements.map((unit) => ({
          code: unit.reference,
          designation: unit.designation || unit.reference,
          unitType: unit.type,
          monthlyRent: unit.loyerMensuel,
          description: undefined,
          status: 'VACANT',
        })),
      }),
    },
  );
  if (!created) throw new Error('Aucune réponse de création de propriété API.');
  const data = await chargerProprietesEtLogementsApi();
  const units = data.logements.filter((unit) => unit.proprieteId === created.id);
  return { propriete: toProperty(created, units.length), logements: units };
}

export async function creerLogementApi(input: Omit<Logement, 'id' | 'code'>): Promise<Logement> {
  if (
    input.compteurEau
    || input.compteurElectricite
    || input.etat
    || input.tauxCommissionSpecifique !== undefined
    || input.aConfigurer
    || input.dateLiberation
  ) {
    throw new Error('Compteurs, état, date de libération, commission spécifique et paramétrage logement ne sont pas encore pris en charge par l’API.');
  }
  const created = await apiRequest(
    '/units',
    (payload) => {
      if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error('Réponse de création de logement API invalide.');
      }
      return toUnit(decodeUnit(payload.data));
    },
    {
      method: 'POST',
      body: JSON.stringify({
        propertyId: input.proprieteId,
        designation: input.designation,
        unitType: input.type,
        monthlyRent: input.loyerMensuel,
        description: input.description,
        status: input.statut,
      }),
    },
  );
  if (!created) throw new Error('Aucune réponse de création de logement API.');
  return created;
}
