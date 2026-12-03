import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API rapports', () => {
  it('convertit la synthèse financière cumulée depuis les montants BIGINT', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        rent_collected: '1250000',
        deposits_collected: '300000',
        disbursements: '850000',
        leases: 12,
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerSyntheseFinanciereApi } = await import('@/api/reports');
    await expect(chargerSyntheseFinanciereApi()).resolves.toEqual({
      loyersEncaisses: 1250000,
      cautionsEncaissees: 300000,
      versements: 850000,
      nombreBaux: 12,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/reports/financial-summary');
  });
});
