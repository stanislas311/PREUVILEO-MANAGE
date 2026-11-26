import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import {
  SEED_BAUX,
  SEED_CANDIDATS,
  SEED_ECHEANCES,
  SEED_LOCATAIRES,
  SEED_LOGEMENTS,
  SEED_MANDATS,
  SEED_PROPRIETAIRES,
  SEED_PROPRIETES,
  SEED_ROLES,
  SEED_USERS,
} from '@/data/seedData';
import {
  construireDocumentSauvegarde,
  restaurerEtatSauvegarde,
} from '@/services/backupService';
import {
  listerPhotosPropriete,
  obtenirToutesPhotos,
  restaurerPhotos,
} from '@/services/photoStorage';
import type { PhotoPropriete } from '@/types';
import type { AppState } from '@/store/useAppStore';

function stateSnapshot(): AppState {
  return {
    config: { ...DEFAULT_CONFIG, dateReferenceSimulation: '2026-11-11' },
    currentUser: SEED_USERS[0],
    isLocked: true,
    activeScreen: 'dashboard',
    proprietaires: SEED_PROPRIETAIRES,
    mandats: SEED_MANDATS,
    proprietes: SEED_PROPRIETES,
    logements: SEED_LOGEMENTS,
    locataires: SEED_LOCATAIRES,
    baux: SEED_BAUX,
    echeances: SEED_ECHEANCES,
    paiements: [],
    quittances: [],
    affectations: [],
    avances: [],
    cautions: [],
    fraisEntrees: [],
    versements: [],
    travaux: [],
    moisClotures: [],
    utilisateurs: SEED_USERS,
    roles: SEED_ROLES,
    journal: [],
    dossiersImpayes: [],
    etapesImpayes: [],
    importBatches: [],
    candidats: SEED_CANDIDATS,
    encaissementsVisites: [],
  };
}

describe('Sauvegarde et restauration locale', () => {
  it('restaure exactement les données sauvegardées en conservant la session courante et en auditant la restauration', () => {
    const snapshot = stateSnapshot();
    snapshot.journal = [{
      id: 8,
      utilisateurId: 1,
      utilisateurNom: 'Directrice démo',
      dateHeure: '2026-11-10T10:00:00.000Z',
      action: 'État sauvegardé',
      entite: 'Test',
      entiteId: 8,
      details: 'Entrée incluse dans le snapshot',
    }];
    const restorationDate = '2026-11-11T12:30:00.000Z';

    const result = restaurerEtatSauvegarde(
      JSON.stringify({
        format: 'PREUVILEO_BACKUP_V1',
        createdAt: '2026-11-11T12:00:00.000Z',
        state: snapshot,
      }),
      { currentUser: SEED_USERS[1], activeScreen: 'reports' },
      restorationDate
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { currentUser, activeScreen, isLocked, journal, ...restoredData } = result.state;
    const {
      currentUser: _savedUser,
      activeScreen: _savedScreen,
      isLocked: _savedLock,
      journal: savedJournal,
      ...savedData
    } = snapshot;
    expect(restoredData).toEqual(savedData);
    expect(currentUser).toEqual(SEED_USERS[1]);
    expect(activeScreen).toBe('reports');
    expect(isLocked).toBe(false);
    expect(journal.slice(1)).toEqual(savedJournal);
    expect(journal[0]).toMatchObject({
      dateHeure: restorationDate,
      action: 'Restauration sauvegarde',
      details: 'Restauration confirmée de l’état complet de l’application.',
    });
  });

  it('refuse les sauvegardes mal formées ou incompatibles', () => {
    expect(restaurerEtatSauvegarde('{', { currentUser: null, activeScreen: 'dashboard' }, '2026-11-11T00:00:00.000Z'))
      .toMatchObject({ ok: false, error: expect.stringContaining('Fichier JSON invalide') });
    expect(restaurerEtatSauvegarde(
      JSON.stringify({ format: 'UNKNOWN', state: stateSnapshot() }),
      { currentUser: null, activeScreen: 'dashboard' },
      '2026-11-11T00:00:00.000Z'
    )).toMatchObject({ ok: false, error: 'Cette sauvegarde est invalide ou incompatible.' });
  });

  it('la sauvegarde et la restauration conservent les photos', async () => {
    const photo: PhotoPropriete = {
      id: 'photo-test',
      proprieteId: 1,
      dataUrl: 'data:image/webp;base64,AAAA',
      nomFichier: 'facade.webp',
      taille: 3,
      estCouverture: true,
      ordre: 0,
      dateAjout: '2026-11-26T09:00:00.000Z',
    };
    await restaurerPhotos([photo]);

    const contents = construireDocumentSauvegarde(
      stateSnapshot(),
      await obtenirToutesPhotos(),
      '2026-11-26T12:00:00.000Z'
    );

    await restaurerPhotos([]);
    expect(await obtenirToutesPhotos()).toEqual([]);

    const result = restaurerEtatSauvegarde(
      contents,
      { currentUser: SEED_USERS[0], activeScreen: 'reports' },
      '2026-11-26T12:30:00.000Z'
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.photos).toEqual([photo]);

    await restaurerPhotos(result.photos);
    expect(await listerPhotosPropriete(1)).toEqual([photo]);
  });
});
