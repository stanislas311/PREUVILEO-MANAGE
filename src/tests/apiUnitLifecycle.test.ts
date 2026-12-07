import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const bail = {
  id: '12',
  locataireId: '34',
  logementId: '56',
  dateEntree: '2026-12-01',
  dateSortie: null,
  loyerConvenu: '75000',
  moisCaution: 2,
  montantCaution: '150000',
  moisAvance: 2,
  montantAvance: '150000',
  fraisEntree: '75000',
  statut: 'ACTIF',
  dateCreation: '2026-12-01',
};

const logement = {
  id: '56',
  code: 'PAL-01',
  proprieteId: '7',
  designation: 'PAL-01',
  type: 'Studio',
  description: null,
  loyerMensuel: '75000',
  statut: 'OCCUPE',
  compteurEau: null,
  compteurElectricite: null,
  dateLiberation: null,
  etat: null,
  tauxCommissionSpecifique: null,
  aConfigurer: false,
};

const locataire = {
  id: '34',
  code: 'LOC-0034',
  nom: 'Koffi',
  prenom: 'Awa',
  telephone: '+2250700000000',
  telephoneSecondaire: null,
  typeIdentite: 'CNI',
  numeroIdentite: 'CI-123',
  dateExpirationPiece: null,
  dateDelivrancePiece: null,
  profession: null,
  dateCreation: '2026-12-01',
};

const journal = {
  id: '9',
  utilisateurId: '1',
  utilisateurNom: 'Admin Test',
  dateHeure: '2026-12-01T10:00:00.000Z',
  action: 'ATTRIBUTION',
  entite: 'leases',
  entiteId: '12',
  details: 'Attribution test.',
};

describe('API cycle de vie du logement', () => {
  it('décode une attribution et transmet le corps attendu', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      bail,
      logement,
      locataire,
      echeances: [{
        id: '77',
        bailId: '12',
        mois: 12,
        annee: 2026,
        montant: '75000',
        dateLimite: '2026-12-10',
        montantPaye: '0',
        resteDu: '75000',
        statut: 'A_ECHOIR',
        penalite: null,
      }],
      caution: {
        id: '88',
        bailId: '12',
        montantVerse: '150000',
        montantRestitue: '0',
        dateVersement: '2026-12-01',
        dateRestitution: null,
        montantTravauxDeduits: '0',
        statut: 'ACTIVE',
      },
      paiements: [{
        id: '99',
        bailId: '12',
        locataireId: '34',
        montant: '300000',
        datePaiement: '2026-12-01',
        mode: 'ESPECES',
        referenceMM: null,
        annule: false,
        confirmeDoublon: false,
        utilisateurSaisieId: '1',
        dateSaisie: '2026-12-01T10:00:00.000Z',
      }],
      quittances: [{
        id: '100',
        numero: '4521',
        paiementId: '99',
        dateEmission: '2026-12-01',
        locataireId: '34',
        logementId: '56',
        proprietaireId: '7',
        periodeCouverte: 'Décembre 2026',
        montant: '300000',
        montantEnLettres: 'trois cent mille francs CFA',
        motif: 'Caution et avance',
        avance: '150000',
        reste: '0',
        modePaiement: 'ESPECES',
        referenceMM: null,
        soldeRestantDu: '0',
        annulee: false,
        estDuplicata: false,
      }],
      affectations: [],
      avances: [],
      fraisEntree: {
        id: '101',
        bailId: '12',
        montantTotal: '75000',
        nombreParties: 2,
        partDemarcheur: '37500',
        partProprietaire: '37500',
        partEntreprise: null,
        dateReglement: '2026-12-01',
      },
      journal: [journal],
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { attribuerLogementApi } = await import('@/api/unitLifecycle');
    const result = await attribuerLogementApi({
      logementId: 56,
      locataireId: 34,
      bail: {
        dateEntree: '2026-12-01',
        dateSortie: '2027-12-01',
        loyerConvenu: 75000,
        moisCaution: 2,
        montantCaution: 150000,
        moisAvance: 2,
        montantAvance: 150000,
        fraisEntree: 75000,
      },
      modeVersementEntree: 'COMBINE',
      fraisEntreeSplit: {
        nombreParties: 2,
        partDemarcheur: 37500,
        partProprietaire: 37500,
      },
      utilisateurId: 1,
    });

    expect(result.bail.id).toBe(12);
    expect(result.logement.statut).toBe('OCCUPE');
    expect(result.quittances[0].numero).toBe(4521);
    expect(result.fraisEntree?.montantTotal).toBe(75000);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/logements/56/attribution');
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.bail.montantCaution).toBe(150000);
    expect(body.fraisEntreeSplit.nombreParties).toBe(2);
  });

  it('décode une libération avec travaux et impayés signalés', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      bail: { ...bail, statut: 'TERMINE', dateSortie: '2026-12-31' },
      logement: {
        ...logement,
        statut: 'VACANT',
        dateLiberation: '2026-12-31',
      },
      caution: {
        id: '88',
        bailId: '12',
        montantVerse: '150000',
        montantRestitue: '120000',
        dateVersement: '2026-12-01',
        dateRestitution: '2026-12-31',
        montantTravauxDeduits: '30000',
        statut: 'RESTITUEE_PARTIELLEMENT',
      },
      montantRestitue: '120000',
      travauxDeduits: '30000',
      travauxRemiseEnEtat: {
        id: '102',
        logementId: '56',
        proprieteId: '7',
        nature: 'Remise en état',
        description: 'Peinture',
        montant: '30000',
        date: '2026-12-31',
        statut: 'TERMINE',
        estRemiseEnEtat: true,
        bailId: '12',
        accordProprietaire: true,
        justificatifs: ['État des lieux de sortie'],
      },
      impayesSortie: {
        existe: true,
        nombreEcheances: 1,
        montantTotal: '75000',
        echeanceIds: ['77'],
      },
      alerteImpayes: '1 échéance impayée subsiste à la sortie.',
      journal: { ...journal, action: 'LIBERATION' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { libererLogementApi } = await import('@/api/unitLifecycle');
    const result = await libererLogementApi({
      logementId: 56,
      dateSortie: '2026-12-31',
      loyerDemande: 75000,
      travauxRemiseEnEtat: {
        description: 'Peinture',
        montant: 30000,
        date: '2026-12-31',
        accordProprietaire: true,
        justificatifs: ['État des lieux de sortie'],
      },
      etatDesLieuxSortie: {
        date: '2026-12-31',
        observations: 'Logement rendu en bon état.',
      },
      utilisateurId: 1,
    });

    expect(result.bail.statut).toBe('TERMINE');
    expect(result.logement.statut).toBe('VACANT');
    expect(result.montantRestitue).toBe(120000);
    expect(result.travauxDeduits).toBe(30000);
    expect(result.impayesSortie.echeanceIds).toEqual([77]);
    expect(result.journal.action).toBe('LIBERATION');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/logements/56/liberation');
  });
});
