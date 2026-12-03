import { Router } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { audit, requireAuth, requirePasswordChange, requirePermission, withinPropertyScope } from '../security/auth.js';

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
  description: z.string().trim().min(1).max(2000),
  nature: z.string().trim().max(120).optional(),
  amount: z.number().int().nonnegative(),
  workDate: z.iso.date(),
  status: z.enum(['EN_COURS', 'TERMINE']).default('EN_COURS'),
  isMakeGood: z.boolean().default(false),
  ownerApproval: z.boolean().default(false),
});
const CandidateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(1).max(40),
  targetUnitId: z.number().int().positive(),
  visitDate: z.iso.date(),
  visitTime: z.string().regex(/^\d{2}:\d{2}$/),
  contactChannel: z.enum(['APPEL', 'WHATSAPP']),
});
const MandateSchema = z.object({
  ownerId: z.number().int().positive(),
  propertyId: z.number().int().positive(),
  startDate: z.iso.date(),
  durationMonths: z.number().int().positive(),
  endDate: z.iso.date(),
  commissionPercent: z.number().int().min(0).max(100),
});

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

  router.post(['/works', '/travaux'], requirePermission('TRAVAUX', 'MODIFICATION'), async (request, response) => {
    const work = WorkSchema.parse(request.body);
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
      const { rows } = await client.query(
        `INSERT INTO works
         (unit_id, property_id, nature, description, amount, work_date, status, is_make_good, owner_approval)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [
          work.unitId, unit.property_id, work.nature ?? null, work.description, work.amount,
          work.workDate, work.status, work.isMakeGood, work.ownerApproval,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'works', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: created });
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

  router.post(['/candidates', '/candidats'], requirePermission('VACANTS', 'MODIFICATION'), async (request, response) => {
    const candidate = CandidateSchema.parse(request.body);
    const created = await withTransaction(pool, async (client) => {
      const { rows: units } = await client.query<{ property_id: number; status: string }>(
        'SELECT property_id, status FROM units WHERE id = $1 FOR UPDATE',
        [candidate.targetUnitId],
      );
      const unit = units[0];
      if (!unit) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
      if (!withinPropertyScope(request.auth!, unit.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
      }
      if (unit.status !== 'VACANT') throw new ApiError(409, 'UNIT_NOT_VACANT', 'Le logement n’est pas vacant.');
      const { rows } = await client.query(
        `INSERT INTO candidates
         (name, first_name, phone, target_unit_id, visit_date, visit_time, contact_channel,
          agent_id, visit_status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PLANIFIEE', $8) RETURNING *`,
        [
          candidate.name, candidate.firstName, candidate.phone, candidate.targetUnitId,
          candidate.visitDate, candidate.visitTime, candidate.contactChannel, request.auth!.userId,
        ],
      );
      await audit(client, request.auth!.userId, `${request.auth!.firstName} ${request.auth!.name}`, 'CREATION', 'candidates', rows[0].id);
      return rows[0];
    });
    response.status(201).json({ data: created });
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

  router.get(['/settings', '/parametres'], requirePermission('PARAMETRES', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query('SELECT config, updated_at FROM app_settings WHERE singleton = TRUE');
    response.json({ data: rows[0] ?? { config: {} } });
  });

  router.put(['/settings', '/parametres'], requirePermission('PARAMETRES', 'MODIFICATION'), async (request, response) => {
    const { config } = z.object({ config: z.record(z.string(), z.unknown()) }).parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO app_settings (singleton, config, updated_by)
         VALUES (TRUE, $1::jsonb, $2)
         ON CONFLICT (singleton) DO UPDATE
         SET config = EXCLUDED.config, updated_at = NOW(), updated_by = EXCLUDED.updated_by
         RETURNING config, updated_at`,
        [JSON.stringify(config), request.auth!.userId],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'MODIFICATION',
        'app_settings',
        1,
      );
      return rows[0];
    });
    response.json({ data: result });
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
