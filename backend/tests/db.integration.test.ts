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

  async function createVacantUnit(label: string, rent = 100000): Promise<number> {
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const unit = await pool.query<{ id: number }>(
      `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
       VALUES ($1, $2, $3, 'Appartement', $4, 'VACANT')
       RETURNING id`,
      [`TEST-UNIT-${label}-${suffix}`, property.rows[0].id, `QA ${label}`, rent],
    );
    return unit.rows[0].id;
  }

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

  it('attribue atomiquement un logement à un nouveau locataire et génère ses quittances', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('attribution', 120000);
    const counterBefore = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    const response = await request(app)
      .post(`/api/logements/${unitId}/attribution`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        nouveauLocataire: {
          nom: 'Nouveau',
          prenom: 'Locataire',
          telephone: `+225${suffix}`.slice(0, 20),
          typeIdentite: 'CNI',
          numeroIdentite: `CNI-${suffix}`,
        },
        bail: {
          dateEntree: '2032-01-01',
          dateSortie: '2032-12-31',
          loyerConvenu: 120000,
          moisCaution: 2,
          montantCaution: 240000,
          moisAvance: 2,
          montantAvance: 240000,
          fraisEntree: 120000,
        },
        modeVersementEntree: 'COMBINE',
        fraisEntreeSplit: {
          nombreParties: 2,
          partDemarcheur: 60000,
          partProprietaire: 60000,
        },
      });

    expect(response.status).toBe(201);
    expect(response.body.bail.statut).toBe('ACTIF');
    expect(response.body.logement.statut).toBe('OCCUPE');
    expect(response.body.locataire.nom).toBe('Nouveau');
    expect(response.body.caution.montantVerse).toBe(240000);
    expect(response.body.paiements).toHaveLength(1);
    expect(response.body.paiements[0].montant).toBe(600000);
    expect(response.body.quittances).toHaveLength(1);
    expect(response.body.quittances[0].montant).toBe(600000);
    expect(response.body.quittances[0].motif).toContain('Caution 2 mois : 240000 FCFA');
    expect(response.body.quittances[0].motif).toContain('Avance 2 mois : 240000 FCFA');
    expect(response.body.quittances[0].motif).toContain("Frais d'entrée : 120000 FCFA");
    expect(response.body.quittances[0].montantEnLettres).toContain('six cents mille');
    expect(response.body.echeances).toHaveLength(12);
    expect(response.body.echeances[0].montantPaye).toBe(120000);
    expect(response.body.echeances[0].statut).toBe('SOLDEE');
    expect(response.body.echeances[1].statut).toBe('SOLDEE');
    expect(response.body.echeances[2].statut).toBe('A_ECHOIR');
    expect(response.body.fraisEntree.montantTotal).toBe(120000);
    expect(response.body.fraisEntree.partDemarcheur).toBe(60000);
    expect(response.body.journal.some((entry: { action: string }) => entry.action === 'ATTRIBUTION')).toBe(true);

    const stored = await pool.query<{
      unit_status: string;
      lease_count: number;
      due_count: number;
      receipt_count: number;
    }>(
      `SELECT
         (SELECT status FROM units WHERE id = $1) AS unit_status,
         (SELECT COUNT(*)::int FROM leases WHERE unit_id = $1 AND status = 'ACTIF') AS lease_count,
         (SELECT COUNT(*)::int FROM due_dates WHERE lease_id = $2) AS due_count,
         (SELECT COUNT(*)::int FROM receipts WHERE unit_id = $1) AS receipt_count`,
      [unitId, response.body.bail.id],
    );
    expect(stored.rows[0].unit_status).toBe('OCCUPE');
    expect(stored.rows[0].lease_count).toBe(1);
    expect(stored.rows[0].due_count).toBe(12);
    expect(stored.rows[0].receipt_count).toBe(1);
    const counterAfter = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    expect(Number(counterAfter.rows[0].next_number)).toBe(Number(counterBefore.rows[0].next_number) + 1);
  });

  it('convertit un candidat accepté en locataire lors de l’attribution', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('candidat', 90000);
    const candidate = await pool.query<{ id: number }>(
      `INSERT INTO candidates
       (name, first_name, phone, target_unit_id, visit_date, visit_time, contact_channel,
        agent_id, visit_status, created_by)
       VALUES ('Candidat', 'Accepté', '0700000000', $1, '2032-01-02', '10:00', 'APPEL',
               $2, 'ACCEPTEE', $2)
       RETURNING id`,
      [unitId, adminId],
    );
    await pool.query(
      `INSERT INTO visit_payments (candidate_id, amount, paid_on, mode, created_by)
       VALUES ($1, 5000, '2032-01-02', 'ESPECES', $2)`,
      [candidate.rows[0].id, adminId],
    );

    const response = await request(app)
      .post(`/api/logements/${unitId}/attribution`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        candidatId: candidate.rows[0].id,
        bail: {
          dateEntree: '2032-02-01',
          loyerConvenu: 90000,
          moisCaution: 1,
          montantCaution: 90000,
          moisAvance: 1,
          montantAvance: 90000,
          fraisEntree: 90000,
        },
        modeVersementEntree: 'SEPARE',
        fraisEntreeSplit: {
          nombreParties: 2,
          partDemarcheur: 45000,
          partProprietaire: 45000,
        },
      });

    expect(response.status).toBe(201);
    expect(response.body.locataire.nom).toBe('Candidat');
    expect(response.body.locataire.prenom).toBe('Accepté');
    expect(response.body.paiements).toHaveLength(3);
    expect(response.body.quittances).toHaveLength(3);
    expect(response.body.quittances.map((quittance: { montant: number }) => quittance.montant))
      .toEqual([90000, 90000, 90000]);
    expect(response.body.quittances.map((quittance: { motif: string }) => quittance.motif))
      .toEqual(expect.arrayContaining([
        expect.stringContaining('Caution : 90000 FCFA'),
        expect.stringContaining('Avance : 90000 FCFA'),
        expect.stringContaining("Frais d'entrée : 90000 FCFA"),
      ]));
    const converted = await pool.query<{ converted: boolean; tenant_id: number }>(
      'SELECT converted, tenant_id FROM candidates WHERE id = $1',
      [candidate.rows[0].id],
    );
    expect(converted.rows[0].converted).toBe(true);
    expect(Number(converted.rows[0].tenant_id)).toBe(response.body.locataire.id);
  });

  it('libère un logement, retient les travaux et signale les impayés sans les déduire', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('liberation', 100000);
    const assigned = await request(app)
      .post(`/api/logements/${unitId}/attribution`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        locataireId: tenantId,
        bail: {
          dateEntree: '2032-01-01',
          loyerConvenu: 100000,
          moisCaution: 2,
          montantCaution: 200000,
          moisAvance: 2,
          montantAvance: 200000,
          fraisEntree: 0,
        },
        modeVersementEntree: 'COMBINE',
      });
    expect(assigned.status).toBe(201);

    const released = await request(app)
      .post(`/api/logements/${unitId}/liberation`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        dateSortie: '2032-06-30',
        loyerDemande: 110000,
        travauxRemiseEnEtat: {
          description: 'Remise en état peinture',
          montant: 50000,
          date: '2032-06-30',
          accordProprietaire: true,
          justificatifs: ['Devis QA'],
        },
        etatDesLieuxSortie: {
          type: 'SORTIE',
          date: '2032-06-30',
          observations: 'État des lieux de sortie QA',
        },
      });

    expect(released.status).toBe(200);
    expect(released.body.bail.statut).toBe('TERMINE');
    expect(released.body.logement.statut).toBe('VACANT');
    expect(released.body.caution.montantRestitue).toBe(150000);
    expect(released.body.travauxDeduits).toBe(50000);
    expect(released.body.impayesSortie.existe).toBe(true);
    expect(released.body.impayesSortie.montantTotal).toBe(400000);
    expect(released.body.alerteImpayes).toContain('impayée');
    expect(released.body.journal.action).toBe('LIBERATION');

    const stored = await pool.query<{
      unit_status: string;
      release_date: string;
      lease_status: string;
      refunded: number;
      work_count: number;
      inspection_count: number;
    }>(
      `SELECT
         (SELECT status FROM units WHERE id = $1) AS unit_status,
         (SELECT release_date::text FROM units WHERE id = $1) AS release_date,
         (SELECT status FROM leases WHERE id = $2) AS lease_status,
         (SELECT amount_refunded FROM deposits WHERE lease_id = $2) AS refunded,
         (SELECT COUNT(*)::int FROM works WHERE lease_id = $2 AND is_make_good = TRUE) AS work_count,
         (SELECT COUNT(*)::int FROM inspections WHERE lease_id = $2 AND kind = 'SORTIE') AS inspection_count`,
      [unitId, assigned.body.bail.id],
    );
    expect(stored.rows[0].unit_status).toBe('VACANT');
    expect(stored.rows[0].release_date).toBe('2032-06-30');
    expect(stored.rows[0].lease_status).toBe('TERMINE');
    expect(Number(stored.rows[0].refunded)).toBe(150000);
    expect(stored.rows[0].work_count).toBe(1);
    expect(stored.rows[0].inspection_count).toBe(1);
  });

  it('annule toute attribution si une écriture échoue au milieu de la transaction', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('rollback', 7777777);
    const counterBefore = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    await pool.query(`
      CREATE OR REPLACE FUNCTION test_force_assignment_error()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.amount = 7777777 THEN
          RAISE EXCEPTION 'Forced QA assignment failure';
        END IF;
        RETURN NEW;
      END;
      $$;
    `);
    await pool.query(`DROP TRIGGER IF EXISTS test_force_assignment_error_trigger ON receipts`);
    await pool.query(`
      CREATE TRIGGER test_force_assignment_error_trigger
      BEFORE INSERT ON receipts
      FOR EACH ROW EXECUTE FUNCTION test_force_assignment_error()
    `);

    try {
      const failed = await request(app)
        .post(`/api/logements/${unitId}/attribution`)
        .set('Authorization', `Bearer ${adminSession}`)
        .send({
          locataireId: tenantId,
          bail: {
            dateEntree: '2032-07-01',
            loyerConvenu: 7777777,
            moisCaution: 0,
            montantCaution: 0,
            moisAvance: 1,
            montantAvance: 7777777,
            fraisEntree: 0,
          },
          modeVersementEntree: 'SEPARE',
        });
      expect(failed.status).toBe(500);

      const counterAfter = await pool.query<{ next_number: number }>(
        `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
      );
      expect(Number(counterAfter.rows[0].next_number)).toBe(Number(counterBefore.rows[0].next_number));
      const stored = await pool.query<{
        unit_status: string;
        lease_count: number;
        due_count: number;
        payment_count: number;
      }>(
        `SELECT
           (SELECT status FROM units WHERE id = $1) AS unit_status,
           (SELECT COUNT(*)::int FROM leases WHERE unit_id = $1) AS lease_count,
           (SELECT COUNT(*)::int FROM due_dates d JOIN leases l ON l.id = d.lease_id WHERE l.unit_id = $1) AS due_count,
           (SELECT COUNT(*)::int FROM payments p JOIN leases l ON l.id = p.lease_id WHERE l.unit_id = $1) AS payment_count`,
        [unitId],
      );
      expect(stored.rows[0].unit_status).toBe('VACANT');
      expect(stored.rows[0].lease_count).toBe(0);
      expect(stored.rows[0].due_count).toBe(0);
      expect(stored.rows[0].payment_count).toBe(0);
    } finally {
      await pool.query(`DROP TRIGGER IF EXISTS test_force_assignment_error_trigger ON receipts`);
      await pool.query(`DROP FUNCTION IF EXISTS test_force_assignment_error()`);
    }
  }, 30000);

  it('attribue 20 logements en parallèle avec des numéros de quittance uniques', async () => {
    const app = createApp(pool);
    const units = await Promise.all(Array.from({ length: 20 }, (_, index) =>
      createVacantUnit(`parallele-${index}`, 50000),
    ));
    const counterBefore = await pool.query<{ next_number: number }>(
      `SELECT next_number FROM receipt_counter WHERE singleton = TRUE`,
    );
    const firstNumber = Number(counterBefore.rows[0].next_number);
    const responses = await Promise.all(units.map((unitId) =>
      request(app)
        .post(`/api/logements/${unitId}/attribution`)
        .set('Authorization', `Bearer ${adminSession}`)
        .send({
          locataireId: tenantId,
          bail: {
            dateEntree: '2033-01-01',
            loyerConvenu: 50000,
            moisCaution: 1,
            montantCaution: 50000,
            moisAvance: 0,
            montantAvance: 0,
            fraisEntree: 0,
          },
          modeVersementEntree: 'SEPARE',
        }),
    ));

    expect(responses.every((response) => response.status === 201)).toBe(true);
    const numbers = responses
      .map((response) => response.body.quittances?.[0]?.numero)
      .filter((number): number is number => Number.isInteger(number))
      .sort((a, b) => a - b);
    expect(numbers).toHaveLength(20);
    expect(new Set(numbers).size).toBe(20);
    expect(numbers[0]).toBe(firstNumber);
    expect(numbers[19] - numbers[0]).toBe(19);
    const stored = await pool.query<{ occupied: number; leases: number }>(
      `SELECT
         (SELECT COUNT(*)::int FROM units WHERE id = ANY($1::bigint[]) AND status = 'OCCUPE') AS occupied,
         (SELECT COUNT(*)::int FROM leases WHERE unit_id = ANY($1::bigint[]) AND status = 'ACTIF') AS leases`,
      [units],
    );
    expect(stored.rows[0].occupied).toBe(20);
    expect(stored.rows[0].leases).toBe(20);
  }, 30000);

  it('refuse attribution et libération à un rôle sans droit locataires', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('droits', 100000);
    const assignment = await request(app)
      .post(`/api/logements/${unitId}/attribution`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({
        locataireId: tenantId,
        bail: {
          dateEntree: '2034-01-01',
          loyerConvenu: 100000,
          moisCaution: 0,
          montantCaution: 0,
          moisAvance: 0,
          montantAvance: 0,
          fraisEntree: 0,
        },
      });
    expect(assignment.status).toBe(403);
    const release = await request(app)
      .post(`/api/logements/${unitId}/liberation`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ dateSortie: '2034-01-31' });
    expect(release.status).toBe(403);
  });
});
