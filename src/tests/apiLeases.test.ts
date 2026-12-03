import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API baux', () => {
  it('convertit les montants BIGINT et dates PostgreSQL en bail front', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        id: '98',
        tenant_id: '106',
        unit_id: '51',
        start_date: '2026-12-01',
        end_date: null,
        agreed_rent: '75000',
        deposit_months: 2,
        deposit_amount: '150000',
        advance_months: 2,
        advance_amount: '150000',
        entry_fee: '75000',
        status: 'ACTIF',
        created_at: '2026-12-01',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerBauxApi } = await import('@/api/leases');
    const leases = await chargerBauxApi();

    expect(leases[0]).toMatchObject({
      id: 98,
      locataireId: 106,
      logementId: 51,
      loyerConvenu: 75000,
      montantCaution: 150000,
      statut: 'ACTIF',
    });
  });
});
