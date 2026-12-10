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

  async function setOwnerApprovalThreshold(value: number): Promise<void> {
    await pool.query(
      `UPDATE app_settings
       SET config = jsonb_set(config, '{rules,seuilAccordTravauxFCFA}', to_jsonb($1::integer), true),
           updated_at = NOW()
       WHERE singleton = TRUE`,
      [value],
    );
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
    expect(response.body.quittances[0].motif).toContain('Caution 2 mois : 240 000 FCFA');
    expect(response.body.quittances[0].motif).toContain('Avance 2 mois : 240 000 FCFA');
    expect(response.body.quittances[0].motif).toContain("Frais d'entrée : 120 000 FCFA");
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
        expect.stringContaining('Caution : 90 000 FCFA'),
        expect.stringContaining('Avance : 90 000 FCFA'),
        expect.stringContaining("Frais d'entrée : 90 000 FCFA"),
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

  it('liste, crée et modifie des travaux avec les champs du contrat', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('api-works', 90000);
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const propertyId = property.rows[0].id;

    const created = await request(app)
      .post('/api/travaux')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        logementId: unitId,
        proprieteId: propertyId,
        nature: 'Peinture',
        description: 'Réfection QA des murs',
        montant: 45000,
        date: '2033-01-15',
        statut: 'EN_COURS',
        estRemiseEnEtat: false,
        accordProprietaire: true,
        justificatifs: ['Devis QA'],
      });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      logementId: unitId,
      proprieteId: propertyId,
      description: 'Réfection QA des murs',
      montant: 45000,
      date: '2033-01-15',
      statut: 'EN_COURS',
      estRemiseEnEtat: false,
      accordProprietaire: true,
      justificatifs: ['Devis QA'],
    });

    const listed = await request(app)
      .get(`/api/works?logementId=${unitId}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listed.status).toBe(200);
    expect(listed.body.total).toBe(1);
    expect(listed.body.data[0].id).toBe(created.body.data.id);

    const updated = await request(app)
      .put(`/api/works/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        logementId: unitId,
        proprieteId: propertyId,
        nature: 'Peinture',
        description: 'Réfection QA terminée',
        montant: 47000,
        date: '2033-01-16',
        statut: 'TERMINE',
        estRemiseEnEtat: false,
        accordProprietaire: true,
        justificatifs: ['Devis QA', 'Facture QA'],
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      description: 'Réfection QA terminée',
      montant: 47000,
      date: '2033-01-16',
      statut: 'TERMINE',
      justificatifs: ['Devis QA', 'Facture QA'],
    });

    const invalidLease = await request(app)
      .post('/api/works')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        unitId,
        propertyId,
        description: 'Travaux avec bail incohérent',
        amount: 10000,
        workDate: '2033-01-17',
        isMakeGood: true,
        leaseId,
      });
    expect(invalidLease.status).toBe(422);
    expect(invalidLease.body.error.code).toBe('LEASE_UNIT_MISMATCH');

    const auditEntry = await pool.query(
      `SELECT action FROM audit_log
       WHERE entity = 'works' AND entity_id = $1
       ORDER BY id DESC LIMIT 1`,
      [created.body.data.id],
    );
    expect(auditEntry.rows[0]?.action).toBe('MODIFICATION');
  });

  it('refuse la lecture et la modification des travaux à un rôle sans droit', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('api-works-rights', 90000);
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const propertyId = property.rows[0].id;
    const body = {
      logementId: unitId,
      proprieteId: propertyId,
      nature: 'Plomberie',
      description: 'Travaux de contrôle des droits',
      montant: 30000,
      date: '2036-01-12',
      statut: 'EN_COURS',
      estRemiseEnEtat: false,
      accordProprietaire: true,
      justificatifs: ['Devis droits'],
    };

    const created = await request(app)
      .post('/api/travaux')
      .set('Authorization', `Bearer ${adminSession}`)
      .send(body);
    expect(created.status).toBe(201);

    const listed = await request(app)
      .get('/api/works')
      .set('Authorization', `Bearer ${agentSession}`);
    expect(listed.status).toBe(403);

    const createRefused = await request(app)
      .post('/api/travaux')
      .set('Authorization', `Bearer ${agentSession}`)
      .send(body);
    expect(createRefused.status).toBe(403);

    const updateRefused = await request(app)
      .put(`/api/works/${created.body.data.id}`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ ...body, description: 'Modification interdite' });
    expect(updateRefused.status).toBe(403);
  });

  it("applique le seuil d'accord du propriétaire à la création et à la modification", async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('api-works-approval', 90000);
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const propertyId = property.rows[0].id;
    const initial = await pool.query<{ threshold: number | null }>(
      `SELECT (config->'rules'->>'seuilAccordTravauxFCFA')::int AS threshold
       FROM app_settings WHERE singleton = TRUE`,
    );
    const payload = (montant: number, accordProprietaire: boolean) => ({
      logementId: unitId,
      proprieteId: propertyId,
      nature: 'Électricité',
      description: 'Travaux de contrôle du seuil',
      montant,
      date: '2036-02-10',
      statut: 'EN_COURS',
      estRemiseEnEtat: false,
      accordProprietaire,
      justificatifs: ['Devis seuil'],
    });

    try {
      await setOwnerApprovalThreshold(50000);

      const refusedCreate = await request(app)
        .post('/api/travaux')
        .set('Authorization', `Bearer ${adminSession}`)
        .send(payload(50000, false));
      expect(refusedCreate.status).toBe(422);
      expect(refusedCreate.body.error.code).toBe('OWNER_APPROVAL_REQUIRED');
      expect(refusedCreate.body.error.message).toContain('accord du propriétaire');

      const acceptedCreate = await request(app)
        .post('/api/travaux')
        .set('Authorization', `Bearer ${adminSession}`)
        .send(payload(50000, true));
      expect(acceptedCreate.status).toBe(201);
      const workId = acceptedCreate.body.data.id;

      const refusedUpdate = await request(app)
        .put(`/api/works/${workId}`)
        .set('Authorization', `Bearer ${adminSession}`)
        .send(payload(60000, false));
      expect(refusedUpdate.status).toBe(422);
      expect(refusedUpdate.body.error.code).toBe('OWNER_APPROVAL_REQUIRED');

      const acceptedUpdate = await request(app)
        .put(`/api/works/${workId}`)
        .set('Authorization', `Bearer ${adminSession}`)
        .send(payload(60000, true));
      expect(acceptedUpdate.status).toBe(200);

      await setOwnerApprovalThreshold(0);
      const refusedZero = await request(app)
        .post('/api/travaux')
        .set('Authorization', `Bearer ${adminSession}`)
        .send(payload(1, false));
      expect(refusedZero.status).toBe(422);
      expect(refusedZero.body.error.code).toBe('OWNER_APPROVAL_REQUIRED');
      expect(refusedZero.body.error.message).toContain('tous les travaux');
    } finally {
      await setOwnerApprovalThreshold(initial.rows[0]?.threshold ?? 0);
    }
  });

  it('exclut la remise en état et ne déduit que les travaux du mois et de la propriété', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const mainProperty = await client.query<{ id: number; owner_id: number }>(
        'SELECT id, owner_id FROM properties WHERE code = $1',
        [propertyCode],
      );
      const mainUnit = await client.query<{ id: number }>(
        'SELECT id FROM units WHERE code = $1',
        [unitCode],
      );
      const otherProperty = await client.query<{ id: number }>(
        `INSERT INTO properties (code, owner_id, name, address, locality)
         VALUES ($1, $2, 'QA autre propriété', 'QA adresse', 'QA')
         RETURNING id`,
        [`TEST-DISB-OTHER-PROP-${suffix}`, mainProperty.rows[0].owner_id],
      );
      const otherUnit = await client.query<{ id: number }>(
        `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
         VALUES ($1, $2, 'QA autre logement', 'Appartement', 90000, 'VACANT')
         RETURNING id`,
        [`TEST-DISB-OTHER-UNIT-${suffix}`, otherProperty.rows[0].id],
      );

      await client.query(
        `INSERT INTO works (unit_id, property_id, description, amount, work_date, status, is_make_good)
         VALUES
           ($1, $2, 'QA travaux ordinaires mars', 30000, '2036-03-10', 'TERMINE', FALSE),
           ($1, $2, 'QA remise en état mars', 20000, '2036-03-11', 'TERMINE', TRUE),
           ($1, $2, 'QA travaux ordinaires avril', 70000, '2036-04-10', 'TERMINE', FALSE),
           ($3, $4, 'QA travaux autre propriété mars', 50000, '2036-03-12', 'TERMINE', FALSE)`,
        [
          mainUnit.rows[0].id,
          mainProperty.rows[0].id,
          otherUnit.rows[0].id,
          otherProperty.rows[0].id,
        ],
      );

      await ensureDisbursements(client, 2036, 3, [
        mainProperty.rows[0].id,
        otherProperty.rows[0].id,
      ]);
      const march = await client.query<{ property_id: number; work_amount: number }>(
        `SELECT property_id, work_amount
         FROM disbursements
         WHERE year = 2036 AND month = 3 AND property_id = ANY($1::bigint[])
         ORDER BY property_id`,
        [[mainProperty.rows[0].id, otherProperty.rows[0].id]],
      );
      expect(march.rows).toEqual([
        { property_id: mainProperty.rows[0].id, work_amount: 30000 },
        { property_id: otherProperty.rows[0].id, work_amount: 50000 },
      ]);

      await ensureDisbursements(client, 2036, 4, [mainProperty.rows[0].id]);
      const april = await client.query<{ work_amount: number }>(
        `SELECT work_amount FROM disbursements
         WHERE year = 2036 AND month = 4 AND property_id = $1`,
        [mainProperty.rows[0].id],
      );
      expect(april.rows[0]?.work_amount).toBe(70000);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('révise le loyer sans toucher aux échéances générées et applique le nouveau loyer au renouvellement', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('revision', 100000);
    const createdLease = await request(app)
      .post('/api/leases')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        tenantId,
        unitId,
        startDate: '2034-01-01',
        endDate: '2034-12-31',
        agreedRent: 100000,
        depositMonths: 0,
        depositAmount: 0,
        advanceMonths: 0,
        advanceAmount: 0,
        entryFee: 0,
      });
    expect(createdLease.status).toBe(201);
    const revisionLeaseId = createdLease.body.data.id;

    const before = await pool.query<{ id: number; amount: number }>(
      `SELECT id, amount FROM due_dates WHERE lease_id = $1 ORDER BY due_date, id`,
      [revisionLeaseId],
    );
    expect(before.rows).toHaveLength(12);
    expect(before.rows.every((row) => Number(row.amount) === 100000)).toBe(true);

    const invalidDate = await request(app)
      .post(`/api/baux/${revisionLeaseId}/revision`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ nouveauLoyer: 120000, dateEffet: '2034-07-15', motif: 'Date invalide' });
    expect(invalidDate.status).toBe(400);

    const revised = await request(app)
      .post(`/api/baux/${revisionLeaseId}/revision`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ nouveauLoyer: 120000, dateEffet: '2034-07-01', motif: 'Révision QA' });
    expect(revised.status).toBe(201);
    expect(revised.body.data).toMatchObject({
      bailId: revisionLeaseId,
      ancienLoyer: 100000,
      nouveauLoyer: 120000,
      dateEffet: '2034-07-01',
      motif: 'Révision QA',
    });

    const leaseAfterRevision = await pool.query<{ agreed_rent: number }>(
      'SELECT agreed_rent FROM leases WHERE id = $1',
      [revisionLeaseId],
    );
    expect(Number(leaseAfterRevision.rows[0].agreed_rent)).toBe(120000);

    const afterRevision = await pool.query<{ id: number; amount: number }>(
      `SELECT id, amount FROM due_dates WHERE lease_id = $1 ORDER BY due_date, id`,
      [revisionLeaseId],
    );
    expect(afterRevision.rows).toEqual(before.rows);

    const history = await pool.query(
      `SELECT old_rent, new_rent, effective_date::text, reason
       FROM lease_rent_revisions WHERE lease_id = $1`,
      [revisionLeaseId],
    );
    expect(history.rows[0]).toMatchObject({
      old_rent: 100000,
      new_rent: 120000,
      effective_date: '2034-07-01',
      reason: 'Révision QA',
    });

    const revisionAudit = await pool.query(
      `SELECT action FROM audit_log
       WHERE entity = 'leases' AND entity_id = $1
       ORDER BY id DESC LIMIT 1`,
      [revisionLeaseId],
    );
    expect(revisionAudit.rows[0]?.action).toBe('REVISION');

    const renewed = await request(app)
      .post(`/api/leases/${revisionLeaseId}/renew`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ endDate: '2035-12-31' });
    expect(renewed.status).toBe(200);

    const afterRenewal = await pool.query<{ year: number; amount: number }>(
      `SELECT year, amount FROM due_dates WHERE lease_id = $1 ORDER BY due_date, id`,
      [revisionLeaseId],
    );
    expect(afterRenewal.rows).toHaveLength(24);
    const original = afterRenewal.rows.filter((row) => Number(row.year) === 2034);
    const renewedDueDates = afterRenewal.rows.filter((row) => Number(row.year) === 2035);
    expect(original.every((row) => Number(row.amount) === 100000)).toBe(true);
    expect(renewedDueDates).toHaveLength(12);
    expect(renewedDueDates.every((row) => Number(row.amount) === 120000)).toBe(true);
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
  it('gère les candidats et leur transformation avec le droit vacants', async () => {
    const app = createApp(pool);
    const unitId = await createVacantUnit('parcours-candidat', 75000);
    const created = await request(app)
      .post('/api/candidates')
      .set('Authorization', `Bearer ${agentSession}`)
      .send({
        name: 'Parcours',
        firstName: 'Candidat',
        phone: '0700000001',
        targetUnitId: unitId,
        visitDate: '2033-01-02',
        visitTime: '10:30',
        contactChannel: 'WHATSAPP',
      });
    expect(created.status).toBe(201);
    const candidateId = created.body.data.id;
    expect(created.body.data.statutVisite).toBe('PLANIFIEE');
    expect(created.body.data.logementViseId).toBe(unitId);

    const listed = await request(app)
      .get(`/api/candidates?logementViseId=${unitId}`)
      .set('Authorization', `Bearer ${agentSession}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data.some((item: { id: number }) => item.id === candidateId)).toBe(true);

    const accepted = await request(app)
      .patch(`/api/candidates/${candidateId}`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ statutVisite: 'ACCEPTEE' });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.statutVisite).toBe('ACCEPTEE');

    const fee = await request(app)
      .post(`/api/candidates/${candidateId}/frais-visite`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ montant: 5000, mode: 'ESPECES', date: '2033-01-02' });
    expect(fee.status).toBe(201);
    expect(fee.body.data.candidatId).toBe(candidateId);

    const converted = await request(app)
      .post(`/api/candidates/${candidateId}/transformation`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({
        bail: {
          dateEntree: '2033-02-01',
          loyerConvenu: 75000,
          moisCaution: 1,
          montantCaution: 75000,
          moisAvance: 0,
          montantAvance: 0,
          fraisEntree: 0,
        },
        modeVersementEntree: 'COMBINE',
      });
    expect(converted.status).toBe(201);
    expect(converted.body.locataire.nom).toBe('Parcours');
    const stored = await pool.query<{ converted: boolean; tenant_id: number }>(
      'SELECT converted, tenant_id FROM candidates WHERE id = $1',
      [candidateId],
    );
    expect(stored.rows[0].converted).toBe(true);
    expect(Number(stored.rows[0].tenant_id)).toBe(converted.body.locataire.id);
  });

  it('gère les utilisateurs avec mot de passe temporaire et protège la directrice', async () => {
    const app = createApp(pool);
    const role = await pool.query<{ id: number; protected: boolean }>(
      `SELECT id, protected FROM roles WHERE name = 'Agent'`,
    );
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const identifier = `utilisateur.${suffix}`;
    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        roleId: role.rows[0].id,
        name: 'Nouveau',
        firstName: 'Compte',
        identifier,
        allowedPropertyIds: [property.rows[0].id],
        droitsPersonnalises: [{ module: 'VACANTS', level: 'LECTURE' }],
      });
    expect(created.status).toBe(201);
    expect(typeof created.body.motDePasseTemporaire).toBe('string');
    expect(created.body.motDePasseTemporaire.length).toBeGreaterThan(10);
    expect(created.body.data.doitChangerMotDePasse).toBe(true);
    expect(created.body.data.identifiant).toBe(identifier);
    expect(created.body.data.proprietesAutorisees).toEqual([property.rows[0].id]);
    const userId = created.body.data.id;

    const updated = await request(app)
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ identifier: `${identifier}.modifie`, active: false });
    expect(updated.status).toBe(200);
    expect(updated.body.data.identifiant).toBe(`${identifier}.modifie`);
    expect(updated.body.data.actif).toBe(false);

    const audit = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(audit.status).toBe(200);
    const entry = audit.body.data.find(
      (item: { entity: string; entity_id: number; action: string }) =>
        item.entity === 'users' && item.entity_id === userId && item.action === 'CREATION',
    );
    expect(entry).toBeTruthy();
    const auditDetails = JSON.stringify(entry.details);
    expect(auditDetails).not.toContain(created.body.motDePasseTemporaire);
    expect(auditDetails).not.toMatch(/\$2[aby]\$/);

    const listedBeforeDelete = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listedBeforeDelete.status).toBe(200);
    expect(
      listedBeforeDelete.body.data.some((item: { id: number }) => item.id === userId),
    ).toBe(true);

    const deleted = await request(app)
      .delete(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(deleted.status).toBe(204);

    const listedAfterDelete = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listedAfterDelete.status).toBe(200);
    expect(
      listedAfterDelete.body.data.some((item: { id: number }) => item.id === userId),
    ).toBe(false);

    const deletionAudit = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(deletionAudit.status).toBe(200);
    const deletionEntry = deletionAudit.body.data.find(
      (item: { entity: string; entity_id: number; action: string }) =>
        item.entity === 'users' && item.entity_id === userId && item.action === 'SUPPRESSION',
    );
    expect(deletionEntry).toBeTruthy();

    const protectedDelete = await request(app)
      .delete(`/api/users/${adminId}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(protectedDelete.status).toBe(403);
    expect(protectedDelete.body.error.code).toBe('PROTECTED_USER');

    const forbidden = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${agentSession}`);
    expect(forbidden.status).toBe(403);

    const protectedUpdate = await request(app)
      .patch(`/api/users/${adminId}`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ active: false });
    expect(protectedUpdate.status).toBe(403);
    expect(protectedUpdate.body.error.code).toBe('PROTECTED_USER');

    const protectedRole = await pool.query<{ id: number }>(
      `SELECT id FROM roles WHERE protected = TRUE LIMIT 1`,
    );
    const rejected = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        roleId: protectedRole.rows[0].id,
        name: 'Directrice',
        firstName: 'Bis',
        identifier: `directrice.${suffix}`,
        allowedPropertyIds: [],
        droitsPersonnalises: [],
      });
    expect(rejected.status).toBe(422);
    expect(rejected.body.error.code).toBe('PROTECTED_ROLE');
  });

  it('réserve les actions sensibles et l’administration à la directrice', async () => {
    const app = createApp(pool);
    const managerRole = await pool.query<{ id: number }>(
      `SELECT id FROM roles WHERE name = 'Gestionnaire'`,
    );
    const managerPassword = await bcrypt.hash(`Manager-${suffix}-Test`, 10);
    const manager = await pool.query<{ id: number }>(
      `INSERT INTO users (role_id, name, first_name, identifier, password_hash)
       VALUES ($1, 'Manager', 'Test', $2, $3)
       ON CONFLICT (identifier) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [managerRole.rows[0].id, `manager.rights.${suffix}`, managerPassword],
    );
    const managerSession = `test-manager-rights-${suffix}`;
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [digestToken(managerSession), manager.rows[0].id],
    );
    await pool.query(
      `INSERT INTO user_permissions (user_id, module, level)
       VALUES ($1, 'PARAMETRES', 'MODIFICATION'),
              ($1, 'PAIEMENTS', 'MODIFICATION'),
              ($1, 'VERSEMENTS', 'MODIFICATION')
       ON CONFLICT (user_id, module) DO UPDATE SET level = EXCLUDED.level`,
      [manager.rows[0].id],
    );

    const managerSettings = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${managerSession}`);
    expect(managerSettings.status).toBe(200);

    const usersForbidden = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${managerSession}`);
    expect(usersForbidden.status).toBe(403);

    const payment = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ leaseId, tenantId, amount: 45678, paidOn: '2041-01-10', mode: 'ESPECES', kind: 'LOYER' });
    expect(payment.status).toBe(201);
    const cancelForbidden = await request(app)
      .post(`/api/payments/${payment.body.data.paymentId}/cancel`)
      .set('Authorization', `Bearer ${managerSession}`)
      .send({ reason: 'Tentative gestionnaire QA' });
    expect(cancelForbidden.status).toBe(403);
    expect(cancelForbidden.body.error.message).toContain('directrice');

    const disbursement = await pool.query<{ id: number }>(
      `INSERT INTO disbursements
         (owner_id, property_id, month, year, rent_collected, agency_fee, commission_percent,
          work_amount, amount_to_pay, expected_date, status)
       SELECT owner_id, id, 1, 2041, 100000, 0, 0, 0, 100000, '2041-02-15', 'A_VERSER'
       FROM properties WHERE code = $1
       ON CONFLICT (owner_id, property_id, year, month) DO UPDATE
         SET status = 'A_VERSER', paid_date = NULL, payment_mode = NULL, reference = NULL,
             validated_by = NULL
       RETURNING id`,
      [propertyCode],
    );
    const settleForbidden = await request(app)
      .post(`/api/disbursements/${disbursement.rows[0].id}/settle`)
      .set('Authorization', `Bearer ${managerSession}`)
      .send({ paidDate: '2041-02-15', paymentMode: 'VIREMENT', reference: 'QA' });
    expect(settleForbidden.status).toBe(403);
    expect(settleForbidden.body.error.message).toContain('directrice');

    const closureForbidden = await request(app)
      .post('/api/month-closures')
      .set('Authorization', `Bearer ${managerSession}`)
      .send({ year: 2041, month: 2 });
    expect(closureForbidden.status).toBe(403);
    expect(closureForbidden.body.error.message).toContain('directrice');

    const backupForbidden = await request(app)
      .get('/api/backups')
      .set('Authorization', `Bearer ${managerSession}`);
    expect(backupForbidden.status).toBe(403);

    const adminGrant = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        roleId: managerRole.rows[0].id,
        name: 'Admin',
        firstName: 'Interdit',
        identifier: `admin-interdit.${suffix}`,
        allowedPropertyIds: [],
        droitsPersonnalises: [{ module: 'ADMINISTRATION', level: 'MODIFICATION' }],
      });
    expect(adminGrant.status).toBe(422);
    expect(adminGrant.body.error.code).toBe('ADMINISTRATION_RESERVED');

    const roleGrant = await request(app)
      .post('/api/roles')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        name: `Rôle interdit ${suffix}`,
        permissions: [{ module: 'ADMINISTRATION', level: 'MODIFICATION' }],
      });
    expect(roleGrant.status).toBe(422);
    expect(roleGrant.body.error.code).toBe('ADMINISTRATION_RESERVED');
  });

  it('stocke les photos de propriété, impose le type réel et gère l’ordre', async () => {
    const app = createApp(pool);
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const propertyId = property.rows[0].id;
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('JFIF test')]);

    const first = await request(app)
      .post(`/api/properties/${propertyId}/photos`)
      .set('Authorization', `Bearer ${adminSession}`)
      .attach('fichier', jpeg, { filename: 'façade.jpg', contentType: 'image/jpeg' });
    expect(first.status).toBe(201);
    expect(first.body.data.estCouverture).toBe(true);
    expect(first.body.data.ordre).toBe(0);
    expect(first.body.data.nomFichier).toBe('façade.jpg');

    const second = await request(app)
      .post(`/api/properties/${propertyId}/photos`)
      .set('Authorization', `Bearer ${adminSession}`)
      .attach('fichier', jpeg, { filename: 'salon.jpg', contentType: 'image/jpeg' });
    expect(second.status).toBe(201);
    expect(second.body.data.estCouverture).toBe(false);
    expect(second.body.data.ordre).toBe(1);

    const listed = await request(app)
      .get(`/api/properties/${propertyId}/photos`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(2);

    const download = await request(app)
      .get(`/api/properties/${propertyId}/photos/${first.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('image/jpeg');
    expect(download.headers['content-disposition']).toContain('attachment');

    const cover = await request(app)
      .put(`/api/properties/${propertyId}/photos/${second.body.data.id}/cover`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(cover.status).toBe(200);
    expect(cover.body.data.estCouverture).toBe(true);

    const ordered = await request(app)
      .put(`/api/properties/${propertyId}/photos/order`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ ids: [second.body.data.id, first.body.data.id] });
    expect(ordered.status).toBe(200);
    expect(ordered.body.data.map((photo: { id: string; ordre: number }) => [photo.id, photo.ordre]))
      .toEqual([[second.body.data.id, 0], [first.body.data.id, 1]]);

    const refused = await request(app)
      .post(`/api/properties/${propertyId}/photos`)
      .set('Authorization', `Bearer ${adminSession}`)
      .attach('fichier', Buffer.from('pas une image'), { filename: 'faux.jpg', contentType: 'image/jpeg' });
    expect(refused.status).toBe(422);
    expect(refused.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');

    const removed = await request(app)
      .delete(`/api/properties/${propertyId}/photos/${first.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(removed.status).toBe(204);
  });

  it('gère les documents versionnés, le téléchargement forcé et l’audit', async () => {
    const app = createApp(pool);
    const pdf = Buffer.from('%PDF-1.4\n% document de test\n');
    const docx = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('archive zip word/document.xml sans macro'),
    ]);

    const created = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .attach('fichier', pdf, { filename: 'bail-signe.pdf', contentType: 'application/pdf' });
    expect(created.status).toBe(201);
    expect(created.body.data.version).toBe(1);
    expect(created.body.data.derniereVersion).toBe(true);
    expect(created.body.data.bailId).toBe(leaseId);

    const replaced = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .field('remplaceDocumentId', String(created.body.data.id))
      .attach('fichier', docx, {
        filename: 'bail-v2.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(replaced.status).toBe(201);
    expect(replaced.body.data.version).toBe(2);
    expect(replaced.body.data.versionPrecedenteId).toBe(created.body.data.id);
    expect(replaced.body.data.mimeType).toContain('wordprocessingml');

    const listed = await request(app)
      .get(`/api/documents?bailId=${leaseId}&categorie=BAIL`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(2);
    const firstVersion = listed.body.data.find(
      (document: { id: number }) => document.id === created.body.data.id,
    );
    expect(firstVersion.derniereVersion).toBe(false);

    const download = await request(app)
      .get(`/api/documents/${replaced.body.data.id}/download`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('wordprocessingml');
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(download.headers['x-content-type-options']).toBe('nosniff');
    expect(download.headers['cache-control']).toBe('no-store');

    const refusedMacro = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .attach('fichier', pdf, { filename: 'bail.docm', contentType: 'application/pdf' });
    expect(refusedMacro.status).toBe(422);
    expect(refusedMacro.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');

    const refusedLegacyWord = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .attach('fichier', pdf, { filename: 'bail.doc', contentType: 'application/msword' });
    expect(refusedLegacyWord.status).toBe(422);
    expect(refusedLegacyWord.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');

    const refusedFake = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .attach('fichier', Buffer.from('contenu texte'), { filename: 'faux.pdf', contentType: 'application/pdf' });
    expect(refusedFake.status).toBe(422);
    expect(refusedFake.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversized);
    const refusedSize = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${adminSession}`)
      .field('bailId', String(leaseId))
      .field('categorie', 'BAIL')
      .attach('fichier', oversized, { filename: 'immense.png', contentType: 'image/png' });
    expect(refusedSize.status).toBe(422);
    expect(refusedSize.body.error.code).toBe('FILE_TOO_LARGE');

    const forbidden = await request(app)
      .get(`/api/documents?bailId=${leaseId}`)
      .set('Authorization', `Bearer ${agentSession}`);
    expect(forbidden.status).toBe(403);

    const auditEntries = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(auditEntries.status).toBe(200);
    const documentAudit = auditEntries.body.data.filter(
      (entry: { entity: string; entity_id: number }) =>
        entry.entity === 'DOCUMENT' && [created.body.data.id, replaced.body.data.id].includes(entry.entity_id),
    );
    expect(documentAudit.some((entry: { action: string }) => entry.action === 'AJOUT')).toBe(true);
    expect(documentAudit.some((entry: { action: string }) => entry.action === 'REMPLACEMENT')).toBe(true);
    expect(documentAudit.some((entry: { action: string }) => entry.action === 'TELECHARGEMENT')).toBe(true);

    const removed = await request(app)
      .delete(`/api/documents/${replaced.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(removed.status).toBe(204);
    const afterDelete = await request(app)
      .get(`/api/documents?bailId=${leaseId}&categorie=BAIL`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(afterDelete.body.data.map((document: { id: number }) => document.id))
      .not.toContain(replaced.body.data.id);
  });

  it('génère des documents depuis un modèle, versionne les remplacements et refuse l’agent', async () => {
    const app = createApp(pool);
    const binaryParser = (
      response: NodeJS.ReadableStream,
      callback: (error: Error | null, body: Buffer) => void,
    ) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => callback(null, Buffer.concat(chunks)));
    };

    const templates = await request(app)
      .get('/api/document-templates?cible=BAIL')
      .set('Authorization', `Bearer ${adminSession}`);
    expect(templates.status).toBe(200);
    const model = templates.body.data.find((item: { code: string }) => item.code === 'RELANCE_IMPAYE');
    expect(model).toBeTruthy();

    const prepared = await request(app)
      .get(`/api/document-templates/${model.id}/prepare?bailId=${leaseId}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(prepared.status).toBe(200);
    expect(prepared.body.data.contenuHtml).toContain('Tenant');

    const generated = await request(app)
      .post('/api/documents/generated')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        bailId: leaseId,
        modeleId: model.id,
        contenuHtml: '<h1>Relance</h1><p>Merci de régulariser votre situation.</p>',
      });
    expect(generated.status).toBe(201);
    expect(generated.body.data.version).toBe(1);
    expect(generated.body.data.modeleId).toBe(model.id);
    expect(generated.body.data.categorie).toBe(model.categorie);
    expect(generated.body.data.contenuDisponible).toBe(true);

    const content = await request(app)
      .get(`/api/documents/${generated.body.data.id}/content`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(content.status).toBe(200);
    expect(content.body.data.contenuHtml).toContain('Merci de régulariser');

    const exportedPdf = await request(app)
      .get(`/api/documents/${generated.body.data.id}/export/pdf`)
      .set('Authorization', `Bearer ${adminSession}`)
      .buffer(true)
      .parse(binaryParser);
    expect(exportedPdf.status).toBe(200);
    expect(exportedPdf.headers['content-type']).toContain('application/pdf');
    expect(exportedPdf.body.subarray(0, 4).toString()).toBe('%PDF');

    const exportedDocx = await request(app)
      .get(`/api/documents/${generated.body.data.id}/export/docx`)
      .set('Authorization', `Bearer ${adminSession}`)
      .buffer(true)
      .parse(binaryParser);
    expect(exportedDocx.status).toBe(200);
    expect(exportedDocx.headers['content-type']).toContain('wordprocessingml');
    expect(exportedDocx.body.subarray(0, 2).toString()).toBe('PK');

    const replaced = await request(app)
      .post('/api/documents/generated')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({
        bailId: leaseId,
        modeleId: model.id,
        contenuHtml: '<h1>Relance</h1><p>Deuxième version du courrier.</p>',
        remplaceDocumentId: generated.body.data.id,
      });
    expect(replaced.status).toBe(201);
    expect(replaced.body.data.version).toBe(2);
    expect(replaced.body.data.versionPrecedenteId).toBe(generated.body.data.id);

    const listed = await request(app)
      .get(`/api/documents?bailId=${leaseId}&categorie=${encodeURIComponent(model.categorie)}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listed.status).toBe(200);
    const previous = listed.body.data.find((item: { id: number }) => item.id === generated.body.data.id);
    expect(previous.derniereVersion).toBe(false);

    const free = await request(app)
      .post('/api/documents/generated')
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ bailId: leaseId, contenuHtml: '<p>Document libre rédigé sans modèle.</p>', nomFichier: 'note-libre.docx' });
    expect(free.status).toBe(201);
    expect(free.body.data.modeleId).toBeNull();
    expect(free.body.data.categorie).toBe('Courrier');

    const forbidden = await request(app)
      .post('/api/documents/generated')
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ bailId: leaseId, contenuHtml: '<p>Texte interdit.</p>' });
    expect(forbidden.status).toBe(403);

    const updatedTemplate = await request(app)
      .put(`/api/document-templates/${model.id}`)
      .set('Authorization', `Bearer ${adminSession}`)
      .send({ contenuHtml: '<h1>Modèle de test</h1><p>Contenu modifié pour la vérification.</p>' });
    expect(updatedTemplate.status).toBe(200);
    expect(updatedTemplate.body.data.version).toBe(model.version + 1);

    const templateVersions = await request(app)
      .get(`/api/document-templates/${model.id}/versions`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(templateVersions.status).toBe(200);
    expect(templateVersions.body.data[0].version).toBe(model.version + 1);

    const restoredTemplate = await request(app)
      .post(`/api/document-templates/${model.id}/restore`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(restoredTemplate.status).toBe(200);
    expect(restoredTemplate.body.data.version).toBe(model.version + 2);
    expect(restoredTemplate.body.data.contenuHtml).toBe(model.contenuHtml);

    const refusedTemplate = await request(app)
      .put(`/api/document-templates/${model.id}`)
      .set('Authorization', `Bearer ${agentSession}`)
      .send({ contenuHtml: '<p>Modification interdite.</p>' });
    expect(refusedTemplate.status).toBe(403);
  });

  it('réserve la modification des modèles à la directrice et laisse un gestionnaire rédiger', async () => {
    const app = createApp(pool);
    const managerRole = await pool.query<{ id: number }>(
      `INSERT INTO roles (name, protected) VALUES ($1, FALSE) RETURNING id`,
      [`Test Paramètres ${suffix}`],
    );
    const managerRoleId = managerRole.rows[0].id;
    await pool.query(
      `INSERT INTO role_permissions (role_id, module, level)
       VALUES ($1, 'PARAMETRES', 'MODIFICATION'), ($1, 'LOCATAIRES', 'MODIFICATION')`,
      [managerRoleId],
    );
    const managerPassword = await bcrypt.hash(`Manager-${suffix}-Test`, 10);
    const manager = await pool.query<{ id: number }>(
      `INSERT INTO users (role_id, name, first_name, identifier, password_hash)
       VALUES ($1, 'Gestionnaire', 'Test', $2, $3)
       RETURNING id`,
      [managerRoleId, `manager.test.${suffix}`, managerPassword],
    );
    const managerSession = `test-manager-${suffix}`;
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [digestToken(managerSession), manager.rows[0].id],
    );

    const templates = await request(app)
      .get('/api/document-templates?cible=BAIL')
      .set('Authorization', `Bearer ${managerSession}`);
    expect(templates.status).toBe(200);
    const model = templates.body.data.find((item: { code: string }) => item.code === 'RELANCE_IMPAYE');
    expect(model).toBeTruthy();

    const refusedUpdate = await request(app)
      .put(`/api/document-templates/${model.id}`)
      .set('Authorization', `Bearer ${managerSession}`)
      .send({ contenuHtml: '<p>Modification interdite au gestionnaire.</p>' });
    expect(refusedUpdate.status).toBe(403);
    expect(refusedUpdate.body.error.code).toBe('FORBIDDEN');

    const refusedRestore = await request(app)
      .post(`/api/document-templates/${model.id}/restore`)
      .set('Authorization', `Bearer ${managerSession}`);
    expect(refusedRestore.status).toBe(403);
    expect(refusedRestore.body.error.code).toBe('FORBIDDEN');

    const generated = await request(app)
      .post('/api/documents/generated')
      .set('Authorization', `Bearer ${managerSession}`)
      .send({
        bailId: leaseId,
        modeleId: model.id,
        contenuHtml: '<h1>Relance</h1><p>Rédigée par le gestionnaire autorisé.</p>',
      });
    expect(generated.status).toBe(201);
    expect(generated.body.data.categorie).toBe(model.categorie);
    expect(generated.body.data.modeleId).toBe(model.id);
  });

  it('gère les pièces d’identité, le journal et le périmètre', async () => {
    const app = createApp(pool);
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('piece identite')]);

    const recto = await request(app)
      .post(`/api/tenants/${tenantId}/identity-documents`)
      .set('Authorization', `Bearer ${adminSession}`)
      .field('type', 'CNI')
      .field('cote', 'RECTO')
      .attach('fichier', jpeg, { filename: 'cni-recto.jpg', contentType: 'image/jpeg' });
    expect(recto.status).toBe(201);
    expect(recto.body.data.cote).toBe('RECTO');

    const verso = await request(app)
      .post(`/api/tenants/${tenantId}/identity-documents`)
      .set('Authorization', `Bearer ${adminSession}`)
      .field('type', 'CNI')
      .field('cote', 'VERSO')
      .attach('fichier', jpeg, { filename: 'cni-verso.jpg', contentType: 'image/jpeg' });
    expect(verso.status).toBe(201);
    expect(verso.body.data.cote).toBe('VERSO');

    const listed = await request(app)
      .get(`/api/tenants/${tenantId}/identity-documents`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(2);

    const download = await request(app)
      .get(`/api/tenants/${tenantId}/identity-documents/${recto.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('attachment');

    const withoutRight = await request(app)
      .get(`/api/tenants/${tenantId}/identity-documents`)
      .set('Authorization', `Bearer ${agentSession}`);
    expect(withoutRight.status).toBe(403);

    const managerRole = await pool.query<{ id: number }>(
      `SELECT id FROM roles WHERE name = 'Gestionnaire'`,
    );
    const otherProperty = await pool.query<{ id: number }>(
      `INSERT INTO properties (code, owner_id, name, address, locality)
       SELECT $1, owner_id, 'Autre propriété', 'Autre adresse', 'TEST'
       FROM properties WHERE code = $2
       RETURNING id`,
      [`TEST-OTHER-${suffix}`, propertyCode],
    );
    const scopedPassword = await bcrypt.hash(`Scope-${suffix}-Test`, 10);
    const scopedUser = await pool.query<{ id: number }>(
      `INSERT INTO users
         (role_id, name, first_name, identifier, password_hash, allowed_property_ids)
       VALUES ($1, 'Scope', 'Test', $2, $3, ARRAY[$4]::bigint[])
       RETURNING id`,
      [managerRole.rows[0].id, `scope.test.${suffix}`, scopedPassword, otherProperty.rows[0].id],
    );
    const scopedSession = `test-scope-${suffix}`;
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [digestToken(scopedSession), scopedUser.rows[0].id],
    );
    const outOfScope = await request(app)
      .get(`/api/tenants/${tenantId}/identity-documents`)
      .set('Authorization', `Bearer ${scopedSession}`);
    expect(outOfScope.status).toBe(403);

    const outOfScopeDocument = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${scopedSession}`)
      .field('locataireId', String(tenantId))
      .field('categorie', 'IDENTITE')
      .attach('fichier', jpeg, { filename: 'hors-perimetre.jpg', contentType: 'image/jpeg' });
    expect(outOfScopeDocument.status).toBe(403);

    const removed = await request(app)
      .delete(`/api/tenants/${tenantId}/identity-documents/${verso.body.data.id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(removed.status).toBe(204);
    const auditEntries = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminSession}`);
    const identityAudit = auditEntries.body.data.filter(
      (entry: { entity: string; entity_id: number }) =>
        entry.entity === 'PIECE_IDENTITE' && [recto.body.data.id, verso.body.data.id].includes(entry.entity_id),
    );
    expect(identityAudit.some((entry: { action: string }) => entry.action === 'AJOUT')).toBe(true);
    expect(identityAudit.some((entry: { action: string }) => entry.action === 'TELECHARGEMENT')).toBe(true);
    expect(identityAudit.some((entry: { action: string }) => entry.action === 'SUPPRESSION')).toBe(true);
  });

  it('gère les états des lieux et les justificatifs de travaux', async () => {
    const app = createApp(pool);
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('etat des lieux')]);
    const pdf = Buffer.from('%PDF-1.4\n% facture\n');

    const created = await request(app)
      .post(`/api/leases/${leaseId}/inspections`)
      .set('Authorization', `Bearer ${adminSession}`)
      .field('type', 'ENTREE')
      .field('date', '2026-01-01')
      .field('observations', 'Logement propre, compteurs relevés.')
      .attach('photos', jpeg, { filename: 'entree-1.jpg', contentType: 'image/jpeg' })
      .attach('photos', jpeg, { filename: 'entree-2.jpg', contentType: 'image/jpeg' });
    expect(created.status).toBe(201);
    expect(created.body.data.type).toBe('ENTREE');
    expect(created.body.data.fichiers).toHaveLength(2);

    const inspections = await request(app)
      .get(`/api/leases/${leaseId}/inspections`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(inspections.status).toBe(200);
    expect(inspections.body.data.some((item: { id: number }) => item.id === created.body.data.id)).toBe(true);

    const photoDownload = await request(app)
      .get(`/api/leases/${leaseId}/inspections/${created.body.data.id}/photos/${created.body.data.fichiers[0].id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(photoDownload.status).toBe(200);
    expect(photoDownload.headers['content-type']).toContain('image/jpeg');

    const unit = await pool.query<{ id: number }>(
      `SELECT u.id FROM leases l JOIN units u ON u.id = l.unit_id WHERE l.id = $1`,
      [leaseId],
    );
    const property = await pool.query<{ id: number }>(
      'SELECT id FROM properties WHERE code = $1',
      [propertyCode],
    );
    const work = await pool.query<{ id: number }>(
      `INSERT INTO works (unit_id, property_id, description, amount, work_date, status)
       VALUES ($1, $2, 'Réfection peinture', 50000, '2026-01-15', 'EN_COURS')
       RETURNING id`,
      [unit.rows[0].id, property.rows[0].id],
    );

    const workDocument = await request(app)
      .post(`/api/works/${work.rows[0].id}/documents`)
      .set('Authorization', `Bearer ${adminSession}`)
      .attach('fichier', pdf, { filename: 'facture.pdf', contentType: 'application/pdf' });
    expect(workDocument.status).toBe(201);
    expect(workDocument.body.data[0].nomFichier).toBe('facture.pdf');

    const workDocuments = await request(app)
      .get(`/api/works/${work.rows[0].id}/documents`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(workDocuments.status).toBe(200);
    expect(workDocuments.body.data).toHaveLength(1);

    const download = await request(app)
      .get(`/api/works/${work.rows[0].id}/documents/${workDocument.body.data[0].id}`)
      .set('Authorization', `Bearer ${adminSession}`);
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('attachment');

    const withoutRight = await request(app)
      .post(`/api/leases/${leaseId}/inspections`)
      .set('Authorization', `Bearer ${agentSession}`)
      .field('type', 'SORTIE')
      .field('date', '2026-12-31')
      .field('observations', 'Sortie');
    expect(withoutRight.status).toBe(403);
  });
});
