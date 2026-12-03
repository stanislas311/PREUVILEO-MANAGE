import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API locataires', () => {
  it('convertit la fiche et les dates de pièce d’identité retournées par PostgreSQL', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        id: '106',
        code: 'TEN-106',
        name: 'Kouamé',
        first_name: 'Jean',
        phone: '07000000',
        secondary_phone: null,
        identity_type: 'Passeport',
        identity_number: 'P-123',
        identity_expiration: '2028-05-01',
        identity_issue_date: null,
        profession: 'Commerçant',
        created_at: '2026-12-01',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerLocatairesApi } = await import('@/api/tenants');
    const tenants = await chargerLocatairesApi();

    expect(tenants[0]).toMatchObject({
      id: 106,
      nom: 'Kouamé',
      prenom: 'Jean',
      typeIdentite: 'Passeport',
      numeroIdentite: 'P-123',
      dateExpirationPiece: '2028-05-01',
    });
  });
});
