import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ajouterPhotoPropriete,
  definirPhotoCouverture,
  listerPhotosPropriete,
  reorganiserPhotosPropriete,
  restaurerPhotos,
  supprimerPhotoPropriete,
  supprimerPhotosPropriete,
} from '@/services/photoStorage';

const PROPRIETE_ID = 9001;

function photo(nomFichier: string) {
  return {
    dataUrl: `data:image/webp;base64,${nomFichier}`,
    nomFichier,
    taille: 120,
  };
}

beforeEach(async () => {
  await restaurerPhotos([]);
});

describe('Photos de propriété stockées dans IndexedDB', () => {
  it('ajoute des photos, liste dans l’ordre et gère la couverture', async () => {
    const premiere = await ajouterPhotoPropriete(PROPRIETE_ID, photo('a.webp'));
    const seconde = await ajouterPhotoPropriete(PROPRIETE_ID, photo('b.webp'));

    expect(premiere.estCouverture).toBe(true);
    expect(seconde.estCouverture).toBe(false);

    let liste = await listerPhotosPropriete(PROPRIETE_ID);
    expect(liste.map((item) => item.nomFichier)).toEqual(['a.webp', 'b.webp']);

    liste = await definirPhotoCouverture(PROPRIETE_ID, seconde.id);
    expect(liste.find((item) => item.id === seconde.id)?.estCouverture).toBe(true);
    expect(liste.filter((item) => item.estCouverture)).toHaveLength(1);
  });

  it('réorganise et supprime les photos en conservant une couverture', async () => {
    const a = await ajouterPhotoPropriete(PROPRIETE_ID, photo('a.webp'));
    const b = await ajouterPhotoPropriete(PROPRIETE_ID, photo('b.webp'));
    const c = await ajouterPhotoPropriete(PROPRIETE_ID, photo('c.webp'));

    let liste = await reorganiserPhotosPropriete(PROPRIETE_ID, [c.id, a.id, b.id]);
    expect(liste.map((item) => item.nomFichier)).toEqual(['c.webp', 'a.webp', 'b.webp']);
    expect(liste.map((item) => item.ordre)).toEqual([0, 1, 2]);

    liste = await supprimerPhotoPropriete(PROPRIETE_ID, a.id);
    expect(liste.map((item) => item.nomFichier)).toEqual(['c.webp', 'b.webp']);
    expect(liste.filter((item) => item.estCouverture)).toHaveLength(1);

    const couverture = liste.find((item) => item.estCouverture)!;
    liste = await supprimerPhotoPropriete(PROPRIETE_ID, couverture.id);
    expect(liste).toHaveLength(1);
    expect(liste[0].estCouverture).toBe(true);
  });

  it('isole les photos par propriété', async () => {
    await ajouterPhotoPropriete(PROPRIETE_ID, photo('a.webp'));
    await ajouterPhotoPropriete(PROPRIETE_ID + 1, photo('b.webp'));

    expect((await listerPhotosPropriete(PROPRIETE_ID)).map((item) => item.nomFichier))
      .toEqual(['a.webp']);
    expect((await listerPhotosPropriete(PROPRIETE_ID + 1)).map((item) => item.nomFichier))
      .toEqual(['b.webp']);

    await supprimerPhotosPropriete(PROPRIETE_ID);
    expect(await listerPhotosPropriete(PROPRIETE_ID)).toEqual([]);
    expect((await listerPhotosPropriete(PROPRIETE_ID + 1)).map((item) => item.nomFichier))
      .toEqual(['b.webp']);
  });
});
