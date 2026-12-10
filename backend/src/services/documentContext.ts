import type { DatabaseClient, DatabasePool } from '../db/pool.js';
import { ApiError } from '../http/errors.js';
import { canAccess, withinPropertyScope, type AuthContext } from '../security/auth.js';
import type { DocumentBranding } from './documentBranding.js';
import { numberToFrenchWords } from './numberToWords.js';

export type DocumentTargetKind = 'bail' | 'mandat' | 'propriete' | 'proprietaire' | 'locataire';
export type DocumentTemplateTarget = 'BAIL' | 'MANDAT' | 'DOCUMENT';

export interface ResolvedDocumentTarget {
  kind: DocumentTargetKind;
  id: number;
  column: 'lease_id' | 'mandate_id' | 'property_id' | 'owner_id' | 'tenant_id';
  module: 'LOCATAIRES' | 'LOGEMENTS' | 'PROPRIETAIRES';
  propertyIds: number[];
  templateTarget: DocumentTemplateTarget;
}

interface BailRow {
  lease_id: number;
  property_id: number;
  start_date: Date | string;
  end_date: Date | string | null;
  agreed_rent: number;
  deposit_months: number;
  deposit_amount: number;
  advance_months: number;
  advance_amount: number;
  entry_fee: number;
  lease_status: string;
  tenant_first_name: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_profession: string | null;
  tenant_identity_type: string;
  tenant_identity_number: string;
  tenant_created_at: Date | string;
  unit_code: string;
  unit_designation: string;
  unit_type: string;
  property_code: string;
  property_name: string;
  property_address: string;
  property_locality: string;
  owner_first_name: string | null;
  owner_name: string;
  owner_phone: string;
  owner_address: string | null;
  deposit_paid: number | null;
  deposit_paid_on: Date | string | null;
}

interface MandateRow {
  mandate_id: number;
  property_id: number;
  start_date: Date | string;
  end_date: Date | string;
  duration_months: number;
  commission_percent: number;
  active: boolean;
  property_code: string;
  property_name: string;
  property_address: string;
  property_locality: string;
  owner_first_name: string | null;
  owner_name: string;
  owner_phone: string;
  owner_address: string | null;
}

interface PropertyRow {
  property_id: number;
  property_code: string;
  property_name: string;
  property_address: string;
  property_locality: string;
  owner_first_name: string | null;
  owner_name: string;
  owner_phone: string;
  owner_address: string | null;
}

interface OwnerRow {
  owner_id: number;
  owner_first_name: string | null;
  owner_name: string;
  owner_phone: string;
  owner_address: string | null;
}

interface TenantRow {
  tenant_id: number;
  tenant_first_name: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_profession: string | null;
  tenant_identity_type: string;
  tenant_identity_number: string;
  tenant_created_at: Date | string;
}

interface DueRow {
  month: number;
  year: number;
  due_date: Date | string;
  amount: number;
  paid_amount: number;
  remaining: number;
}

export interface DocumentFillData {
  values: Record<string, string>;
  dueRows: DueRow[];
}

const TARGET_COLUMNS: Record<DocumentTargetKind, ResolvedDocumentTarget['column']> = {
  bail: 'lease_id',
  mandat: 'mandate_id',
  propriete: 'property_id',
  proprietaire: 'owner_id',
  locataire: 'tenant_id',
};

const TARGET_TEMPLATE: Record<DocumentTargetKind, DocumentTemplateTarget> = {
  bail: 'BAIL',
  mandat: 'MANDAT',
  propriete: 'DOCUMENT',
  proprietaire: 'DOCUMENT',
  locataire: 'DOCUMENT',
};

function number(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDate(value: unknown): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

function formatMoney(value: unknown): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(number(value));
}

function today(): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
}

