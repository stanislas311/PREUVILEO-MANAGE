import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API vacants et candidats', () => {
  it('charge les logements vacants et crée une visite avec les champs du contrat', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const unit = {
      id: '51',
      code: 'PAL-01',
      property_id: '14',
      designation: 'Studio A',
      unit_type: 'Studio',
      monthly_rent: '75000',
      status: 'VACANT',
      release_date: '2026-11-15',
    };
    const candidate = {
      id: '19',
      name: 'Yao',
      first_name: 'Aïcha',
      phone: '0700000000',
      target_unit_id: '51',
      visit_date: '2026-12-02',
      visit_time: '10:30:00',
      contact_channel: 'WHATSAPP',
      agent_id: '3',
      visit_status: 'PLANIFIEE',
      converted: false,
      tenant_id: null,
      created_by: '3',
      created_at: '2026-12-01T10:00:00.000Z',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [unit] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: candidate }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { ajouterCandidatApi, chargerVacantsApi } = await import('@/api/vacancies');
    const vacantUnits = await chargerVacantsApi();
    expect(vacantUnits[0]).toMatchObject({
      id: 51,
      proprieteId: 14,
      designation: 'Studio A',
      loyerMensuel: 75000,
      statut: 'VACANT',
    });

    const created = await ajouterCandidatApi({
      nom: 'Yao',
      prenom: 'Aïcha',
      telephone: '0700000000',
      logementViseId: 51,
      dateVisite: '2026-12-02',
      heureVisite: '10:30',
      canalContact: 'WHATSAPP',
      agentId: 3,
      encaissementVisiteId: undefined,
    });
    expect(created).toMatchObject({
      id: 19,
      logementViseId: 51,
      statutVisite: 'PLANIFIEE',
      agentId: 3,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.example.test/api/candidates');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      name: 'Yao',
      firstName: 'Aïcha',
      phone: '0700000000',
      targetUnitId: 51,
      visitDate: '2026-12-02',
      visitTime: '10:30',
      contactChannel: 'WHATSAPP',
    });
  });
});
