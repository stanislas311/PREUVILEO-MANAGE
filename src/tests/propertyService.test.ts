import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SEED_LOGEMENTS,
  SEED_PROPRIETAIRES,
  SEED_PROPRIETES,
} from '@/data/seedData';
import {
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import {
  creerProprieteAvecLogements,
  type CreerProprieteAvecLogementsParams,
  type NouvelleProprieteInput,
} from '@/services/propertyService';

const proprietaireTiers = SEED_PROPRIETAIRES.find((item) => !item.estRamiaGroup)!;

function params(
  donnees: Partial<NouvelleProprieteInput> = {}
): CreerProprieteAvecLogementsParams {
  return {
    donnees: {
      nom: 'Résidence Test',
      adresse: 'Rue des Tests',
      localite: 'Bonoua',
      proprietaireId: proprietaireTiers.id,
      logements: [{ reference: 'T-01', type: 'Studio', loyerMensuel: 50000 }],
      ...donnees,
    },
    proprietaires: SEED_PROPRIETAIRES,
    proprietes: SEED_PROPRIETES,
    logements: SEED_LOGEMENTS,
    utilisateurId: 1,
    utilisateurNom: 'Testeur',
    dateHeure: '2026-11-26T10:00:00.000Z',
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Création d’une propriété avec ses logements', () => {
  it('crée exactement N logements rattachés à la propriété', async () => {
    const result = await creerProprieteAvecLogements(
      params({
        logements: [
          {
            reference: 'T-01',
            type: 'Studio',
            loyerMensuel: 40000,
            compteurElectricite: 'CIE-1',
            compteurEau: 'CE-1',
            etat: 'Bon état',
            tauxCommissionSpecifique: 8,
          },
          { reference: 'T-02', type: '2 pièces', loyerMensuel: 60000 },
          { reference: 'T-03', type: '3 pièces', loyerMensuel: 80000 },
        ],
      })
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.logements).toHaveLength(3);
    expect(result.propriete.nombreLogements).toBe(3);
    expect(
      result.logements.every((logement) => logement.proprieteId === result.propriete.id)
    ).toBe(true);
    expect(result.logements.every((logement) => logement.statut === 'VACANT')).toBe(true);
    expect(result.logements[0]).toMatchObject({
      code: 'T-01',
      type: 'Studio',
      loyerMensuel: 40000,
      compteurElectricite: 'CIE-1',
      compteurEau: 'CE-1',
      etat: 'Bon état',
      tauxCommissionSpecifique: 8,
    });
    expect(result.journal).toMatchObject({
      action: 'Création propriété',
      entite: 'Propriete',
      entiteId: result.propriete.id,
      utilisateurId: 1,
      utilisateurNom: 'Testeur',
    });
  });

  it('refuse une référence de logement dupliquée dans la propriété', async () => {
    const result = await creerProprieteAvecLogements(
      params({
        logements: [
          { reference: 'A-01', type: 'Studio', loyerMensuel: 30000 },
          { reference: 'a-01', type: 'Studio', loyerMensuel: 30000 },
        ],
      })
    );

    expect(result).toEqual({
      ok: false,
      error: expect.stringContaining('dupliquée'),
    });
  });

  it('crée une propriété RAMIA GROUP sans mandat, frais ni versement', async () => {
    const ramia = SEED_PROPRIETAIRES.find((item) => item.estRamiaGroup)!;
    const result = await creerProprieteAvecLogements(
      params({
        proprietaireId: ramia.id,
        logements: [{ reference: 'R-01', type: 'Studio', loyerMensuel: 50000 }],
      })
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.propriete.proprietaireId).toBe(ramia.id);

    const statement = computeOwnerStatement({
      proprietaire: ramia,
      propriete: result.propriete,
      mois: 11,
      annee: 2026,
      logements: result.logements,
      baux: [],
      echeances: [],
      travaux: [],
      mandats: [],
      dateRef: '2026-11-26',
    });

    expect(statement.estRamiaGroup).toBe(true);
    expect(statement.tauxApplique).toBe(0);
    expect(statement.fraisAgence).toBe(0);
    expect(statement.montantAVerser).toBe(0);
    expect(statementToVersement(statement, 1)).toBeNull();
  });

  it('échec simulé : aucune propriété ni logement créés', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const proprietes = [...SEED_PROPRIETES];
    const logements = [...SEED_LOGEMENTS];
    const base = params();

    const result = await creerProprieteAvecLogements({
      ...base,
      donnees: {
        ...base.donnees,
        photos: [
          {
            dataUrl: 'data:image/webp;base64,AAAA',
            nomFichier: 'photo.webp',
            taille: 3,
          },
        ],
      },
      proprietes,
      logements,
    });

    expect(result.ok).toBe(false);
    expect(proprietes).toHaveLength(SEED_PROPRIETES.length);
    expect(logements).toHaveLength(SEED_LOGEMENTS.length);
  });
});