async function resolveBail(client: DatabaseClient | DatabasePool, id: number): Promise<ResolvedDocumentTarget> {
  const { rows } = await client.query<{ property_id: number }>(
    `SELECT u.property_id FROM leases l
     JOIN units u ON u.id = l.unit_id
     WHERE l.id = $1`,
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
  return {
    kind: 'bail',
    id,
    column: TARGET_COLUMNS.bail,
    module: 'LOCATAIRES',
    propertyIds: [rows[0].property_id],
    templateTarget: TARGET_TEMPLATE.bail,
  };
}

async function resolveMandate(client: DatabaseClient | DatabasePool, id: number): Promise<ResolvedDocumentTarget> {
  const { rows } = await client.query<{ property_id: number }>(
    'SELECT property_id FROM mandates WHERE id = $1',
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Mandat introuvable.');
  return {
    kind: 'mandat',
    id,
    column: TARGET_COLUMNS.mandat,
    module: 'PROPRIETAIRES',
    propertyIds: [rows[0].property_id],
    templateTarget: TARGET_TEMPLATE.mandat,
  };
}

async function resolveProperty(client: DatabaseClient | DatabasePool, id: number): Promise<ResolvedDocumentTarget> {
  const { rows } = await client.query<{ id: number }>('SELECT id FROM properties WHERE id = $1', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
  return {
    kind: 'propriete',
    id,
    column: TARGET_COLUMNS.propriete,
    module: 'LOGEMENTS',
    propertyIds: [id],
    templateTarget: TARGET_TEMPLATE.propriete,
  };
}

async function resolveOwner(client: DatabaseClient | DatabasePool, id: number): Promise<ResolvedDocumentTarget> {
  const { rows } = await client.query<{ id: number }>('SELECT id FROM property_owners WHERE id = $1', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Propriétaire introuvable.');
  const properties = await client.query<{ id: number }>('SELECT id FROM properties WHERE owner_id = $1', [id]);
  return {
    kind: 'proprietaire',
    id,
    column: TARGET_COLUMNS.proprietaire,
    module: 'PROPRIETAIRES',
    propertyIds: properties.rows.map((row) => row.id),
    templateTarget: TARGET_TEMPLATE.proprietaire,
  };
}

async function resolveTenant(client: DatabaseClient | DatabasePool, id: number): Promise<ResolvedDocumentTarget> {
  const { rows } = await client.query<{ id: number }>('SELECT id FROM tenants WHERE id = $1', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');
  const properties = await client.query<{ property_id: number }>(
    `SELECT DISTINCT u.property_id FROM leases l
     JOIN units u ON u.id = l.unit_id
     WHERE l.tenant_id = $1`,
    [id],
  );
  return {
    kind: 'locataire',
    id,
    column: TARGET_COLUMNS.locataire,
    module: 'LOCATAIRES',
    propertyIds: properties.rows.map((row) => row.property_id),
    templateTarget: TARGET_TEMPLATE.locataire,
  };
}

export async function resolveDocumentTarget(
  client: DatabaseClient | DatabasePool,
  kind: DocumentTargetKind,
  id: number,
): Promise<ResolvedDocumentTarget> {
  if (kind === 'bail') return resolveBail(client, id);
  if (kind === 'mandat') return resolveMandate(client, id);
  if (kind === 'propriete') return resolveProperty(client, id);
  if (kind === 'proprietaire') return resolveOwner(client, id);
  return resolveTenant(client, id);
}

export function assertDocumentPermission(
  auth: AuthContext,
  target: ResolvedDocumentTarget,
  level: 'LECTURE' | 'MODIFICATION',
): void {
  if (!canAccess(auth, target.module, level)) {
    throw new ApiError(403, 'FORBIDDEN', `Droit ${target.module}:${level} requis.`);
  }
}

export function assertDocumentScope(auth: AuthContext, target: ResolvedDocumentTarget): void {
  if (auth.allowedPropertyIds.length === 0) return;
  if (target.propertyIds.some((propertyId) => withinPropertyScope(auth, propertyId))) return;
  throw new ApiError(403, 'FORBIDDEN', 'Ce document est hors de votre périmètre.');
}

export function targetKindFromAliases(source: Record<string, unknown>): { kind: DocumentTargetKind; id: number } {
  const aliases: Record<string, DocumentTargetKind> = {
    bailId: 'bail',
    bail: 'bail',
    leaseId: 'bail',
    mandatId: 'mandat',
    mandat: 'mandat',
    mandateId: 'mandat',
    proprieteId: 'propriete',
    propriete: 'propriete',
    propertyId: 'propriete',
    proprietaireId: 'proprietaire',
    proprietaire: 'proprietaire',
    ownerId: 'proprietaire',
    locataireId: 'locataire',
    locataire: 'locataire',
    tenantId: 'locataire',
  };
  const found: Array<{ kind: DocumentTargetKind; id: number }> = [];
  for (const [key, kind] of Object.entries(aliases)) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new ApiError(422, 'DOCUMENT_TARGET_INVALID', 'Identifiant de rattachement invalide.');
    }
    if (!found.some((item) => item.kind === kind && item.id === id)) found.push({ kind, id });
  }
  if (found.length !== 1) {
    throw new ApiError(
      422,
      'DOCUMENT_TARGET_REQUIRED',
      'Rattachez le document à un seul bail, mandat, propriété, propriétaire ou locataire.',
    );
  }
  return found[0];
}

function baseValues(branding: DocumentBranding): Record<string, string> {
  return {
    agenceNom: branding.nomAgence,
    agenceAdresse: branding.adresseAgence,
    agenceVille: branding.ville,
    agenceTelephone: branding.telephone,
    agenceEmail: branding.email,
    agenceCC: branding.cc,
    agenceRCCM: branding.rccm,
    dateDuJour: today(),
    dateReference: today(),
  };
}

async function bailValues(pool: DatabasePool, target: ResolvedDocumentTarget, branding: DocumentBranding): Promise<DocumentFillData> {
  const { rows } = await pool.query<BailRow>(
    `SELECT l.id AS lease_id, u.property_id, l.start_date, l.end_date,
            l.agreed_rent, l.deposit_months, l.deposit_amount,
            l.advance_months, l.advance_amount, l.entry_fee, l.status AS lease_status,
            t.first_name AS tenant_first_name, t.name AS tenant_name, t.phone AS tenant_phone,
            t.profession AS tenant_profession, t.identity_type AS tenant_identity_type,
            t.identity_number AS tenant_identity_number, t.created_at AS tenant_created_at,
            u.code AS unit_code, u.designation AS unit_designation, u.unit_type AS unit_type,
            p.code AS property_code, p.name AS property_name, p.address AS property_address,
            p.locality AS property_locality,
            o.first_name AS owner_first_name, o.name AS owner_name, o.phone AS owner_phone,
            o.address AS owner_address,
            d.amount_paid AS deposit_paid, d.paid_on AS deposit_paid_on
     FROM leases l
     JOIN tenants t ON t.id = l.tenant_id
     JOIN units u ON u.id = l.unit_id
     JOIN properties p ON p.id = u.property_id
     JOIN property_owners o ON o.id = p.owner_id
     LEFT JOIN deposits d ON d.lease_id = l.id
     WHERE l.id = $1`,
    [target.id],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
  const due = await pool.query<DueRow>(
    `SELECT month, year, due_date, amount, paid_amount, amount - paid_amount AS remaining
     FROM due_dates
     WHERE lease_id = $1 AND amount > paid_amount
     ORDER BY due_date ASC, id ASC`,
    [target.id],
  );
  const totalDue = due.rows.reduce((sum, item) => sum + number(item.remaining), 0);
  return {
    values: {
      ...baseValues(branding),
      referenceDocument: `REL-${new Date().getFullYear()}-${String(target.id).padStart(4, '0')}`,
      locatairePrenom: row.tenant_first_name,
      locataireNom: row.tenant_name,
      locataireTelephone: row.tenant_phone,
      locataireProfession: row.tenant_profession ?? '',
      locataireTypePiece: row.tenant_identity_type,
      locataireNumeroPiece: row.tenant_identity_number,
      locataireDateNaissance: '',
      locataireAdresse: '',
      proprietairePrenom: row.owner_first_name ?? '',
      proprietaireNom: row.owner_name,
      proprietaireTelephone: row.owner_phone,
      proprietaireAdresse: row.owner_address ?? '',
      proprieteCode: row.property_code,
      proprieteNom: row.property_name,
      proprieteAdresse: row.property_address,
      proprieteVille: row.property_locality,
      uniteCode: row.unit_code,
      uniteDesignation: row.unit_designation,
      uniteType: row.unit_type,
      bailDateDebut: formatDate(row.start_date),
      bailDateFin: formatDate(row.end_date),
      bailStatut: row.lease_status,
      loyerMensuel: formatMoney(row.agreed_rent),
      loyerMensuelLettres: numberToFrenchWords(number(row.agreed_rent)),
      cautionMois: String(row.deposit_months),
      cautionMontant: formatMoney(row.deposit_amount || row.deposit_paid),
      cautionMontantLettres: numberToFrenchWords(number(row.deposit_amount || row.deposit_paid)),
      avanceMois: String(row.advance_months),
      avanceMontant: formatMoney(row.advance_amount),
      fraisEntree: formatMoney(row.entry_fee),
      fraisEntreeLettres: numberToFrenchWords(number(row.entry_fee)),
      montantTotalDu: formatMoney(totalDue),
      montantTotalDuLettres: numberToFrenchWords(totalDue),
      nombreEcheancesRetard: String(due.rows.length),
      tableauImpayes: dueTable(due.rows),
      dateEffetAvenant: formatDate(row.start_date),
    },
    dueRows: due.rows,
  };
}

async function mandateValues(pool: DatabasePool, target: ResolvedDocumentTarget, branding: DocumentBranding): Promise<DocumentFillData> {
  const { rows } = await pool.query<MandateRow>(
    `SELECT m.id AS mandate_id, m.start_date, m.end_date, m.duration_months,
            m.commission_percent, m.active, p.code AS property_code, p.name AS property_name,
            p.address AS property_address, p.locality AS property_locality,
            o.first_name AS owner_first_name, o.name AS owner_name,
            o.phone AS owner_phone, o.address AS owner_address
     FROM mandates m
     JOIN properties p ON p.id = m.property_id
     JOIN property_owners o ON o.id = m.owner_id
     WHERE m.id = $1`,
    [target.id],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Mandat introuvable.');
  return {
    values: {
      ...baseValues(branding),
      proprietairePrenom: row.owner_first_name ?? '',
      proprietaireNom: row.owner_name,
      proprietaireTelephone: row.owner_phone,
      proprietaireAdresse: row.owner_address ?? '',
      proprieteCode: row.property_code,
      proprieteNom: row.property_name,
      proprieteAdresse: row.property_address,
      proprieteVille: row.property_locality,
      mandatDateDebut: formatDate(row.start_date),
      mandatDateFin: formatDate(row.end_date),
      mandatDureeMois: String(row.duration_months),
      mandatCommission: String(row.commission_percent),
      mandatStatut: row.active ? 'ACTIF' : 'TERMINE',
    },
    dueRows: [],
  };
}

async function propertyValues(pool: DatabasePool, target: ResolvedDocumentTarget, branding: DocumentBranding): Promise<DocumentFillData> {
  const { rows } = await pool.query<PropertyRow>(
    `SELECT p.id AS property_id, p.code AS property_code, p.name AS property_name,
            p.address AS property_address, p.locality AS property_locality,
            o.first_name AS owner_first_name, o.name AS owner_name,
            o.phone AS owner_phone, o.address AS owner_address
     FROM properties p
     JOIN property_owners o ON o.id = p.owner_id
     WHERE p.id = $1`,
    [target.id],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
  return {
    values: {
      ...baseValues(branding),
      proprietairePrenom: row.owner_first_name ?? '',
      proprietaireNom: row.owner_name,
      proprietaireTelephone: row.owner_phone,
      proprietaireAdresse: row.owner_address ?? '',
      proprieteCode: row.property_code,
      proprieteNom: row.property_name,
      proprieteAdresse: row.property_address,
      proprieteVille: row.property_locality,
    },
    dueRows: [],
  };
}

async function ownerValues(pool: DatabasePool, target: ResolvedDocumentTarget, branding: DocumentBranding): Promise<DocumentFillData> {
  const { rows } = await pool.query<OwnerRow>(
    `SELECT id AS owner_id, first_name AS owner_first_name, name AS owner_name,
            phone AS owner_phone, address AS owner_address
     FROM property_owners WHERE id = $1`,
    [target.id],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Propriétaire introuvable.');
  return {
    values: {
      ...baseValues(branding),
      proprietairePrenom: row.owner_first_name ?? '',
      proprietaireNom: row.owner_name,
      proprietaireTelephone: row.owner_phone,
      proprietaireAdresse: row.owner_address ?? '',
    },
    dueRows: [],
  };
}

async function tenantValues(pool: DatabasePool, target: ResolvedDocumentTarget, branding: DocumentBranding): Promise<DocumentFillData> {
  const { rows } = await pool.query<TenantRow>(
    `SELECT id AS tenant_id, first_name AS tenant_first_name, name AS tenant_name,
            phone AS tenant_phone, profession AS tenant_profession,
            identity_type AS tenant_identity_type, identity_number AS tenant_identity_number,
            created_at AS tenant_created_at
     FROM tenants WHERE id = $1`,
    [target.id],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');
  return {
    values: {
      ...baseValues(branding),
      locatairePrenom: row.tenant_first_name,
      locataireNom: row.tenant_name,
      locataireTelephone: row.tenant_phone,
      locataireProfession: row.tenant_profession ?? '',
      locataireTypePiece: row.tenant_identity_type,
      locataireNumeroPiece: row.tenant_identity_number,
    },
    dueRows: [],
  };
}

function dueTable(rows: DueRow[]): string {
  if (rows.length === 0) {
    return '<p>Aucune échéance impayée enregistrée à ce jour.</p>';
  }
  const body = rows.map((row) => (
    `<tr><td>${row.month}/${row.year}</td><td>${formatDate(row.due_date)}</td>`
    + `<td>${formatMoney(row.amount)} FCFA</td><td>${formatMoney(row.remaining)} FCFA</td></tr>`
  )).join('');
  return `<table><thead><tr><th>Période</th><th>Date limite</th><th>Montant</th><th>Reste dû</th></tr></thead><tbody>${body}</tbody></table>`;
}

export async function buildDocumentValues(
  pool: DatabasePool,
  target: ResolvedDocumentTarget,
  branding: DocumentBranding,
): Promise<DocumentFillData> {
  if (target.kind === 'bail') return bailValues(pool, target, branding);
  if (target.kind === 'mandat') return mandateValues(pool, target, branding);
  if (target.kind === 'propriete') return propertyValues(pool, target, branding);
  if (target.kind === 'proprietaire') return ownerValues(pool, target, branding);
  return tenantValues(pool, target, branding);
}

export function fillDocumentTemplate(templateHtml: string, values: Record<string, string>): string {
  return templateHtml.replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (match, key: string) => values[key] ?? match);
}
