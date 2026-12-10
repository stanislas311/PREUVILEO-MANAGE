import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseClient, DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { audit, requireAuth, requireDirectrice, requirePasswordChange, requirePermission, withinPropertyScope } from '../security/auth.js';
import { ensureDisbursements } from '../services/disbursement.js';
import { readSettingsConfig } from '../services/settings.js';
import { assignUnit, type UnitAssignmentInput } from '../services/unitLifecycle.js';

const MonthSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2200),
});
const ArrearsStages = ['RELANCE', 'SOMMATION', 'MISE_EN_DEMEURE', 'HUISSIER', 'ISSUE'] as const;
const ArrearsSchema = z.object({
  leaseId: z.number().int().positive(),
  openedOn: z.iso.date(),
});
const ArrearsUpdateSchema = z.object({
  stage: z.enum(ArrearsStages),
  stageDate: z.iso.date(),
  document: z.string().trim().max(500).optional(),
  comment: z.string().trim().max(2000).optional(),
  issue: z.enum(['REGLEMENT', 'EXPULSION_SANS_RECOUVREMENT', 'POURSUITE_EN_JUSTICE']).optional(),
  issueDate: z.iso.date().optional(),
});
const WorkSchema = z.object({
  unitId: z.number().int().positive(),
  propertyId: z.number().int().positive(),
  description: z.string().trim().min(1).max(2000),
  nature: z.string().trim().max(120).optional(),
  amount: z.number().int().nonnegative(),
  workDate: z.iso.date(),
  status: z.enum(['EN_COURS', 'TERMINE']).default('EN_COURS'),
  isMakeGood: z.boolean().default(false),
  leaseId: z.number().int().positive().optional(),
  ownerApproval: z.boolean().default(false),
  justifications: z.array(z.string().trim().min(1).max(500)).default([]),
});
const WorkQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
  proprieteId: z.coerce.number().int().positive().optional(),
  logementId: z.coerce.number().int().positive().optional(),
});
const WORK_ALIASES: Record<string, string> = {
  logementId: 'unitId',
  proprieteId: 'propertyId',
  montant: 'amount',
  date: 'workDate',
  statut: 'status',
  estRemiseEnEtat: 'isMakeGood',
  bailId: 'leaseId',
  accordProprietaire: 'ownerApproval',
  justificatifs: 'justifications',
};

async function assertOwnerApproval(
  client: DatabaseClient,
  work: z.infer<typeof WorkSchema>,
): Promise<void> {
  if (work.ownerApproval) return;
  const settings = await readSettingsConfig(client);
  const threshold = settings.rules.seuilAccordTravauxFCFA;
  if (threshold > 0 && work.amount < threshold) return;
  throw new ApiError(
    422,
    'OWNER_APPROVAL_REQUIRED',
    threshold > 0
      ? `L'accord du propriétaire est requis pour les travaux à partir de ${threshold} FCFA.`
      : "L'accord du propriétaire est requis pour tous les travaux.",
  );
}
const CandidateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(1).max(40),
  targetUnitId: z.number().int().positive(),
  visitDate: z.iso.date(),
  visitTime: z.string().regex(/^\d{2}:\d{2}$/),
  contactChannel: z.enum(['APPEL', 'WHATSAPP']),
});
const MandateListSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
  proprietaireId: z.coerce.number().int().positive().optional(),
  proprieteId: z.coerce.number().int().positive().optional(),
});
const CandidateListSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
  statutVisite: z.enum(['PLANIFIEE', 'EFFECTUEE', 'ANNULEE', 'ACCEPTEE']).optional(),
  logementViseId: z.coerce.number().int().positive().optional(),
});
const CandidateUpdateSchema = z.object({
  statutVisite: z.enum(['PLANIFIEE', 'EFFECTUEE', 'ANNULEE', 'ACCEPTEE']).optional(),
  dateVisite: z.iso.date().optional(),
  heureVisite: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  commentaire: z.string().trim().max(2000).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), {
  message: 'Au moins une modification est requise.',
});
const VisitFeeSchema = z.object({
  montant: z.number().int().positive(),
  mode: z.enum(['ESPECES', 'MOBILE_MONEY']),
  date: z.iso.date(),
});
const CandidateConversionSchema = z.object({
  bail: z.object({
    dateEntree: z.iso.date(),
    dateSortie: z.iso.date().optional(),
    loyerConvenu: z.number().int().positive(),
    moisCaution: z.number().int().nonnegative(),
    montantCaution: z.number().int().nonnegative().optional(),
    moisAvance: z.number().int().nonnegative(),
    montantAvance: z.number().int().nonnegative().optional(),
    fraisEntree: z.number().int().nonnegative().optional(),
  }),
  modeVersementEntree: z.enum(['COMBINE', 'SEPARE']).optional(),
  motifsQuittancesEntree: z.object({
    combinee: z.string().trim().max(500).optional(),
    caution: z.string().trim().max(500).optional(),
    avance: z.string().trim().max(500).optional(),
  }).optional(),
  fraisEntreeSplit: z.object({
    nombreParties: z.union([z.literal(2), z.literal(3)]),
    partDemarcheur: z.number().int().nonnegative(),
    partProprietaire: z.number().int().nonnegative(),
    partEntreprise: z.number().int().nonnegative().optional(),
  }).optional(),
  dureeMoisDefaut: z.number().int().positive().max(120).optional(),
});
const MandateSchema = z.object({
  ownerId: z.number().int().positive(),
  propertyId: z.number().int().positive(),
  startDate: z.iso.date(),
  durationMonths: z.number().int().positive(),
  endDate: z.iso.date(),
  commissionPercent: z.number().int().min(0).max(100),
});

