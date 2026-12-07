import { afterEach, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '../src/app.js';

const authenticatedUser = {
  user_id: 7,
  name: 'Test',
  first_name: 'Agent',
  identifier: 'agent.test',
  role_id: 2,
  role_name: 'Agent',
  protected_role: false,
  must_change_password: false,
  allowed_property_ids: [],
  active: true,
  locked: false,
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('API authentication and access control', () => {
  it('serves the OpenAPI specification and bundled Swagger UI locally', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const app = createApp(pool);
    const specification = await request(app).get('/api/openapi.yaml');
    const documentation = await request(app).get('/api/docs/');

    expect(specification.status).toBe(200);
    expect(specification.text).toContain('openapi: 3.1.0');
    expect(documentation.status).toBe(200);
    expect(documentation.text).toContain('swagger-ui');
    await pool.end();
  });

  it('rejects requests without a bearer session', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const response = await request(createApp(pool)).get('/api/properties');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
    await pool.end();
  });

  it('returns 403 when the user has no read right for the module', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const query = vi.spyOn(pool, 'query');
    query.mockResolvedValueOnce({ rows: [authenticatedUser], rowCount: 1 } as never);
    query.mockResolvedValueOnce({ rows: [{ module: 'LOGEMENTS', level: 'AUCUN' }], rowCount: 1 } as never);

    const response = await request(createApp(pool))
      .get('/api/properties')
      .set('Authorization', 'Bearer test-token');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(query).toHaveBeenCalledTimes(2);
    await pool.end();
  });

  it('allows a user with read access to list properties', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const query = vi.spyOn(pool, 'query');
    query.mockResolvedValueOnce({ rows: [authenticatedUser], rowCount: 1 } as never);
    query.mockResolvedValueOnce({ rows: [{ module: 'LOGEMENTS', level: 'LECTURE' }], rowCount: 1 } as never);
    query.mockResolvedValueOnce({ rows: [{ id: 21, name: 'Résidence' }], rowCount: 1 } as never);

    const response = await request(createApp(pool))
      .get('/api/properties')
      .set('Authorization', 'Bearer test-token');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([{ id: 21, name: 'Résidence' }]);
    expect(query).toHaveBeenCalledTimes(3);
    await pool.end();
  });

  it('limits tenant reads to the authenticated user property scope', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const query = vi.spyOn(pool, 'query');
    query.mockResolvedValueOnce({
      rows: [{ ...authenticatedUser, allowed_property_ids: [99] }],
      rowCount: 1,
    } as never);
    query.mockResolvedValueOnce({
      rows: [{ module: 'LOCATAIRES', level: 'LECTURE' }],
      rowCount: 1,
    } as never);
    query.mockResolvedValueOnce({
      rows: [{ id: 12, name: 'Tenant' }],
      rowCount: 1,
    } as never);

    const response = await request(createApp(pool))
      .get('/api/tenants')
      .set('Authorization', 'Bearer test-token');

    expect(response.status).toBe(200);
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('u.property_id = ANY($1::bigint[])'),
      [[99], 50, 0],
    );
    await pool.end();
  });

  it('lists due dates filtered by month and year within the property scope', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://test:test@localhost:5432/test');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const query = vi.spyOn(pool, 'query');
    query.mockResolvedValueOnce({ rows: [authenticatedUser], rowCount: 1 } as never);
    query.mockResolvedValueOnce({
      rows: [{ module: 'PAIEMENTS', level: 'LECTURE' }],
      rowCount: 1,
    } as never);
    query.mockResolvedValueOnce({
      rows: [{
        id: 5,
        lease_id: 2,
        month: 10,
        year: 2026,
        amount: 100000,
        due_date: '2026-10-10',
        paid_amount: 0,
        status: 'A_ECHOIR',
        penalty: 0,
      }],
      rowCount: 1,
    } as never);

    const response = await request(createApp(pool))
      .get('/api/echeances?month=10&year=2026')
      .set('Authorization', 'Bearer test-token');

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({ id: 5, lease_id: 2, month: 10, year: 2026 });
    expect(response.body.pagination).toEqual({ page: 1, limit: 50 });
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('FROM due_dates d'),
      [[], null, 10, 2026, 50, 0],
    );
    await pool.end();
  });
});
