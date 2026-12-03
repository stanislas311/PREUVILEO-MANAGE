import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const dossier = {
  id: '18',
  lease_id: '12',
  tenant_id: '106',
  opened_on: '2026-12-01',
  amount_due: '150000',
  current_stage: 'RELANCE',
  closed: false,
  issue: null,
  issue_date: null,
  issue_comment: null,
};

describe('API dossiers d’impayé', () => {
  it('charge, ouvre et fait avancer un dossier en respectant les routes serveur', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const updated = { id: '18', stage: 'SOMMATION', closed: false };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [dossier] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: dossier }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: updated }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const {
      avancerDossierImpayeApi,
      chargerDossiersImpayesApi,
      ouvrirDossierImpayeApi,
    } = await import('@/api/arrears');
    const loaded = await chargerDossiersImpayesApi();
    expect(loaded[0]).toMatchObject({
      id: 18,
      bailId: 12,
      montantDu: 150000,
      etapeActuelle: 'RELANCE',
      fraisProcedure: 0,
    });

    await ouvrirDossierImpayeApi(12, '2026-12-01');
    const result = await avancerDossierImpayeApi(18, {
      stage: 'SOMMATION',
      stageDate: '2026-12-02',
      document: 'sommation.pdf',
      comment: 'Acte préparé',
    });
    expect(result).toEqual({ id: 18, stage: 'SOMMATION', closed: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toBe('https://api.example.test/api/arrears/18/stage');
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({
      stage: 'SOMMATION',
      stageDate: '2026-12-02',
      document: 'sommation.pdf',
      comment: 'Acte préparé',
    });
  });
});