type Row = Record<string, any>;

function withAliases(value: unknown, aliases: Record<string, string>): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) normalized[target] = record[source];
  }
  return normalized;
}

function ymd(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? '').slice(0, 10);
}

function serializeCandidate(row: Row) {
  return {
    id: Number(row.id),
    nom: row.name,
    prenom: row.first_name,
    telephone: row.phone,
    logementViseId: Number(row.target_unit_id),
    dateVisite: ymd(row.visit_date),
    heureVisite: String(row.visit_time ?? '').slice(0, 5),
    canalContact: row.contact_channel,
    agentId: Number(row.agent_id),
    statutVisite: row.visit_status,
    transformeEnLocataire: row.converted === true,
    locataireId: row.tenant_id == null ? undefined : Number(row.tenant_id),
    enregistreParId: Number(row.created_by),
    dateEnregistrement: ymd(row.created_at),
    encaissementVisiteId: row.visit_payment_id == null ? undefined : Number(row.visit_payment_id),
    logementCode: row.unit_code,
    logementDesignation: row.unit_designation,
    proprieteNom: row.property_name,
  };
}

function serializeWork(row: Row) {
  return {
    id: Number(row.id),
    logementId: Number(row.unit_id),
    proprieteId: Number(row.property_id),
    nature: row.nature ?? undefined,
    description: row.description,
    montant: Number(row.amount),
    date: ymd(row.work_date),
    statut: row.status,
    estRemiseEnEtat: row.is_make_good === true,
    bailId: row.lease_id == null ? undefined : Number(row.lease_id),
    accordProprietaire: row.owner_approval === true,
    justificatifs: Array.isArray(row.justifications) ? row.justifications : [],
  };
}

function serializeVisitPayment(row: Row) {
  return {
    id: Number(row.id),
    candidatId: Number(row.candidate_id),
    montant: Number(row.amount),
    dateEncaissement: ymd(row.paid_on),
    mode: row.mode,
    utilisateurId: Number(row.created_by),
  };
}

