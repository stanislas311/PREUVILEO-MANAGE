import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseClient, DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  requireAuth,
  requirePasswordChange,
  requirePermission,
  withinPropertyScope,
} from '../security/auth.js';
import { assignUnit, releaseUnit } from '../services/unitLifecycle.js';

const PageSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});
const DueDateQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  leaseId: z.coerce.number().int().positive().optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
});
const OwnerSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().max(160).optional(),
  phone: z.string().trim().min(1).max(40),
  secondaryPhone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
  paymentDetails: z.string().trim().max(500).optional(),
  isRamiaGroup: z.boolean().default(false),
});
const PropertySchema = z.object({
  code: z.string().trim().min(1).max(40),
  ownerId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(500),
  locality: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  units: z.array(z.object({
    code: z.string().trim().min(1).max(40).optional(),
    designation: z.string().trim().min(1).max(120),
    unitType: z.string().trim().min(1).max(80),
    monthlyRent: z.number().int().nonnegative(),
    description: z.string().trim().max(2000).optional(),
    status: z.enum(['OCCUPE', 'VACANT', 'EN_TRAVAUX']).default('VACANT'),
  })).default([]),
});
const UnitSchema = z.object({
  code: z.string().trim().min(1).max(40),
  propertyId: z.coerce.number().int().positive(),
  designation: z.string().trim().min(1).max(120),
  unitType: z.string().trim().min(1).max(80),
  monthlyRent: z.number().int().nonnegative(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(['OCCUPE', 'VACANT', 'EN_TRAVAUX']).default('VACANT'),
});
const TenantSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(1).max(40),
  secondaryPhone: z.string().trim().max(40).optional(),
  identityType: z.enum(['CNI', 'Passeport', 'Attestation']),
  identityNumber: z.string().trim().min(1).max(100),
  identityExpiration: z.iso.date().optional(),
  identityIssueDate: z.iso.date().optional(),
  profession: z.string().trim().max(120).optional(),
});
const LeaseSchema = z.object({
  tenantId: z.number().int().positive(),
  unitId: z.number().int().positive(),
  startDate: z.iso.date(),
  endDate: z.iso.date().optional(),
  agreedRent: z.number().int().positive(),
  depositMonths: z.number().int().nonnegative(),
  depositAmount: z.number().int().nonnegative(),
  advanceMonths: z.number().int().nonnegative(),
  advanceAmount: z.number().int().nonnegative(),
  entryFee: z.number().int().nonnegative(),
});
const LeaseRevisionSchema = z.object({
  nouveauLoyer: z.number().int().positive(),
  dateEffet: z.iso.date().refine(
    (value) => value.endsWith('-01'),
    'La date d’effet doit être le premier jour du mois.',
  ),
  motif: z.string().trim().min(1).max(500),
});
const AssignmentTenantSchema = z.object({
  nom: z.string().trim().min(1).max(160),
  prenom: z.string().trim().min(1).max(160),
  telephone: z.string().trim().min(1).max(40),
  telephoneSecondaire: z.string().trim().max(40).optional(),
  typeIdentite: z.enum(['CNI', 'Passeport', 'Attestation']),
  numeroIdentite: z.string().trim().min(1).max(100),
  dateExpirationPiece: z.iso.date().optional(),
  dateDelivrancePiece: z.iso.date().optional(),
  profession: z.string().trim().max(120).optional(),
});
const AssignmentTermsSchema = z.object({
  dateEntree: z.iso.date(),
  dateSortie: z.iso.date().optional(),
  loyerConvenu: z.number().int().positive(),
  moisCaution: z.number().int().nonnegative(),
  montantCaution: z.number().int().nonnegative().optional(),
  moisAvance: z.number().int().nonnegative(),
  montantAvance: z.number().int().nonnegative().optional(),
  fraisEntree: z.number().int().nonnegative().optional(),
});
const EntryFeeSplitSchema = z.object({
  nombreParties: z.union([z.literal(2), z.literal(3)]),
  partDemarcheur: z.number().int().nonnegative(),
  partProprietaire: z.number().int().nonnegative(),
  partEntreprise: z.number().int().nonnegative().optional(),
});
const UnitAssignmentSchema = z.object({
  candidatId: z.number().int().positive().optional(),
  locataireId: z.number().int().positive().optional(),
  nouveauLocataire: AssignmentTenantSchema.optional(),
  bail: AssignmentTermsSchema,
  modeVersementEntree: z.enum(['COMBINE', 'SEPARE']).optional(),
  motifsQuittancesEntree: z.object({
    combinee: z.string().trim().max(500).optional(),
    caution: z.string().trim().max(500).optional(),
    avance: z.string().trim().max(500).optional(),
  }).optional(),
  fraisEntreeSplit: EntryFeeSplitSchema.optional(),
  dureeMoisDefaut: z.number().int().positive().max(120).optional(),
});
const UnitReleaseSchema = z.object({
  dateSortie: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
  loyerDemande: z.number().int().nonnegative().optional(),
  travauxRemiseEnEtat: z.object({
    description: z.string().trim().max(1000).optional(),
    montant: z.number().int().nonnegative(),
    date: z.iso.date().optional(),
    accordProprietaire: z.boolean().optional(),
    justificatifs: z.array(z.string().trim().max(1000)).optional(),
  }).optional(),
  etatDesLieuxSortie: z.object({
    type: z.enum(['ENTREE', 'SORTIE']).optional(),
    date: z.iso.date().optional(),
    observations: z.string().trim().max(4000).optional(),
    photos: z.array(z.string().trim().max(2000)).optional(),
  }).optional(),
});

