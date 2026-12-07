import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API échéances', () => {
  it('convertit les échéances PostgreSQL et transmet les filtres', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        id: '42',
        lease_id: '7',
        month: 10,
        year: 2026,
        amount: '100000',
        due_date: '2026-10-10',
        paid_amount: '40000',
        status: 'PARTIELLE',
        penalty: '0',
      }],
      pagination: { page: 1, limit: 100 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerEcheancesApi } = await import('@/api/dueDates');
    const echeances = await chargerEcheancesApi({ leaseId: 7, month: 10, year: 2026 });

    expect(echeances[0]).toMatchObject({
      id: 42,
      bailId: 7,
      mois: 10,
      annee: 2026,
      montant: 100000,
      dateLimite: '2026-10-10',
      montantPaye: 40000,
      resteDu: 60000,
      statut: 'PARTIELLE',
      penalite: 0,
    });
    expect(fetchMock.mock.calls[0][0]).toContain('/echeances?');
    expect(fetchMock.mock.calls[0][0]).toContain('leaseId=7');
    expect(fetchMock.mock.calls[0][0]).toContain('month=10');
    expect(fetchMock.mock.calls[0][0]).toContain('year=2026');
  });
});
