import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const versement = {
  id: '32',
  owner_id: '7',
  property_id: '14',
  month: 11,
  year: 2026,
  rent_collected: '300000',
  agency_fee: '30000',
  commission_percent: 10,
  work_amount: '20000',
  amount_to_pay: '250000',
  expected_date: '2026-12-05',
  paid_date: null,
  payment_mode: null,
  reference: null,
  status: 'A_VERSER',
  validated_by: null,
};

describe('API versements', () => {
  it('convertit les montants BIGINT et valide un versement via l’API', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const settled = {
      ...versement,
      paid_date: '2026-12-04',
      payment_mode: 'VIREMENT',
      reference: 'TRX-123',
      status: 'VERSE',
      validated_by: '3',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [versement] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: settled }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerVersementsApi, validerVersementApi } = await import('@/api/disbursements');
    const loaded = await chargerVersementsApi();
    expect(loaded[0]).toMatchObject({
      id: 32,
      proprieteId: 14,
      loyersEncaisses: 300000,
      fraisAgence: 30000,
      montantAVerser: 250000,
      statut: 'A_VERSER',
    });

    const updated = await validerVersementApi(32, {
      dateVersement: '2026-12-04',
      mode: 'VIREMENT',
      reference: 'TRX-123',
    });
    expect(updated).toMatchObject({
      id: 32,
      statut: 'VERSE',
      dateVersement: '2026-12-04',
      mode: 'VIREMENT',
      valideParId: 3,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.example.test/api/disbursements/32/settle');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      paidDate: '2026-12-04',
      paymentMode: 'VIREMENT',
      reference: 'TRX-123',
    });
  });
});