function withAliases(
  value: unknown,
  aliases: Record<string, string>,
  defaults: Record<string, unknown> = {},
): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...defaults, ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) normalized[target] = record[source];
  }
  return normalized;
}

function withPropertyAliases(value: unknown): unknown {
  const property = withAliases(value, {
    proprietaireId: 'ownerId',
    nom: 'name',
    adresse: 'address',
    localite: 'locality',
    logements: 'units',
  }, { code: `PROP-${randomUUID()}` });
  if (typeof property !== 'object' || property === null || Array.isArray(property)) return property;
  const record = property as Record<string, unknown>;
  if (!Array.isArray(record.units)) return property;
  return {
    ...record,
    units: record.units.map((unit) => withAliases(unit, {
      type: 'unitType',
      loyerMensuel: 'monthlyRent',
      statut: 'status',
    }, { code: `UNIT-${randomUUID()}` })),
  };
}

async function paymentDayFor(client: DatabaseClient): Promise<number> {
  const { rows } = await client.query<{ day: string | null }>(
    `SELECT config->'rules'->>'limitePaiementMensuel' AS day
     FROM app_settings WHERE singleton = TRUE`,
  );
  const day = Number(rows[0]?.day);
  return Number.isInteger(day) && day >= 1 && day <= 28 ? day : 10;
}

function dateOnly(value: unknown): string {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value ?? '').slice(0, 10);
}

async function insertRentDueDates(
  client: DatabaseClient,
  leaseId: number,
  rent: number,
  startDate: string,
  endDate: string,
  paymentDay = 10,
): Promise<void> {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (end < start) throw new ApiError(400, 'INVALID_DATE_RANGE', 'La fin du bail doit suivre son début.');
  const firstMonth = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
  const lastMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1);
  const months = (new Date(lastMonth).getUTCFullYear() - new Date(firstMonth).getUTCFullYear()) * 12
    + new Date(lastMonth).getUTCMonth() - new Date(firstMonth).getUTCMonth() + 1;
  if (months > 120) throw new ApiError(400, 'INVALID_DATE_RANGE', 'La durée du bail ne peut pas dépasser 120 mois.');

  for (let offset = 0; offset < months; offset += 1) {
    const dueMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1));
    const year = dueMonth.getUTCFullYear();
    const month = dueMonth.getUTCMonth() + 1;
    const dueDate = `${year}-${String(month).padStart(2, '0')}-${String(paymentDay).padStart(2, '0')}`;
    await client.query(
      `INSERT INTO due_dates (lease_id, month, year, amount, due_date, status)
       VALUES ($1, $2, $3, $4, $5::date, 'A_ECHOIR')`,
      [leaseId, month, year, rent, dueDate],
    );
  }
}

