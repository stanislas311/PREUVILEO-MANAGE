import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API propriétés et logements', () => {
  it('convertit les identifiants et montants PostgreSQL entiers en modèles front', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{
          id: '32',
          code: 'PROP-32',
          owner_id: '8',
          name: 'Résidence',
          address: 'Bonoua',
          locality: 'Bonoua',
          archived: false,
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{
          id: '51',
          code: 'LOT-1',
          property_id: '32',
          designation: 'Lot 1',
          unit_type: 'Studio',
          monthly_rent: '75000',
          status: 'VACANT',
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerProprietesEtLogementsApi } = await import('@/api/properties');
    const result = await chargerProprietesEtLogementsApi();

    expect(result.proprietes[0].id).toBe(32);
    expect(result.proprietes[0].nombreLogements).toBe(1);
    expect(result.logements[0]).toMatchObject({
      id: 51,
      proprieteId: 32,
      loyerMensuel: 75000,
      statut: 'VACANT',
    });
  });
});