export function createOperationsRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(
    [
      '/mandates', '/mandats', '/vacants', '/works', '/travaux', '/arrears', '/impayes',
      '/candidates', '/candidats', '/disbursements', '/versements', '/month-closures',
      '/mois', '/audit', '/journal', '/statements', '/reports', '/rapports', '/settings', '/parametres',
    ],
    requireAuth(pool),
    requirePasswordChange,
  );

  router.post(['/mandates', '/mandats'], requirePermission('PROPRIETAIRES', 'MODIFICATION'), async (request, response) => {
    const mandate = MandateSchema.parse(request.body);
    const created = await withTransaction(pool, async (client) => {
      const property = await client.query<{ owner_id: number }>(
        'SELECT owner_id FROM properties WHERE id = $1 FOR UPDATE',
        [mandate.propertyId],
      );
      if (!property.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
      if (!withinPropertyScope(request.auth!, mandate.propertyId)) {
        throw new ApiError(403, 'FORBIDDEN', 'Cette propriété est hors du périmètre autorisé.');
      }
      if (property.rows[0].owner_id !== mandate.ownerId) {
        throw new ApiError(400, 'OWNER_PROPERTY_MISMATCH', 'Le propriétaire ne correspond pas à la propriété.');
      }
      const { rows } = await client.query(
        `INSERT INTO mandates (owner_id, property_id, start_date, duration_months, end_date, commission_percent)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          mandate.ownerId, mandate.propertyId, mandate.startDate,
          mandate.durationMonths, mandate.endDate, mandate.commissionPercent,
        ],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'mandates',
        rows[0].id,
      );
      return rows[0];
    });
    response.status(201).json({ data: created });
  });

  router.get(['/mandates', '/mandats'], requirePermission('PROPRIETAIRES', 'LECTURE'), async (request, response) => {
    const query = MandateListSchema.parse(request.query);
    const conditions = [
      '(cardinality($1::bigint[]) = 0 OR m.property_id = ANY($1::bigint[]))',
    ];
    const values: unknown[] = [request.auth!.allowedPropertyIds];
    if (query.proprietaireId !== undefined) {
      values.push(query.proprietaireId);
      conditions.push(`m.owner_id = $${values.length}`);
    }
    if (query.proprieteId !== undefined) {
      values.push(query.proprieteId);
      conditions.push(`m.property_id = $${values.length}`);
    }
    const count = await pool.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM mandates m WHERE ${conditions.join(' AND ')}`,
      values,
    );
    const { rows } = await pool.query(
      `SELECT m.* FROM mandates m
       WHERE ${conditions.join(' AND ')}
       ORDER BY m.start_date DESC, m.id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    response.json({
      data: rows,
      page: query.page,
      pageSize: query.pageSize,
      total: count.rows[0]?.total ?? 0,
    });
  });

  router.get('/vacants', requirePermission('VACANTS', 'LECTURE'), async (request, response) => {
    const { rows } = await pool.query(
      `SELECT u.*, p.name AS property_name, p.locality
       FROM units u JOIN properties p ON p.id = u.property_id
       WHERE u.status = 'VACANT'
       AND (cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[]))
       ORDER BY p.name, u.code`,
      [request.auth!.allowedPropertyIds],
    );
    response.json({ data: rows });
  });

  router.get(['/works', '/travaux'], requirePermission('TRAVAUX', 'LECTURE'), async (request, response) => {
    const query = WorkQuerySchema.parse(request.query);
    const conditions = [
      '(cardinality($1::bigint[]) = 0 OR w.property_id = ANY($1::bigint[]))',
    ];
    const values: unknown[] = [request.auth!.allowedPropertyIds];
    if (query.proprieteId !== undefined) {
      values.push(query.proprieteId);
      conditions.push(`w.property_id = $${values.length}`);
    }
    if (query.logementId !== undefined) {
      values.push(query.logementId);
      conditions.push(`w.unit_id = $${values.length}`);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const count = await pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM works w ${where}`,
      values,
    );
    values.push(query.pageSize, (query.page - 1) * query.pageSize);
    const { rows } = await pool.query(
      `SELECT w.* FROM works w ${where}
       ORDER BY w.work_date DESC, w.id DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    response.json({
      page: query.page,
      pageSize: query.pageSize,
      total: Number(count.rows[0]?.total ?? 0),
      data: rows.map(serializeWork),
    });
  });

  router.post(['/works', '/travaux'], requirePermission('TRAVAUX', 'MODIFICATION'), async (request, response) => {
    const work = WorkSchema.parse(withAliases(request.body, WORK_ALIASES));
    const created = await withTransaction(pool, async (client) => {
      const { rows: units } = await client.query<{ property_id: number }>(
        'SELECT property_id FROM units WHERE id = $1',
        [work.unitId],
      );
      const unit = units[0];
      if (!unit) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
      if (!withinPropertyScope(request.auth!, unit.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
      }
      if (work.propertyId !== undefined && work.propertyId !== unit.property_id) {
        throw new ApiError(400, 'PROPERTY_UNIT_MISMATCH', 'La propriété ne correspond pas au logement.');
      }
      if (work.leaseId !== undefined) {
        const { rows: leases } = await client.query<{ unit_id: number }>(
          'SELECT unit_id FROM leases WHERE id = $1',
          [work.leaseId],
        );
        if (!leases[0]) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
        if (leases[0].unit_id !== work.unitId) {
          throw new ApiError(422, 'LEASE_UNIT_MISMATCH', 'Le bail ne correspond pas au logement.');
        }
      }
      if (work.isMakeGood && work.leaseId === undefined) {
        throw new ApiError(422, 'MAKE_GOOD_LEASE_REQUIRED', 'Une remise en état doit être rattachée à un bail.');
      }
      await assertOwnerApproval(client, work);
      const { rows } = await client.query(
        `INSERT INTO works
         (unit_id, property_id, nature, description, amount, work_date, status, is_make_good,
          lease_id, owner_approval, justifications)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb) RETURNING *`,
        [
          work.unitId, unit.property_id, work.nature ?? null, work.description, work.amount,
          work.workDate, work.status, work.isMakeGood, work.leaseId ?? null, work.ownerApproval,
          JSON.stringify(work.justifications),
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'works', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: serializeWork(created) });
  });

  router.put(['/works/:id', '/travaux/:id'], requirePermission('TRAVAUX', 'MODIFICATION'), async (request, response) => {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const work = WorkSchema.parse(withAliases(request.body, WORK_ALIASES));
    const updated = await withTransaction(pool, async (client) => {
      const { rows: existing } = await client.query<{ property_id: number }>(
        'SELECT property_id FROM works WHERE id = $1 FOR UPDATE',
        [id],
      );
      if (!existing[0]) throw new ApiError(404, 'NOT_FOUND', 'Travaux introuvables.');
      if (!withinPropertyScope(request.auth!, existing[0].property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ces travaux sont hors du périmètre autorisé.');
      }
      const { rows: units } = await client.query<{ property_id: number }>(
        'SELECT property_id FROM units WHERE id = $1',
        [work.unitId],
      );
      const unit = units[0];
      if (!unit) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
      if (!withinPropertyScope(request.auth!, unit.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
      }
      if (work.propertyId !== undefined && work.propertyId !== unit.property_id) {
        throw new ApiError(400, 'PROPERTY_UNIT_MISMATCH', 'La propriété ne correspond pas au logement.');
      }
      if (work.leaseId !== undefined) {
        const { rows: leases } = await client.query<{ unit_id: number }>(
          'SELECT unit_id FROM leases WHERE id = $1',
          [work.leaseId],
        );
        if (!leases[0]) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
        if (leases[0].unit_id !== work.unitId) {
          throw new ApiError(422, 'LEASE_UNIT_MISMATCH', 'Le bail ne correspond pas au logement.');
        }
      }
      if (work.isMakeGood && work.leaseId === undefined) {
        throw new ApiError(422, 'MAKE_GOOD_LEASE_REQUIRED', 'Une remise en état doit être rattachée à un bail.');
      }
      await assertOwnerApproval(client, work);
      const { rows } = await client.query(
        `UPDATE works
         SET unit_id = $1, property_id = $2, nature = $3, description = $4, amount = $5,
             work_date = $6, status = $7, is_make_good = $8, lease_id = $9,
             owner_approval = $10, justifications = $11::jsonb
         WHERE id = $12 RETURNING *`,
        [
          work.unitId, unit.property_id, work.nature ?? null, work.description, work.amount,
          work.workDate, work.status, work.isMakeGood, work.leaseId ?? null, work.ownerApproval,
          JSON.stringify(work.justifications), id,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'MODIFICATION', 'works', id);
      return rows[0];
    });
    response.json({ data: serializeWork(updated) });
  });

  router.get(['/arrears', '/impayes'], requirePermission('IMPAYES', 'LECTURE'), async (request, response) => {
    const { rows } = await pool.query(
      `SELECT a.* FROM arrears_cases a JOIN leases l ON l.id = a.lease_id
       JOIN units u ON u.id = l.unit_id
       WHERE cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[])
       ORDER BY a.opened_on DESC, a.id DESC`,
      [request.auth!.allowedPropertyIds],
    );
    response.json({ data: rows });
  });

  router.post(['/arrears', '/impayes'], requirePermission('IMPAYES', 'MODIFICATION'), async (request, response) => {
    const input = ArrearsSchema.parse(request.body);
    const created = await withTransaction(pool, async (client) => {
      const leaseResult = await client.query<{ tenant_id: number; property_id: number }>(
        `SELECT l.tenant_id, u.property_id FROM leases l
         JOIN units u ON u.id = l.unit_id WHERE l.id = $1 FOR UPDATE OF l`,
        [input.leaseId],
      );
      const lease = leaseResult.rows[0];
      if (!lease) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
      if (!withinPropertyScope(request.auth!, lease.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce bail est hors du périmètre autorisé.');
      }
      const balanceResult = await client.query<{ balance: string }>(
        `SELECT COALESCE(SUM(amount - paid_amount), 0)::text AS balance
         FROM due_dates WHERE lease_id = $1 AND due_date <= $2`,
        [input.leaseId, input.openedOn],
      );
      const amountDue = Number(balanceResult.rows[0]?.balance ?? 0);
      if (amountDue <= 0) throw new ApiError(409, 'NO_ARREARS', 'Aucun solde impayé pour ce bail.');
      const { rows } = await client.query(
        `INSERT INTO arrears_cases (lease_id, tenant_id, opened_on, amount_due, current_stage)
         VALUES ($1, $2, $3, $4, 'RELANCE') RETURNING *`,
        [input.leaseId, lease.tenant_id, input.openedOn, amountDue],
      );
      await client.query(
        `INSERT INTO arrears_history (case_id, stage, stage_date, responsible_user_id)
         VALUES ($1, 'RELANCE', $2, $3)`,
        [rows[0].id, input.openedOn, request.auth!.userId],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'arrears_cases', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: created });
  });

  router.patch(
    ['/arrears/:id/stage', '/impayes/:id/etapes'],
    requirePermission('IMPAYES', 'MODIFICATION'),
    async (request, response) => {
    const caseId = z.coerce.number().int().positive().parse(request.params.id);
    const input = ArrearsUpdateSchema.parse(request.body);
    const updated = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{
        id: number;
        current_stage: typeof ArrearsStages[number];
        closed: boolean;
        property_id: number;
      }>(
        `SELECT a.id, a.current_stage, a.closed, u.property_id
         FROM arrears_cases a JOIN leases l ON l.id = a.lease_id
         JOIN units u ON u.id = l.unit_id WHERE a.id = $1 FOR UPDATE OF a`,
        [caseId],
      );
      const arrears = rows[0];
      if (!arrears) throw new ApiError(404, 'NOT_FOUND', 'Dossier d’impayé introuvable.');
      if (!withinPropertyScope(request.auth!, arrears.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce dossier est hors du périmètre autorisé.');
      }
      if (arrears.closed) throw new ApiError(409, 'ARREARS_CLOSED', 'Le dossier est déjà clôturé.');
      const currentIndex = ArrearsStages.indexOf(arrears.current_stage);
      const nextIndex = ArrearsStages.indexOf(input.stage);
      if (nextIndex !== currentIndex + 1) {
        throw new ApiError(409, 'INVALID_STAGE_TRANSITION', 'Une seule étape de procédure peut être franchie à la fois.');
      }
      if (input.stage === 'ISSUE' && (!input.issue || !input.issueDate)) {
        throw new ApiError(400, 'ISSUE_REQUIRED', 'L’issue et sa date sont requises pour clôturer le dossier.');
      }
      await client.query(
        `UPDATE arrears_cases
         SET current_stage = $1, closed = ($1 = 'ISSUE'),
             issue = $2, issue_date = $3, issue_comment = $4
         WHERE id = $5`,
        [input.stage, input.issue ?? null, input.issueDate ?? null, input.comment ?? null, caseId],
      );
      await client.query(
        `INSERT INTO arrears_history
         (case_id, stage, stage_date, document, responsible_user_id, comment)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [caseId, input.stage, input.stageDate, input.document ?? null, request.auth!.userId, input.comment ?? null],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CHANGEMENT_ETAPE',
        'arrears_cases',
        caseId,
        { stage: input.stage },
      );
      return { id: caseId, stage: input.stage, closed: input.stage === 'ISSUE' };
    });
    response.json({ data: updated });
  });

  router.get(['/candidates', '/candidats'], requirePermission('VACANTS', 'LECTURE'), async (request, response) => {
    const query = CandidateListSchema.parse(request.query);
    const conditions = ['(cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[]))'];
    const values: unknown[] = [request.auth!.allowedPropertyIds];
    if (query.statutVisite) {
      values.push(query.statutVisite);
      conditions.push(`c.visit_status = $${values.length}`);
    }
    if (query.logementViseId) {
      values.push(query.logementViseId);
      conditions.push(`c.target_unit_id = $${values.length}`);
    }
    const where = conditions.join(' AND ');
    const totalResult = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::integer AS total
       FROM candidates c JOIN units u ON u.id = c.target_unit_id
       WHERE ${where}`,
      values,
    );
    const offset = (query.page - 1) * query.pageSize;
    const { rows } = await pool.query<Row>(
      `SELECT c.*, u.code AS unit_code, u.designation AS unit_designation,
              p.name AS property_name, vp.id AS visit_payment_id
       FROM candidates c
       JOIN units u ON u.id = c.target_unit_id
       JOIN properties p ON p.id = u.property_id
       LEFT JOIN visit_payments vp ON vp.candidate_id = c.id
       WHERE ${where}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, query.pageSize, offset],
    );
    response.json({
      data: rows.map(serializeCandidate),
      page: query.page,
      pageSize: query.pageSize,
      total: Number(totalResult.rows[0]?.total ?? 0),
    });
  });

  router.post(['/candidates', '/candidats'], requirePermission('VACANTS', 'MODIFICATION'), async (request, response) => {
    const candidate = CandidateSchema.parse(withAliases(request.body, {
      nom: 'name',
      prenom: 'firstName',
      telephone: 'phone',
      logementViseId: 'targetUnitId',
      dateVisite: 'visitDate',
      heureVisite: 'visitTime',
      canalContact: 'contactChannel',
    }));
    const created = await withTransaction(pool, async (client) => {
      const { rows: units } = await client.query<{ property_id: number; status: string }>(
        'SELECT property_id, status FROM units WHERE id = $1 FOR UPDATE',
        [candidate.targetUnitId],
      );
      const unit = units[0];
      if (!unit) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
      if (!withinPropertyScope(request.auth!, unit.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du pǸrim��tre autorisǸ.');
      }
      if (unit.status !== 'VACANT') throw new ApiError(409, 'UNIT_NOT_VACANT', 'Le logement n�?Test pas vacant.');
      const { rows } = await client.query(
        `INSERT INTO candidates
         (name, first_name, phone, target_unit_id, visit_date, visit_time, contact_channel,
          agent_id, visit_status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PLANIFIEE', $8)
         RETURNING *, NULL::bigint AS visit_payment_id`,
        [
          candidate.name, candidate.firstName, candidate.phone, candidate.targetUnitId,
          candidate.visitDate, candidate.visitTime, candidate.contactChannel, request.auth!.userId,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'candidates', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: serializeCandidate(created) });
  });

  router.patch(
    ['/candidates/:id', '/candidats/:id'],
    requirePermission('VACANTS', 'MODIFICATION'),
    async (request, response) => {
    const candidateId = z.coerce.number().int().positive().parse(request.params.id);
    const input = CandidateUpdateSchema.parse(withAliases(request.body, {
      visitStatus: 'statutVisite',
      visitDate: 'dateVisite',
      visitTime: 'heureVisite',
      comment: 'commentaire',
    }));
    const updated = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<Row>(
        `SELECT c.*, u.property_id FROM candidates c
         JOIN units u ON u.id = c.target_unit_id
         WHERE c.id = $1 FOR UPDATE OF c`,
        [candidateId],
      );
      const candidate = rows[0];
      if (!candidate) throw new ApiError(404, 'NOT_FOUND', 'Candidat introuvable.');
      if (!withinPropertyScope(request.auth!, Number(candidate.property_id))) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce candidat est hors du pǸrim��tre autorisǸ.');
      }
      if (candidate.converted === true) {
        throw new ApiError(409, 'CANDIDATE_CONVERTED', 'Un candidat transformǸ ne peut plus Ǧtre modifiǸ.');
      }
      const before = {
        statutVisite: candidate.visit_status,
        dateVisite: ymd(candidate.visit_date),
        heureVisite: String(candidate.visit_time ?? '').slice(0, 5),
      };
      const { rows: changed } = await client.query<Row>(
        `UPDATE candidates SET
           visit_status = COALESCE($1, visit_status),
           visit_date = COALESCE($2, visit_date),
           visit_time = COALESCE($3, visit_time)
         WHERE id = $4
         RETURNING *, NULL::bigint AS visit_payment_id`,
        [input.statutVisite ?? null, input.dateVisite ?? null, input.heureVisite ?? null, candidateId],
      );
      const after = {
        statutVisite: changed[0].visit_status,
        dateVisite: ymd(changed[0].visit_date),
        heureVisite: String(changed[0].visit_time ?? '').slice(0, 5),
      };
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'MODIFICATION',
        'candidates',
        candidateId,
        { avant: before, apres: after, commentaire: input.commentaire ?? null },
      );
      return changed[0];
    });
    response.json({ data: serializeCandidate(updated) });
  });

  router.post(
    ['/candidates/:id/frais-visite', '/candidats/:id/frais-visite'],
    requirePermission('VACANTS', 'MODIFICATION'),
    async (request, response) => {
    const candidateId = z.coerce.number().int().positive().parse(request.params.id);
    const input = VisitFeeSchema.parse(withAliases(request.body, {
      amount: 'montant',
      paidOn: 'date',
      dateEncaissement: 'date',
    }));
    const created = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<Row>(
        `SELECT c.*, u.property_id FROM candidates c
         JOIN units u ON u.id = c.target_unit_id
         WHERE c.id = $1 FOR UPDATE OF c`,
        [candidateId],
      );
      const candidate = rows[0];
      if (!candidate) throw new ApiError(404, 'NOT_FOUND', 'Candidat introuvable.');
      if (!withinPropertyScope(request.auth!, Number(candidate.property_id))) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce candidat est hors du pǸrim��tre autorisǸ.');
      }
      if (candidate.visit_status !== 'ACCEPTEE') {
        throw new ApiError(422, 'CANDIDATE_NOT_ACCEPTED', 'Le candidat doit avoir acceptǸ la visite.');
      }
      if (candidate.converted === true) {
        throw new ApiError(409, 'CANDIDATE_CONVERTED', 'Un candidat transformǸ ne peut plus Ǧtre encaissǸ.');
      }
      const existing = await client.query('SELECT 1 FROM visit_payments WHERE candidate_id = $1', [candidateId]);
      if (existing.rowCount) {
        throw new ApiError(409, 'VISIT_FEE_ALREADY_PAID', 'Les frais de visite ont dǸj�� ǸtǸ encaissǸs.');
      }
      const { rows: paymentRows } = await client.query<Row>(
        `INSERT INTO visit_payments (candidate_id, amount, paid_on, mode, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [candidateId, input.montant, input.date, input.mode, request.auth!.userId],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'ENCAISSEMENT_FRAIS_VISITE',
        'visit_payments',
        paymentRows[0].id,
        { candidatId: candidateId, montant: input.montant, mode: input.mode, date: input.date },
      );
      return paymentRows[0];
    });
    response.status(201).json({ data: serializeVisitPayment(created) });
  });

  router.post(
    ['/candidates/:id/transformation', '/candidats/:id/transformation'],
    requirePermission('VACANTS', 'MODIFICATION'),
    async (request, response) => {
    const candidateId = z.coerce.number().int().positive().parse(request.params.id);
    const input = CandidateConversionSchema.parse(request.body) as UnitAssignmentInput;
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<Row>(
        `SELECT c.target_unit_id, u.property_id FROM candidates c
         JOIN units u ON u.id = c.target_unit_id
         WHERE c.id = $1`,
        [candidateId],
      );
      const candidate = rows[0];
      if (!candidate) throw new ApiError(404, 'NOT_FOUND', 'Candidat introuvable.');
      if (!withinPropertyScope(request.auth!, Number(candidate.property_id))) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce candidat est hors du pǸrim��tre autorisǸ.');
      }
      return assignUnit(client, request.auth!, Number(candidate.target_unit_id), {
        ...input,
        candidatId: candidateId,
      });
    });
    response.status(201).json(result);
  });

  router.post(
    ['/disbursements/generate', '/versements/generation'],
    requirePermission('VERSEMENTS', 'MODIFICATION'),
    async (request, response) => {
    const input = MonthSchema.extend({ propertyId: z.number().int().positive() }).parse(request.body);
    if (!withinPropertyScope(request.auth!, input.propertyId)) {
      throw new ApiError(403, 'FORBIDDEN', 'Cette propriété est hors du périmètre autorisé.');
    }
    const created = await withTransaction(pool, async (client) => {
      const { rows: properties } = await client.query<{ owner_id: number }>(
        'SELECT owner_id FROM properties WHERE id = $1',
        [input.propertyId],
      );
      const property = properties[0];
      if (!property) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
      const { rows: mandates } = await client.query<{ commission_percent: number }>(
        `SELECT commission_percent FROM mandates
         WHERE property_id = $1 AND active = TRUE
         AND start_date <= make_date($2, $3, 1)
         AND end_date >= make_date($2, $3, 1)
         ORDER BY id DESC LIMIT 1`,
        [input.propertyId, input.year, input.month],
      );
      const commissionPercent = mandates[0]?.commission_percent ?? 0;
      const { rows: collections } = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(p.amount), 0)::text AS total
         FROM payments p JOIN leases l ON l.id = p.lease_id
         JOIN units u ON u.id = l.unit_id
         WHERE u.property_id = $1 AND p.kind = 'LOYER' AND p.cancelled = FALSE
         AND EXTRACT(YEAR FROM p.paid_on) = $2 AND EXTRACT(MONTH FROM p.paid_on) = $3`,
        [input.propertyId, input.year, input.month],
      );
      const { rows: works } = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(amount), 0)::text AS total FROM works
         WHERE property_id = $1 AND status = 'TERMINE'
         AND EXTRACT(YEAR FROM work_date) = $2 AND EXTRACT(MONTH FROM work_date) = $3`,
        [input.propertyId, input.year, input.month],
      );
      const rentCollected = Number(collections[0]?.total ?? 0);
      const workAmount = Number(works[0]?.total ?? 0);
      const agencyFee = Math.floor(rentCollected * commissionPercent / 100);
      const amountToPay = Math.max(0, rentCollected - agencyFee - workAmount);
      const expectedDate = new Date(Date.UTC(input.year, input.month, 5)).toISOString().slice(0, 10);
      const { rows } = await client.query(
        `INSERT INTO disbursements
         (owner_id, property_id, month, year, rent_collected, agency_fee, commission_percent,
          work_amount, amount_to_pay, expected_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'A_VERSER') RETURNING *`,
        [
          property.owner_id, input.propertyId, input.month, input.year, rentCollected,
          agencyFee, commissionPercent, workAmount, amountToPay, expectedDate,
        ],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'GENERATION',
        'disbursements',
        rows[0].id,
      );
      return rows[0];
    });
    response.status(201).json({ data: created });
  });

  router.get(['/disbursements', '/versements'], requirePermission('VERSEMENTS', 'LECTURE'), async (request, response) => {
    const period = z.object({
      month: z.coerce.number().int().min(1).max(12),
      year: z.coerce.number().int().min(2000).max(2200),
    }).partial().parse(request.query);
    if (period.month != null && period.year != null) {
      await withTransaction(pool, (client) =>
        ensureDisbursements(client, period.year!, period.month!, request.auth!.allowedPropertyIds),
      );
    }
    const { rows } = await pool.query(
      `SELECT d.* FROM disbursements d
       WHERE cardinality($1::bigint[]) = 0 OR d.property_id = ANY($1::bigint[])
       ORDER BY d.year DESC, d.month DESC, d.id DESC`,
      [request.auth!.allowedPropertyIds],
    );
    response.json({ data: rows });
  });

  router.post(
    ['/disbursements/:id/settle', '/versements/:id/validation'],
    requirePermission('VERSEMENTS', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const settlement = z.object({
      paidDate: z.iso.date(),
      paymentMode: z.enum(['ESPECES', 'MOBILE_MONEY', 'VIREMENT', 'CHEQUE']),
      reference: z.string().trim().max(120).optional(),
    }).parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ status: string; property_id: number }>(
        'SELECT status, property_id FROM disbursements WHERE id = $1 FOR UPDATE',
        [id],
      );
      const disbursement = rows[0];
      if (!disbursement) throw new ApiError(404, 'NOT_FOUND', 'Versement introuvable.');
      if (!withinPropertyScope(request.auth!, disbursement.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce versement est hors du périmètre autorisé.');
      }
      if (disbursement.status !== 'A_VERSER') throw new ApiError(409, 'ALREADY_SETTLED', 'Le versement est déjà réglé.');
      const { rows: updated } = await client.query(
        `UPDATE disbursements SET status = 'VERSE', paid_date = $1, payment_mode = $2,
         reference = $3, validated_by = $4 WHERE id = $5 RETURNING *`,
        [settlement.paidDate, settlement.paymentMode, settlement.reference ?? null, request.auth!.userId, id],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'REGLEMENT', 'disbursements', id);
      return updated[0];
    });
    response.json({ data: result });
  });

  router.post(
    ['/month-closures', '/mois/:year/:month/cloture'],
    requirePermission('VERSEMENTS', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
    const input = request.path.startsWith('/mois/')
      ? MonthSchema.parse({
        year: z.coerce.number().parse(request.params.year),
        month: z.coerce.number().parse(request.params.month),
      })
      : MonthSchema.parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const existing = await client.query('SELECT id FROM month_closures WHERE year = $1 AND month = $2 FOR UPDATE', [input.year, input.month]);
      if (existing.rowCount) throw new ApiError(409, 'MONTH_ALREADY_CLOSED', 'Ce mois est déjà clôturé.');
      const { rows: totals } = await client.query(
        `SELECT
           COALESCE((SELECT SUM(amount) FROM payments WHERE cancelled = FALSE
             AND EXTRACT(YEAR FROM paid_on) = $1 AND EXTRACT(MONTH FROM paid_on) = $2), 0)::text AS payments,
           COALESCE((SELECT SUM(amount_to_pay) FROM disbursements
             WHERE year = $1 AND month = $2 AND status = 'VERSE'), 0)::text AS disbursements,
           COALESCE((SELECT COUNT(*) FROM arrears_cases WHERE closed = FALSE), 0)::text AS open_arrears`,
        [input.year, input.month],
      );
      const { rows } = await client.query(
        `INSERT INTO month_closures (month, year, totals, closed_by)
         VALUES ($1, $2, $3::jsonb, $4) RETURNING *`,
        [input.month, input.year, JSON.stringify(totals[0]), request.auth!.userId],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CLOTURE_MOIS', 'month_closures', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: result });
  });

  router.get(['/statements', '/versements/releve'], requirePermission('VERSEMENTS', 'LECTURE'), async (request, response) => {
    const filter = MonthSchema.extend({ ownerId: z.coerce.number().int().positive().optional() })
      .partial()
      .parse(request.query);
    const { rows } = await pool.query(
      `SELECT d.*, o.name AS owner_name, p.name AS property_name
       FROM disbursements d
       JOIN property_owners o ON o.id = d.owner_id
       JOIN properties p ON p.id = d.property_id
       WHERE ($1::integer IS NULL OR d.month = $1)
         AND ($2::integer IS NULL OR d.year = $2)
         AND ($3::bigint IS NULL OR d.owner_id = $3)
         AND (cardinality($4::bigint[]) = 0 OR d.property_id = ANY($4::bigint[]))
       ORDER BY d.year DESC, d.month DESC, p.name`,
      [filter.month ?? null, filter.year ?? null, filter.ownerId ?? null, request.auth!.allowedPropertyIds],
    );
    response.json({ data: rows });
  });

  router.get(
    ['/reports/financial-summary', '/rapports/financial-summary'],
    requirePermission('RAPPORTS', 'LECTURE'),
    async (request, response) => {
    const { month, year } = MonthSchema.partial().parse(request.query);
    const { rows } = await pool.query(
      `SELECT
         (SELECT COALESCE(SUM(p.amount), 0)::text
          FROM payments p JOIN leases l ON l.id = p.lease_id
          JOIN units u ON u.id = l.unit_id
          WHERE p.kind = 'LOYER' AND p.cancelled = FALSE
            AND ($1::integer IS NULL OR EXTRACT(MONTH FROM p.paid_on) = $1)
            AND ($2::integer IS NULL OR EXTRACT(YEAR FROM p.paid_on) = $2)
            AND (cardinality($3::bigint[]) = 0 OR u.property_id = ANY($3::bigint[]))) AS rent_collected,
         (SELECT COALESCE(SUM(p.amount), 0)::text
          FROM payments p JOIN leases l ON l.id = p.lease_id
          JOIN units u ON u.id = l.unit_id
          WHERE p.kind = 'CAUTION' AND p.cancelled = FALSE
            AND ($1::integer IS NULL OR EXTRACT(MONTH FROM p.paid_on) = $1)
            AND ($2::integer IS NULL OR EXTRACT(YEAR FROM p.paid_on) = $2)
            AND (cardinality($3::bigint[]) = 0 OR u.property_id = ANY($3::bigint[]))) AS deposits_collected,
         (SELECT COALESCE(SUM(d.amount_to_pay), 0)::text
          FROM disbursements d
          WHERE ($1::integer IS NULL OR d.month = $1)
            AND ($2::integer IS NULL OR d.year = $2)
            AND (cardinality($3::bigint[]) = 0 OR d.property_id = ANY($3::bigint[]))) AS disbursements,
         (SELECT COUNT(*)::integer FROM leases l JOIN units u ON u.id = l.unit_id
          WHERE (cardinality($3::bigint[]) = 0 OR u.property_id = ANY($3::bigint[]))) AS leases`,
      [month ?? null, year ?? null, request.auth!.allowedPropertyIds],
    );
    response.json({ data: rows[0] });
  });

  router.get(['/audit', '/journal'], requirePermission('ADMINISTRATION', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query(
      `SELECT id, user_id, user_name, occurred_at, action, entity, entity_id, details
       FROM audit_log ORDER BY occurred_at DESC, id DESC LIMIT 100`,
    );
    response.json({ data: rows });
  });

  return router;
}