export function createCoreRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(requireAuth(pool), requirePasswordChange);

  router.get(['/owners', '/proprietaires'], requirePermission('PROPRIETAIRES', 'LECTURE'), async (request, response) => {
    const { page, limit } = PageSchema.parse(request.query);
    const allowedIds = request.auth!.allowedPropertyIds;
    const { rows } = await pool.query(
      `SELECT DISTINCT o.* FROM property_owners o
       LEFT JOIN properties p ON p.owner_id = o.id
       WHERE cardinality($1::bigint[]) = 0 OR p.id = ANY($1::bigint[])
       ORDER BY o.id DESC LIMIT $2 OFFSET $3`,
      [allowedIds, limit, (page - 1) * limit],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.post(['/owners', '/proprietaires'], requirePermission('PROPRIETAIRES', 'MODIFICATION'), async (request, response) => {
    if (request.auth!.allowedPropertyIds.length) {
      throw new ApiError(403, 'FORBIDDEN', 'Un utilisateur limité à des propriétés ne peut pas créer de propriétaire.');
    }
    const owner = OwnerSchema.parse(withAliases(request.body, {
      nom: 'name',
      prenom: 'firstName',
      telephone: 'phone',
      telephoneSecondaire: 'secondaryPhone',
      adresse: 'address',
      coordonneesPaiement: 'paymentDetails',
      estRamiaGroup: 'isRamiaGroup',
    }, { code: `OWN-${randomUUID()}` }));
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO property_owners
         (code, name, first_name, phone, secondary_phone, address, payment_details, is_ramia_group)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [
          owner.code, owner.name, owner.firstName ?? null, owner.phone,
          owner.secondaryPhone ?? null, owner.address ?? null, owner.paymentDetails ?? null,
          owner.isRamiaGroup,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'property_owners', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.get(['/properties', '/proprietes'], requirePermission('LOGEMENTS', 'LECTURE'), async (request, response) => {
    const { page, limit } = PageSchema.parse(request.query);
    const { rows } = await pool.query(
      `SELECT * FROM properties
       WHERE cardinality($1::bigint[]) = 0 OR id = ANY($1::bigint[])
       ORDER BY id DESC LIMIT $2 OFFSET $3`,
      [request.auth!.allowedPropertyIds, limit, (page - 1) * limit],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.post(['/properties', '/proprietes'], requirePermission('LOGEMENTS', 'MODIFICATION'), async (request, response) => {
    if (request.auth!.allowedPropertyIds.length) {
      throw new ApiError(403, 'FORBIDDEN', 'Un utilisateur limité à des propriétés ne peut pas créer de propriété.');
    }
    const property = PropertySchema.parse(withPropertyAliases(request.body));
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO properties (code, owner_id, name, address, locality, description)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [property.code, property.ownerId, property.name, property.address, property.locality, property.description ?? null],
      );
      for (const inputUnit of property.units) {
        const { rows: unitRows } = await client.query(
          `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, description, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [
            inputUnit.code ?? `UNIT-${randomUUID()}`,
            rows[0].id,
            inputUnit.designation,
            inputUnit.unitType,
            inputUnit.monthlyRent,
            inputUnit.description ?? null,
            inputUnit.status,
          ],
        );
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'CREATION',
          'units',
          unitRows[0].id,
        );
      }
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'properties', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.get(['/units', '/logements'], requirePermission('LOGEMENTS', 'LECTURE'), async (request, response) => {
    const { page, limit } = PageSchema.parse(request.query);
    const { rows } = await pool.query(
      `SELECT u.* FROM units u
       WHERE cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[])
       ORDER BY u.id DESC LIMIT $2 OFFSET $3`,
      [request.auth!.allowedPropertyIds, limit, (page - 1) * limit],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.post(['/units', '/logements'], requirePermission('LOGEMENTS', 'MODIFICATION'), async (request, response) => {
    const unit = UnitSchema.parse(withAliases(request.body, {
      proprieteId: 'propertyId',
      type: 'unitType',
      loyerMensuel: 'monthlyRent',
      statut: 'status',
    }, { code: `UNIT-${randomUUID()}` }));
    if (!withinPropertyScope(request.auth!, unit.propertyId)) {
      throw new ApiError(403, 'FORBIDDEN', 'Cette propriété est hors du périmètre autorisé.');
    }
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, description, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [unit.code, unit.propertyId, unit.designation, unit.unitType, unit.monthlyRent, unit.description ?? null, unit.status],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'units', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.get(['/tenants', '/locataires'], requirePermission('LOCATAIRES', 'LECTURE'), async (request, response) => {
    const { page, limit } = PageSchema.parse(request.query);
    const { rows } = await pool.query(
      `SELECT t.* FROM tenants t
       WHERE cardinality($1::bigint[]) = 0 OR EXISTS (
         SELECT 1 FROM leases l JOIN units u ON u.id = l.unit_id
         WHERE l.tenant_id = t.id AND u.property_id = ANY($1::bigint[])
       )
       ORDER BY t.id DESC LIMIT $2 OFFSET $3`,
      [request.auth!.allowedPropertyIds, limit, (page - 1) * limit],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.post(['/tenants', '/locataires'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const tenant = TenantSchema.parse(withAliases(request.body, {
      nom: 'name',
      prenom: 'firstName',
      telephone: 'phone',
      telephoneSecondaire: 'secondaryPhone',
      typeIdentite: 'identityType',
      numeroIdentite: 'identityNumber',
      dateExpirationPiece: 'identityExpiration',
      dateDelivrancePiece: 'identityIssueDate',
    }, { code: `TEN-${randomUUID()}` }));
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO tenants
         (code, name, first_name, phone, secondary_phone, identity_type, identity_number,
          identity_expiration, identity_issue_date, profession)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [
          tenant.code, tenant.name, tenant.firstName, tenant.phone, tenant.secondaryPhone ?? null,
          tenant.identityType, tenant.identityNumber, tenant.identityExpiration ?? null,
          tenant.identityIssueDate ?? null, tenant.profession ?? null,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'tenants', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.get(['/leases', '/baux'], requirePermission('LOCATAIRES', 'LECTURE'), async (request, response) => {
    const { page, limit } = PageSchema.parse(request.query);
    const { rows } = await pool.query(
      `SELECT l.* FROM leases l JOIN units u ON u.id = l.unit_id
       WHERE cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[])
       ORDER BY l.id DESC LIMIT $2 OFFSET $3`,
      [request.auth!.allowedPropertyIds, limit, (page - 1) * limit],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.get(['/due-dates', '/echeances'], requirePermission('PAIEMENTS', 'LECTURE'), async (request, response) => {
    const { page, limit, leaseId, month, year } = DueDateQuerySchema.parse(request.query);
    const { rows } = await pool.query(
      `SELECT d.* FROM due_dates d
       JOIN leases l ON l.id = d.lease_id
       JOIN units u ON u.id = l.unit_id
       WHERE (cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[]))
         AND ($2::bigint IS NULL OR d.lease_id = $2::bigint)
         AND ($3::int IS NULL OR d.month = $3::int)
         AND ($4::int IS NULL OR d.year = $4::int)
       ORDER BY d.due_date, d.id
       LIMIT $5 OFFSET $6`,
      [
        request.auth!.allowedPropertyIds,
        leaseId ?? null,
        month ?? null,
        year ?? null,
        limit,
        (page - 1) * limit,
      ],
    );
    response.json({ data: rows, pagination: { page, limit } });
  });

  router.post(['/leases', '/baux'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const lease = LeaseSchema.parse(withAliases(request.body, {
      locataireId: 'tenantId',
      logementId: 'unitId',
      dateEntree: 'startDate',
      dateSortie: 'endDate',
      loyerConvenu: 'agreedRent',
      moisCaution: 'depositMonths',
      montantCaution: 'depositAmount',
      moisAvance: 'advanceMonths',
      montantAvance: 'advanceAmount',
      fraisEntree: 'entryFee',
    }));
    const result = await withTransaction(pool, async (client) => {
      const unitResult = await client.query<{ id: number; property_id: number; status: string }>(
        'SELECT id, property_id, status FROM units WHERE id = $1 FOR UPDATE',
        [lease.unitId],
      );
      const unit = unitResult.rows[0];
      if (!unit) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
      if (!withinPropertyScope(request.auth!, unit.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
      }
      if (unit.status !== 'VACANT') throw new ApiError(409, 'UNIT_NOT_VACANT', 'Le logement n’est pas vacant.');
      const tenantResult = await client.query('SELECT 1 FROM tenants WHERE id = $1', [lease.tenantId]);
      if (!tenantResult.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');

      const { rows } = await client.query(
        `INSERT INTO leases
         (tenant_id, unit_id, start_date, end_date, agreed_rent, deposit_months,
          deposit_amount, advance_months, advance_amount, entry_fee, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ACTIF') RETURNING *`,
        [
          lease.tenantId, lease.unitId, lease.startDate, lease.endDate, lease.agreedRent,
          lease.depositMonths, lease.depositAmount, lease.advanceMonths, lease.advanceAmount, lease.entryFee,
        ],
      );
      const leaseId = rows[0].id;
      const defaultEndDate = new Date(
        Date.UTC(new Date(`${lease.startDate}T00:00:00.000Z`).getUTCFullYear(),
          new Date(`${lease.startDate}T00:00:00.000Z`).getUTCMonth() + 11, 1),
      ).toISOString().slice(0, 10);
      const paymentDay = await paymentDayFor(client);
      await insertRentDueDates(client, leaseId, lease.agreedRent, lease.startDate, lease.endDate ?? defaultEndDate, paymentDay);
      await client.query('UPDATE units SET status = $1 WHERE id = $2', ['OCCUPE', lease.unitId]);
      await client.query(
        `INSERT INTO deposits (lease_id, amount_paid, paid_on, status)
         VALUES ($1, 0, $2, 'ACTIVE')`,
        [leaseId, lease.startDate],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'leases', leaseId);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.post(['/logements/:id/attribution', '/units/:id/attribution'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const unitId = z.coerce.number().int().positive().parse(request.params.id);
    const raw = request.body as Record<string, unknown>;
    const bail = raw.bail as Record<string, unknown> | undefined;
    const input = UnitAssignmentSchema.parse({
      ...raw,
      modeVersementEntree: raw.modeVersementEntree ?? bail?.modeVersementEntree,
      fraisEntreeSplit: raw.fraisEntreeSplit ?? bail?.fraisEntreeSplit,
    });
    const result = await withTransaction(pool, (client) => assignUnit(client, request.auth!, unitId, input));
    response.status(201).json(result);
  });

  router.post(['/logements/:id/liberation', '/units/:id/liberation'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const unitId = z.coerce.number().int().positive().parse(request.params.id);
    const input = UnitReleaseSchema.parse(request.body);
    const result = await withTransaction(pool, (client) => releaseUnit(client, request.auth!, {
      ...input,
      dateSortie: input.dateSortie ?? input.endDate,
      unitId,
    }));
    response.json(result);
  });

  router.post(['/leases/:id/renew', '/baux/:id/renouvellement'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const leaseId = z.coerce.number().int().positive().parse(request.params.id);
    const { endDate } = z.object({ endDate: z.iso.date() }).parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{
        id: number;
        unit_id: number;
        property_id: number;
        agreed_rent: number;
        start_date: string;
        end_date: string | null;
        status: string;
      }>(
        `SELECT l.*, u.property_id FROM leases l JOIN units u ON u.id = l.unit_id
         WHERE l.id = $1 FOR UPDATE OF l`,
        [leaseId],
      );
      const lease = rows[0];
      if (!lease) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
      if (!withinPropertyScope(request.auth!, lease.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce bail est hors du périmètre autorisé.');
      }
      if (lease.status !== 'ACTIF') throw new ApiError(409, 'LEASE_NOT_ACTIVE', 'Seul un bail actif peut être renouvelé.');
      const start = lease.end_date
        ? new Date(`${dateOnly(lease.end_date)}T00:00:00.000Z`)
        : new Date(`${dateOnly(lease.start_date)}T00:00:00.000Z`);
      start.setUTCDate(start.getUTCDate() + 1);
      const renewalStart = start.toISOString().slice(0, 10);
      if (endDate <= renewalStart) throw new ApiError(400, 'INVALID_DATE_RANGE', 'La nouvelle échéance doit être postérieure au bail actuel.');
      await client.query('UPDATE leases SET end_date = $1 WHERE id = $2', [endDate, leaseId]);
      const paymentDay = await paymentDayFor(client);
      await insertRentDueDates(client, leaseId, lease.agreed_rent, renewalStart, endDate, paymentDay);
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'RENOUVELLEMENT', 'leases', leaseId, { endDate });
      return { id: leaseId, endDate };
    });
    response.json({ data: result });
  });

  router.post(['/leases/:id/revision', '/baux/:id/revision'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const leaseId = z.coerce.number().int().positive().parse(request.params.id);
    const input = LeaseRevisionSchema.parse(request.body);
    const revision = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{
        id: number;
        property_id: number;
        start_date: string;
        agreed_rent: number;
        status: string;
      }>(
        `SELECT l.id, l.start_date, l.agreed_rent, l.status, u.property_id
         FROM leases l JOIN units u ON u.id = l.unit_id
         WHERE l.id = $1 FOR UPDATE OF l`,
        [leaseId],
      );
      const lease = rows[0];
      if (!lease) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
      if (!withinPropertyScope(request.auth!, lease.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce bail est hors du périmètre autorisé.');
      }
      if (lease.status !== 'ACTIF') throw new ApiError(409, 'LEASE_NOT_ACTIVE', 'Seul un bail actif peut être révisé.');
      if (input.dateEffet < dateOnly(lease.start_date)) {
        throw new ApiError(400, 'INVALID_DATE_RANGE', 'La date d’effet précède le début du bail.');
      }
      const oldRent = Number(lease.agreed_rent);
      await client.query('UPDATE leases SET agreed_rent = $1 WHERE id = $2', [input.nouveauLoyer, leaseId]);
      const { rows: created } = await client.query<{
        id: number;
        lease_id: number;
        old_rent: number;
        new_rent: number;
        effective_date: string;
        reason: string;
        revised_by: number;
        created_at: string | Date;
      }>(
        `INSERT INTO lease_rent_revisions
         (lease_id, old_rent, new_rent, effective_date, reason, revised_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [leaseId, oldRent, input.nouveauLoyer, input.dateEffet, input.motif, request.auth!.userId],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'REVISION',
        'leases',
        leaseId,
        {
          ancienLoyer: oldRent,
          nouveauLoyer: input.nouveauLoyer,
          dateEffet: input.dateEffet,
          motif: input.motif,
        },
      );
      const row = created[0];
      return {
        id: Number(row.id),
        bailId: Number(row.lease_id),
        ancienLoyer: Number(row.old_rent),
        nouveauLoyer: Number(row.new_rent),
        dateEffet: dateOnly(row.effective_date),
        motif: row.reason,
        utilisateurId: Number(row.revised_by),
        dateCreation: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    });
    response.status(201).json({ data: revision });
  });

  router.post(['/leases/:id/close', '/baux/:id/cloture'], requirePermission('LOCATAIRES', 'MODIFICATION'), async (request, response) => {
    const leaseId = z.coerce.number().int().positive().parse(request.params.id);
    const input = UnitReleaseSchema.parse(request.body);
    const result = await withTransaction(pool, (client) => releaseUnit(client, request.auth!, {
      ...input,
      dateSortie: input.dateSortie ?? input.endDate,
      leaseId,
    }));
    response.json(result);
  });

  return router;
}
