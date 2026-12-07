import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { ensureDisbursements } from '../src/services/disbursement.js';
import { digestToken } from '../src/security/auth.js';
import { assertTestDatabaseTarget } from './databaseGuard.js';

const { Pool } = pg;
pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number(value));

const testDatabaseUrl = assertTestDatabaseTarget();
const pool = new Pool({ connectionString: testDatabaseUrl, max: 10 });

describe('PostgreSQL integration on preuvileo_essais', () => {
  const suffix = `${process.pid}-${Date.now()}`;
  const ownerCode = `TEST-OWNER-${suffix}`;
  const propertyCode = `TEST-PROP-${suffix}`;
  const unitCode = `TEST-UNIT-${suffix}`;
  const tenantCode = `TEST-TENANT-${suffix}`;
  let adminId = 0;
  let adminSession = '';
  let leaseId = 0;
  let tenantId = 0;
  let agentSession = '';
  let lockIdentifier = '';

  beforeAll(async () => {
    const admin = await pool.query<{ id: number }>(
      `SELECT id FROM users WHERE identifier = 'admin.demo'`,
    );
    if (!admin.rows[0]) throw new Error('Seed admin.demo absent sur preuvileo_essais.');
    adminId = admin.rows[0].id;
    adminSession = `test-admin-${suffix}`;
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')
       ON CONFLICT (token_hash) DO UPDATE SET revoked_at = NULL, expires_at = EXCLUDED.expires_at`,
      [digestToken(adminSession), adminId],
    );

    const owner = await pool.query<{ id: number }>(
      `INSERT INTO property_owners (code, name, first_name, phone, is_ramia_group)
       VALUES ($1, 'Test owner', 'QA', '0000000000', FALSE)
       RETURNING id`,
      [ownerCode],
    );
    const property = await pool.query<{ id: number }>(
      `INSERT INTO properties (code, owner_id, name, address, locality)
       VALUES ($1, $2, 'Test property', 'Test address', 'TEST')
       RETURNING id`,
      [propertyCode, owner.rows[0].id],
    );
    const unit = await pool.query<{ id: number }>(
      `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
       VALUES ($1, $2, 'Test unit', 'Appartement', 100000, 'OCCUPE')
       RETURNING id`,
      [unitCode, property.rows[0].id],
    );
    const tenant = await pool.query<{ id: number }>(
      `INSERT INTO tenants (code, name, first_name, phone, identity_type, identity_number)
       VALUES ($1, 'Test', 'Tenant', '0000000000', 'CNI', $2)
       RETURNING id`,
      [tenantCode, `ID-${suffix}`],
    );
    tenantId = tenant.rows[0].id;
    const lease = await pool.query<{ id: number }>(
      `INSERT INTO leases
       (tenant_id, unit_id, start_date, agreed_rent, deposit_months, deposit_amount,
        advance_months, advance_amount, entry_fee, status)
       VALUES ($1, $2, '2026-01-01', 100000, 2, 200000, 0, 0, 0, 'ACTIF')
       RETURNING id`,
      [tenantId, unit.rows[0].id],
    );
    leaseId = lease.rows[0].id;
    await pool.query(
      `INSERT INTO due_dates (lease_id, month, year, amount, due_date, paid_amount, status)
       VALUES ($1, 1, 2026, 100000, '2026-01-31', 0, 'A_ECHOIR')`,
      [leaseId],
    );
    await pool.query(`
      INSERT INTO receipt_counter (singleton, next_number)
      SELECT TRUE, COALESCE(MAX(number), 900000) + 1 FROM receipts
      ON CONFLICT (singleton) DO UPDATE
      SET next_number = GREATEST(receipt_counter.next_number, EXCLUDED.next_number)
    `);

    const agentRole = await pool.query<{ id: number }>(`SELECT id FROM roles WHERE name = 'Agent'`);
    const agentPassword = await bcrypt.hash(`Agent-${suffix}-Test`, 10);
    const agent = await pool.query<{ id: number }>(
      `INSERT INTO users (role_id, name, first_name, identifier, password_hash)
       VALUES ($1, 'Agent', 'Test', $2, $3)
       ON CONFLICT (identifier) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [agentRole.rows[0].id, `agent.test.${suffix}`, agentPassword],
    );
    agentSession = `test-agent-${suffix}`;
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [digestToken(agentSession), agent.rows[0].id],
    );

    lockIdentifier = `lock.test.${suffix}`;
    const lockHash = await bcrypt.hash(`Wrong-${suffix}-Test`, 10);
    await pool.query(
      `INSERT INTO users (role_id, name, first_name, identifier, password_hash)
       VALUES ($1, 'Lock', 'Test', $2, $3)
       ON CONFLICT (identifier) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [agentRole.rows[0].id, lockIdentifier, lockHash],
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  it('allocates unique consecutive receipts to 20 concurrent payments', async () => {
    const app = createApp(pool);
    const counterBefore = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    const firstNumber = Number(counterBefore.rows[0].next_number);
    const responses = await Promise.all(Array.from({ length: 20 }, (_, index) =>
      request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${adminSession}`)
        .send({
          leaseId,
          tenantId,
          amount: 1000 + index,
          paidOn: '2030-02-01',
          mode: 'ESPECES',
          kind: 'LOYER',
        }),
    ));

    expect(responses.every((response) => response.status === 201)).toBe(true);
    const numbers = responses
      .map((response) => response.body.data?.receipt?.number)
      .filter((number): number is number => Number.isInteger(number))
      .sort((a, b) => a - b);
    expect(numbers).toHaveLength(20);
    expect(new Set(numbers).size).toBe(20);
    expect(numbers[0]).toBe(firstNumber);
    expect(numbers[19] - numbers[0]).toBe(19);
  });

  it('supports partial payment, complement and two-month advance', async () => {
    const app = createApp(pool);
    const partial = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 30000, paidOn: '2030-03-01', mode: 'ESPECES', kind: 'LOYER' });
    expect(partial.status).toBe(201);

    const complement = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 20000, paidOn: '2030-03-02', mode: 'ESPECES', kind: 'LOYER' });
    expect(complement.status).toBe(201);
    const due = await pool.query<{ paid_amount: number }>(
      `SELECT paid_amount FROM due_dates WHERE lease_id = $1`,
      [leaseId],
    );
    expect(Number(due.rows[0].paid_amount)).toBeGreaterThanOrEqual(50000);

    const secondUnit = await pool.query<{ id: number }>(
      `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
       SELECT $1, property_id, 'Test unit 2', 'Appartement', 80000, 'VACANT'
       FROM units WHERE code = $2
       RETURNING id`,
      [`${unitCode}-2`, unitCode],
    );
    const twoMonthLease = await pool.query<{ id: number }>(
      `INSERT INTO leases
       (tenant_id, unit_id, start_date, agreed_rent, deposit_months, deposit_amount,
        advance_months, advance_amount, entry_fee, status)
       VALUES ($1, $2, '2030-04-01', 80000, 0, 0, 2, 160000, 0, 'ACTIF')
       RETURNING id`,
      [tenantId, secondUnit.rows[0].id],
    );
    await pool.query(
      `INSERT INTO due_dates (lease_id, month, year, amount, due_date, paid_amount, status)
       VALUES ($1, 4, 2030, 80000, '2030-04-30', 0, 'A_ECHOIR'),
              ($1, 5, 2030, 80000, '2030-05-31', 0, 'A_ECHOIR')`,
      [twoMonthLease.rows[0].id],
    );
    const advance = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        leaseId: twoMonthLease.rows[0].id,
        tenantId,
        amount: 170000,
        paidOn: '2030-04-01',
        mode: 'MOBILE_MONEY',
        kind: 'LOYER',
      });
    expect(advance.status).toBe(201);
  });

  it('warns on duplicate, cancels with a reason and rolls back a forced transaction error', async () => {
    const app = createApp(pool);
    const first = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 12345, paidOn: '2031-01-10', mode: 'ESPECES', kind: 'LOYER' });
    expect(first.status).toBe(201);
    const duplicateRows = await pool.query(
      `SELECT id, amount, paid_on::text AS paid_on FROM payments
       WHERE tenant_id = $1 AND amount = $2 AND paid_on = $3 AND cancelled = FALSE`,
      [tenantId, 12345, '2031-01-10'],
    );
    expect(duplicateRows.rowCount).toBe(1);

    const duplicate = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 12345, paidOn: '2031-01-10', mode: 'ESPECES', kind: 'LOYER' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('PAYMENT_DUPLICATE');

    const confirmed = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 12345, paidOn: '2031-01-10', mode: 'ESPECES', kind: 'LOYER', confirmerDoublon: true });
    expect(confirmed.status).toBe(201);

    const paymentId = confirmed.body.data.paymentId;
    const cancelled = await request(app)
      .post(`/api/payments/${paymentId}/cancel`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ reason: 'Erreur de saisie QA' });
    expect(cancelled.status).toBe(200);

    await pool.query(`
      CREATE OR REPLACE FUNCTION test_force_payment_error()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.amount = 7777777 THEN
          RAISE EXCEPTION 'Forced QA transaction failure';
        END IF;
        RETURN NEW;
      END;
      $$;
    `);
    await pool.query(`DROP TRIGGER IF EXISTS test_force_payment_error_trigger ON payments`);
    await pool.query(`
      CREATE TRIGGER test_force_payment_error_trigger
      BEFORE INSERT ON payments
      FOR EACH ROW EXECUTE FUNCTION test_force_payment_error()
    `);
    const counterBefore = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    const forced = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 7777777, paidOn: '2031-02-01', mode: 'ESPECES', kind: 'LOYER' });
    expect(forced.status).toBe(500);
    const counterAfter = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    expect(Number(counterAfter.rows[0].next_number)).toBe(Number(counterBefore.rows[0].next_number));
    await pool.query(`DROP TRIGGER IF EXISTS test_force_payment_error_trigger ON payments`);
    await pool.query(`DROP FUNCTION IF EXISTS test_force_payment_error()`);
  });

  it('refuses a role without payment rights and blocks repeated bad logins', async () => {
    const app = createApp(pool);
    const forbidden = await request(app)
      .get('/api/properties')
      .set('Authorization', `Bearer ${agentSession}`);
    expect(forbidden.status).toBe(403);

    for (let attempt = 1; attempt <= 5; attempt++) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ identifier: lockIdentifier, password: `wrong-${attempt}-Test` });
      expect([401, 423]).toContain(response.status);
    }
    const locked = await pool.query<{ locked: boolean; locked_until: Date | null }>(
      `SELECT locked, locked_until FROM users WHERE identifier = $1`,
      [lockIdentifier],
    );
    expect(locked.rows[0].locked).toBe(false);
    expect(locked.rows[0].locked_until).not.toBeNull();
  });

  it('sets the owner payment date to the 15th of the following month', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const owner = await client.query<{ id: number }>(
        `INSERT INTO property_owners (code, name, phone)
         VALUES ($1, 'QA disbursement owner', '0000000000')
         RETURNING id`,
        [`TEST-DISB-OWNER-${suffix}`],
      );
      const property = await client.query<{ id: number }>(
        `INSERT INTO properties (code, owner_id, name, address, locality)
         VALUES ($1, $2, 'QA disbursement property', 'QA address', 'QA')
         RETURNING id`,
        [`TEST-DISB-PROP-${suffix}`, owner.rows[0].id],
      );
      const unit = await client.query<{ id: number }>(
        `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
         VALUES ('QA-UNIT', $1, 'QA disbursement unit', 'Appartement', 100000, 'OCCUPE')
         RETURNING id`,
        [property.rows[0].id],
      );
      const tenant = await client.query<{ id: number }>(
        `INSERT INTO tenants (code, name, first_name, phone, identity_type, identity_number)
         VALUES ($1, 'QA', 'Tenant', '0000000000', 'CNI', $2)
         RETURNING id`,
        [`TEST-DISB-TENANT-${suffix}`, `QA-ID-${suffix}`],
      );
      const lease = await client.query<{ id: number }>(
        `INSERT INTO leases
         (tenant_id, unit_id, start_date, agreed_rent, deposit_months, deposit_amount,
          advance_months, advance_amount, entry_fee, status)
         VALUES ($1, $2, '2035-12-01', 100000, 0, 0, 0, 0, 0, 'ACTIF')
         RETURNING id`,
        [tenant.rows[0].id, unit.rows[0].id],
      );
      await client.query(
        `INSERT INTO mandates
         (owner_id, property_id, start_date, duration_months, end_date, commission_percent, active)
         VALUES ($1, $2, '2035-12-01', 12, '2036-12-01', 10, TRUE)`,
        [owner.rows[0].id, property.rows[0].id],
      );
      await client.query(
        `INSERT INTO payments (lease_id, tenant_id, amount, paid_on, mode, kind, created_by)
         VALUES ($1, $2, 100000, '2035-12-10', 'ESPECES', 'LOYER', $3)`,
        [lease.rows[0].id, tenant.rows[0].id, adminId],
      );

      await ensureDisbursements(client, 2035, 12, [property.rows[0].id]);

      const disbursement = await client.query<{ expected_date: string }>(
        `SELECT expected_date::text
         FROM disbursements
         WHERE property_id = $1 AND year = 2035 AND month = 12`,
        [property.rows[0].id],
      );
      expect(disbursement.rows[0]?.expected_date).toBe('2036-01-15');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('keeps audit_log append-only', async () => {
    const inserted = await pool.query<{ id: number }>(
      `INSERT INTO audit_log (user_id, user_name, action, entity, entity_id, details)
       VALUES ($1, 'QA', 'TEST', 'qa', 1, '{}'::jsonb)
       RETURNING id`,
      [adminId],
    );
    await expect(pool.query(
      `UPDATE audit_log SET action = 'MODIFIED' WHERE id = $1`,
      [inserted.rows[0].id],
    )).rejects.toThrow();
    await expect(pool.query(
      `DELETE FROM audit_log WHERE id = $1`,
      [inserted.rows[0].id],
    )).rejects.toThrow();
  });
});
