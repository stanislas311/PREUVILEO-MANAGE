import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const travaux = {
  id: '31',
  logementId: '56',
  proprieteId: '7',
  nature: 'Peinture',
  description: 'Réfection peinture salon',
  montant: '75000',
  date: '2026-12-03',
  statut: 'TERMINE',
  estRemiseEnEtat: true,
  bailId: '12',
  accordProprietaire: true,
  justificatifs: ['Devis QA'],
};

describe('Travaux API', () => {
  it('charge, crée et modifie des travaux avec les champs du contrat', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        page: 1,
        pageSize: 100,
        total: 1,
        data: [travaux],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: travaux }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { ...travaux, description: 'Réfection peinture chambre' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerTravauxApi, creerTravauxApi, modifierTravauxApi } = await import('@/api/works');
    const liste = await chargerTravauxApi({ proprieteId: 7 });
    expect(liste[0]).toMatchObject({
      id: 31,
      logementId: 56,
      proprieteId: 7,
      montant: 75000,
      statut: 'TERMINE',
      estRemiseEnEtat: true,
      bailId: 12,
      accordProprietaire: true,
      justificatifs: ['Devis QA'],
    });

    const donnees = {
      logementId: 56,
      proprieteId: 7,
      nature: 'Peinture',
      description: 'Réfection peinture salon',
      montant: 75000,
      date: '2026-12-03',
      statut: 'TERMINE' as const,
      estRemiseEnEtat: false,
      accordProprietaire: true,
      justificatifs: ['Devis QA'],
    };
    const cree = await creerTravauxApi(donnees);
    expect(cree.id).toBe(31);

    const modifie = await modifierTravauxApi(31, {
      ...donnees,
      description: 'Réfection peinture chambre',
    });
    expect(modifie.description).toBe('Réfection peinture chambre');

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/works?page=1&pageSize=100&proprieteId=7');
    expect(fetchMock.mock.calls[1][1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[2][0]).toBe('https://api.example.test/api/works/31');
    expect(fetchMock.mock.calls[2][1]?.method).toBe('PUT');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
      logementId: 56,
      proprieteId: 7,
      montant: 75000,
      date: '2026-12-03',
      statut: 'TERMINE',
      justificatifs: ['Devis QA'],
    });
  });
});
