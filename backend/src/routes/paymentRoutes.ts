import { Router } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { ensureDisbursements } from '../services/disbursement.js';
import { amountInFrenchWords } from '../services/moneyWords.js';
import { hasDuplicatePayment, planRentAllocation } from '../services/paymentLogic.js';
import {
  audit,
  requireAuth,
  requireDirectrice,
  requirePasswordChange,
  requirePermission,
  withinPropertyScope,
} from '../security/auth.js';

const PaymentSchema = z.object({
  leaseId: z.number().int().positive(),
  tenantId: z.number().int().positive().optional(),
  amount: z.number().int().positive(),
  paidOn: z.iso.date(),
  mode: z.enum(['ESPECES', 'MOBILE_MONEY']),
  referenceMM: z.string().trim().max(120).optional(),
  kind: z.enum(['LOYER', 'AVANCE_ENTREE', 'CAUTION', 'FRAIS_ENTREE']).default('LOYER'),
  confirmerDoublon: z.boolean().default(false),
});
const CancellationSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});

function withAliases(value: unknown, aliases: Record<string, string>): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) {
      normalized[target] = record[source];
    }
  }
  return normalized;
}

export function createPaymentRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(requireAuth(pool), requirePasswordChange);

  router.get('/', requirePermission('PAIEMENTS', 'LECTURE'), async (request, response) => {
    const page = z.coerce.number().int().positive().default(1).parse(request.query.page);
    const pageSize = z.coerce.number().int().positive().max(100).default(50)
      .parse(request.query.pageSize ?? request.query.limit);
    const { rows } = await pool.query(
      `SELECT p.* FROM payments p
       JOIN leases l ON l.id = p.lease_id
       JOIN units u ON u.id = l.unit_id
       WHERE (cardinality($1::bigint[]) = 0 OR u.property_id = ANY($1::bigint[]))
         AND ($2::bigint IS NULL OR p.lease_id = $2)
         AND ($3::bigint IS NULL OR p.tenant_id = $3)
       ORDER BY p.paid_on DESC, p.id DESC LIMIT $4 OFFSET $5`,
      [
        request.auth!.allowedPropertyIds,
        request.query.bailId ?? request.query.leaseId ?? null,
        request.query.locataireId ?? request.query.tenantId ?? null,
        pageSize,
        (page - 1) * pageSize,
      ],
    );
    response.json({ data: rows, pagination: { page, pageSize } });
  });

  router.post('/', requirePermission('PAIEMENTS', 'MODIFICATION'), async (request, response) => {
    const paymentInput = PaymentSchema.parse(withAliases(request.body, {
      bailId: 'leaseId',
      locataireId: 'tenantId',
      montant: 'amount',
      datePaiement: 'paidOn',
      confirmeDoublon: 'confirmerDoublon',
    }));
    const result = await withTransaction(pool, async (client) => {
      const leaseResult = await client.query<{
        id: number;
        tenant_id: number;
        unit_id: number;
        property_id: number;
        owner_id: number;
        agreed_rent: number;
        status: string;
        deposit_amount: number;
      }>(
        `SELECT l.id, l.tenant_id, l.unit_id, u.property_id, p.owner_id,
                l.agreed_rent, l.status, l.deposit_amount
         FROM leases l
         JOIN units u ON u.id = l.unit_id
         JOIN properties p ON p.id = u.property_id
         WHERE l.id = $1 FOR UPDATE OF l`,
        [paymentInput.leaseId],
      );
      const lease = leaseResult.rows[0];
      if (!lease) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
      if (!withinPropertyScope(request.auth!, lease.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce bail est hors du périmètre autorisé.');
      }
      if (lease.status !== 'ACTIF') throw new ApiError(409, 'LEASE_NOT_ACTIVE', 'Le bail n’est pas actif.');
      if (paymentInput.tenantId && paymentInput.tenantId !== lease.tenant_id) {
        throw new ApiError(400, 'TENANT_LEASE_MISMATCH', 'Le locataire ne correspond pas au bail.');
      }

      const duplicateResult = await client.query<{ id: number; amount: number; paid_on: string }>(
        `SELECT id, amount, paid_on FROM payments
         WHERE tenant_id = $1 AND amount = $2 AND paid_on = $3 AND cancelled = FALSE
         ORDER BY id DESC LIMIT 5`,
        [lease.tenant_id, paymentInput.amount, paymentInput.paidOn],
      );
      if (hasDuplicatePayment(duplicateResult.rows, paymentInput.amount, paymentInput.paidOn) && !paymentInput.confirmerDoublon) {
        throw new ApiError(409, 'PAYMENT_DUPLICATE', 'Un paiement similaire existe déjà; confirmerDoublon est requis.', {
          duplicates: duplicateResult.rows,
        });
      }

      let advanceAmount = 0;
      let coveredPeriod = '';
      if (paymentInput.kind === 'CAUTION') {
        const depositResult = await client.query<{ amount_paid: number }>(
          'SELECT amount_paid FROM deposits WHERE lease_id = $1 FOR UPDATE',
          [lease.id],
        );
        const paid = depositResult.rows[0]?.amount_paid ?? 0;
        if (paid + paymentInput.amount > lease.deposit_amount) {
          throw new ApiError(409, 'DEPOSIT_LIMIT_EXCEEDED', 'Le paiement dépasse le solde de la caution.');
        }
        await client.query(
          `INSERT INTO deposits (lease_id, amount_paid, paid_on, status)
           VALUES ($1, $2, $3, 'ACTIVE')
           ON CONFLICT (lease_id) DO UPDATE
           SET amount_paid = deposits.amount_paid + EXCLUDED.amount_paid`,
          [lease.id, paymentInput.amount, paymentInput.paidOn],
        );
        coveredPeriod = 'Caution';
      } else if (paymentInput.kind === 'AVANCE_ENTREE') {
        advanceAmount = paymentInput.amount;
        coveredPeriod = 'Avance de loyer';
      } else if (paymentInput.kind === 'FRAIS_ENTREE') {
        coveredPeriod = 'Frais d’entrée';
      }

      const { rows: paymentRows } = await client.query<{ id: number }>(
        `INSERT INTO payments
         (lease_id, tenant_id, amount, paid_on, mode, reference_mm, kind, duplicate_confirmed, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          lease.id, lease.tenant_id, paymentInput.amount, paymentInput.paidOn,
          paymentInput.mode, paymentInput.referenceMM ?? null, paymentInput.kind,
          paymentInput.confirmerDoublon, request.auth!.userId,
        ],
      );
      const paymentId = paymentRows[0].id;

      if (paymentInput.kind === 'LOYER') {
        const dueResult = await client.query<{
          id: number;
          month: number;
          year: number;
          amount: number;
          paid_amount: number;
        }>(
          `SELECT id, month, year, amount, paid_amount FROM due_dates
           WHERE lease_id = $1 AND paid_amount < amount
           ORDER BY due_date, id FOR UPDATE`,
          [lease.id],
        );
        const allocationPlan = planRentAllocation(paymentInput.amount, dueResult.rows);
        const periods: string[] = [];
        for (const allocation of allocationPlan.allocations) {
          await client.query(
            `UPDATE due_dates SET paid_amount = paid_amount + $1,
             status = CASE
               WHEN paid_amount + $1 >= amount THEN 'SOLDEE'
               ELSE 'PARTIELLE'
             END
             WHERE id = $2`,
            [allocation.amount, allocation.dueDateId],
          );
          await client.query(
            'INSERT INTO payment_allocations (payment_id, due_date_id, amount) VALUES ($1, $2, $3)',
            [paymentId, allocation.dueDateId, allocation.amount],
          );
          periods.push(`${String(allocation.month).padStart(2, '0')}/${allocation.year}`);
        }
        advanceAmount = allocationPlan.advanceAmount;
        if (advanceAmount > 0) {
          await client.query(
            `INSERT INTO rent_advances (lease_id, tenant_id, payment_id, amount, created_on)
             VALUES ($1, $2, $3, $4, $5)`,
            [lease.id, lease.tenant_id, paymentId, advanceAmount, paymentInput.paidOn],
          );
        }
        coveredPeriod = periods.length ? [...new Set(periods)].join(', ') : 'Avance de loyer';
      } else if (paymentInput.kind === 'AVANCE_ENTREE') {
        await client.query(
          `INSERT INTO rent_advances (lease_id, tenant_id, payment_id, amount, created_on)
           VALUES ($1, $2, $3, $4, $5)`,
          [lease.id, lease.tenant_id, paymentId, paymentInput.amount, paymentInput.paidOn],
        );
      } else if (paymentInput.kind === 'FRAIS_ENTREE') {
        await client.query(
          `INSERT INTO entry_fees (lease_id, payment_id, total_amount, parts_count, agent_amount, owner_amount, settled_on)
           VALUES ($1, $2, $3, 2, 0, $3, $4)`,
          [lease.id, paymentId, paymentInput.amount, paymentInput.paidOn],
        );
      }

      const paidOn = new Date(`${paymentInput.paidOn}T00:00:00Z`);
      await ensureDisbursements(
        client,
        paidOn.getUTCFullYear(),
        paidOn.getUTCMonth() + 1,
        request.auth!.allowedPropertyIds,
      );

      await client.query(
        `INSERT INTO receipt_counter (singleton, next_number) VALUES (TRUE, 1)
         ON CONFLICT (singleton) DO NOTHING`,
      );
      const counterResult = await client.query<{ next_number: number }>(
        'SELECT next_number FROM receipt_counter WHERE singleton = TRUE FOR UPDATE',
      );
      const receiptNumber = counterResult.rows[0]?.next_number;
      if (!receiptNumber) throw new Error('Receipt counter is not initialized.');
      await client.query('UPDATE receipt_counter SET next_number = $1 WHERE singleton = TRUE', [receiptNumber + 1]);
      const outstandingResult = await client.query<{ balance: string }>(
        `SELECT COALESCE(SUM(amount - paid_amount), 0)::text AS balance
         FROM due_dates WHERE lease_id = $1`,
        [lease.id],
      );
      const outstanding = Number(outstandingResult.rows[0]?.balance ?? 0);
      const { rows: receiptRows } = await client.query(
        `INSERT INTO receipts
         (number, payment_id, issued_on, tenant_id, unit_id, owner_id, covered_period,
          amount, amount_words, advance_amount, balance_amount, mode, reference_mm, remaining_balance)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING *`,
        [
          receiptNumber, paymentId, paymentInput.paidOn, lease.tenant_id, lease.unit_id,
          lease.owner_id, coveredPeriod, paymentInput.amount, amountInFrenchWords(paymentInput.amount),
          advanceAmount, outstanding, paymentInput.mode, paymentInput.referenceMM ?? null, outstanding,
        ],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'payments',
        paymentId,
        { receiptNumber, kind: paymentInput.kind, amount: paymentInput.amount },
      );
      return { paymentId, receipt: receiptRows[0] };
    });
    response.status(201).json({ data: result });
  });

  router.post('/preview', requirePermission('PAIEMENTS', 'LECTURE'), async (request, response) => {
    const input = z.object({
      leaseId: z.number().int().positive(),
      amount: z.number().int().positive(),
    }).parse(withAliases(request.body, { bailId: 'leaseId', montant: 'amount' }));
    const leaseResult = await pool.query<{ property_id: number }>(
      'SELECT u.property_id FROM leases l JOIN units u ON u.id = l.unit_id WHERE l.id = $1',
      [input.leaseId],
    );
    const lease = leaseResult.rows[0];
    if (!lease) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
    if (!withinPropertyScope(request.auth!, lease.property_id)) {
      throw new ApiError(403, 'FORBIDDEN', 'Ce bail est hors du périmètre autorisé.');
    }
    const { rows } = await pool.query<{
      id: number;
      month: number;
      year: number;
      amount: number;
      paid_amount: number;
    }>(
      `SELECT id, month, year, amount, paid_amount FROM due_dates
       WHERE lease_id = $1 AND paid_amount < amount ORDER BY due_date, id`,
      [input.leaseId],
    );
    const plan = planRentAllocation(input.amount, rows);
    response.json({
      affectations: plan.allocations.map(({ dueDateId, amount }) => ({ echeanceId: dueDateId, montant: amount })),
      totalAffecte: plan.allocations.reduce((total, allocation) => total + allocation.amount, 0),
      surplusAvance: plan.advanceAmount,
    });
  });

  router.post(['/:id/cancel', '/:id/annulation'], requirePermission('PAIEMENTS', 'MODIFICATION'), requireDirectrice, async (request, response) => {
    const paymentId = z.coerce.number().int().positive().parse(request.params.id);
    const { reason } = CancellationSchema.parse(withAliases(request.body, { motif: 'reason' }));
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{
        id: number;
        lease_id: number;
        tenant_id: number;
        amount: number;
        kind: string;
        cancelled: boolean;
        property_id: number;
      }>(
        `SELECT p.id, p.lease_id, p.tenant_id, p.amount, p.kind, p.cancelled, u.property_id
         FROM payments p JOIN leases l ON l.id = p.lease_id
         JOIN units u ON u.id = l.unit_id WHERE p.id = $1 FOR UPDATE OF p`,
        [paymentId],
      );
      const payment = rows[0];
      if (!payment) throw new ApiError(404, 'NOT_FOUND', 'Paiement introuvable.');
      if (!withinPropertyScope(request.auth!, payment.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Ce paiement est hors du périmètre autorisé.');
      }
      if (payment.cancelled) throw new ApiError(409, 'PAYMENT_ALREADY_CANCELLED', 'Le paiement est déjà annulé.');

      const allocations = await client.query<{ due_date_id: number; amount: number }>(
        'SELECT due_date_id, amount FROM payment_allocations WHERE payment_id = $1 FOR UPDATE',
        [paymentId],
      );
      for (const allocation of allocations.rows) {
        await client.query(
          `UPDATE due_dates SET paid_amount = paid_amount - $1,
           status = CASE
             WHEN paid_amount - $1 >= amount THEN 'SOLDEE'
             WHEN paid_amount - $1 > 0 THEN 'PARTIELLE'
             WHEN due_date < CURRENT_DATE THEN 'IMPAYEE'
             ELSE 'A_ECHOIR'
           END
           WHERE id = $2`,
          [allocation.amount, allocation.due_date_id],
        );
      }
      if (payment.kind === 'CAUTION') {
        await client.query(
          'UPDATE deposits SET amount_paid = amount_paid - $1 WHERE lease_id = $2',
          [payment.amount, payment.lease_id],
        );
      }
      await client.query('DELETE FROM rent_advances WHERE payment_id = $1', [paymentId]);
      await client.query('DELETE FROM entry_fees WHERE payment_id = $1', [paymentId]);
      await client.query(
        `UPDATE payments SET cancelled = TRUE, cancellation_reason = $1,
         cancelled_at = NOW(), cancelled_by = $2 WHERE id = $3`,
        [reason, request.auth!.userId, paymentId],
      );
      await client.query(
        'UPDATE receipts SET cancelled = TRUE, cancellation_reason = $1 WHERE payment_id = $2',
        [reason, paymentId],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'ANNULATION',
        'payments',
        paymentId,
        { reason },
      );
      return { id: paymentId, cancelled: true, reason };
    });
    response.json({ data: result });
  });

  router.get('/:id/receipt', requirePermission('PAIEMENTS', 'LECTURE'), async (request, response) => {
    const paymentId = z.coerce.number().int().positive().parse(request.params.id);
    const { rows } = await pool.query(
      `SELECT r.* FROM receipts r
       JOIN units u ON u.id = r.unit_id
       WHERE r.payment_id = $1
       AND (cardinality($2::bigint[]) = 0 OR u.property_id = ANY($2::bigint[]))`,
      [paymentId, request.auth!.allowedPropertyIds],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Quittance introuvable.');
    response.json({ data: rows[0] });
  });

  router.post('/:id/receipt/duplicate', requirePermission('PAIEMENTS', 'MODIFICATION'), async (request, response) => {
    const paymentId = z.coerce.number().int().positive().parse(request.params.id);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ receipt_id: number; property_id: number }>(
        `SELECT r.id AS receipt_id, u.property_id FROM receipts r
         JOIN units u ON u.id = r.unit_id
         WHERE r.payment_id = $1 FOR UPDATE OF r`,
        [paymentId],
      );
      const receipt = rows[0];
      if (!receipt) throw new ApiError(404, 'NOT_FOUND', 'Quittance introuvable.');
      if (!withinPropertyScope(request.auth!, receipt.property_id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Cette quittance est hors du périmètre autorisé.');
      }
      const { rows: updated } = await client.query(
        'UPDATE receipts SET duplicate = TRUE WHERE id = $1 RETURNING *',
        [receipt.receipt_id],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'DUPLICATA',
        'receipts',
        receipt.receipt_id,
      );
      return updated[0];
    });
    response.status(201).json({ data: result });
  });

  return router;
}
