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

  it('enregistre une révision de loyer avec la date d’effet du contrat', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        id: '5',
        bailId: '98',
        ancienLoyer: 75000,
        nouveauLoyer: 80000,
        dateEffet: '2027-01-01',
        motif: 'Révision annuelle',
        utilisateurId: '1',
        dateCreation: '2026-12-09T10:00:00.000Z',
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { reviserLoyerApi } = await import('@/api/leases');
    const revision = await reviserLoyerApi(98, {
      nouveauLoyer: 80000,
      dateEffet: '2027-01-01',
      motif: 'Révision annuelle',
    });
    expect(revision).toMatchObject({
      bailId: 98,
      ancienLoyer: 75000,
      nouveauLoyer: 80000,
      dateEffet: '2027-01-01',
      motif: 'Révision annuelle',
    });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/leases/98/revision');
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      nouveauLoyer: 80000,
      dateEffet: '2027-01-01',
      motif: 'Révision annuelle',
    });
  });
});
