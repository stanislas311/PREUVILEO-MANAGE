import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API propriétaires', () => {
  it('charge les propriétaires paginés et convertit les champs PostgreSQL', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        id: 21,
        code: 'OWN-21',
        name: 'Kouassi',
        first_name: 'Awa',
        phone: '07000000',
        secondary_phone: null,
        address: 'Bonoua',
        payment_details: null,
        is_ramia_group: false,
        archived: false,
        created_at: '2026-12-01',
      }],
      pagination: { page: 1, limit: 100 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerProprietairesApi } = await import('@/api/owners');
    const owners = await chargerProprietairesApi();

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/owners?page=1&limit=100');
    expect(owners).toEqual([{
      id: 21,
      code: 'OWN-21',
      nom: 'Kouassi',
      prenom: 'Awa',
      telephone: '07000000',
      adresse: 'Bonoua',
      estRamiaGroup: false,
      archive: false,
      dateCreation: '2026-12-01',
    }]);
  });

  it('envoie une création au backend et retourne le propriétaire créé', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        id: 22,
        code: 'OWN-22',
        name: 'Diallo',
        first_name: null,
        phone: '05000000',
        secondary_phone: null,
        address: null,
        payment_details: null,
        is_ramia_group: true,
        created_at: '2026-12-02',
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { creerProprietaireApi } = await import('@/api/owners');
    const owner = await creerProprietaireApi({
      nom: 'Diallo',
      telephone: '05000000',
      estRamiaGroup: true,
    });

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/owners');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: 'Diallo',
      phone: '05000000',
      isRamiaGroup: true,
    });
    expect(owner.id).toBe(22);
    expect(owner.archive).toBe(false);
  });
});
