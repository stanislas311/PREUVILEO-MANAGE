import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const receipt = {
  id: '601',
  number: '4521',
  payment_id: '98',
  issued_on: '2026-12-01',
  tenant_id: '106',
  unit_id: '51',
  owner_id: '7',
  covered_period: 'Décembre 2026',
  amount: '75000',
  amount_words: 'soixante-quinze mille francs CFA',
  advance_amount: '0',
  balance_amount: '0',
  mode: 'ESPECES',
  reference_mm: null,
  remaining_balance: '0',
  cancelled: false,
  duplicate: false,
};

describe('API paiements et quittances', () => {
  it('utilise la répartition serveur et retourne la quittance créée', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        affectations: [{ echeanceId: '44', montant: '75000' }],
        surplusAvance: 0,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { paymentId: '98', receipt },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { creerPaiementApi } = await import('@/api/payments');
    const result = await creerPaiementApi({
      leaseId: 12,
      tenantId: 106,
      amount: 75000,
      paidOn: '2026-12-01',
      mode: 'ESPECES',
      confirmerDoublon: false,
      utilisateurSaisieId: 3,
    });

    expect(result.payment.id).toBe(98);
    expect(result.receipt.numero).toBe(4521);
    expect(result.allocations).toEqual([{ echeanceId: 44, montant: 75000 }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/payments/preview');
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.example.test/api/payments');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
      leaseId: 12,
      tenantId: 106,
      confirmerDoublon: false,
    });
  });

  it('préserve le code serveur du doublon pour demander confirmation', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ affectations: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        error: { code: 'PAYMENT_DUPLICATE', message: 'Un paiement similaire existe.' },
      }), { status: 409, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { creerPaiementApi } = await import('@/api/payments');
    await expect(creerPaiementApi({
      leaseId: 12,
      tenantId: 106,
      amount: 75000,
      paidOn: '2026-12-01',
      mode: 'ESPECES',
      confirmerDoublon: false,
      utilisateurSaisieId: 3,
    })).rejects.toMatchObject({ code: 'PAYMENT_DUPLICATE', status: 409 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
