import type { PhotoPropriete } from '@/types';

export interface NouvellePhotoPropriete {
  dataUrl: string;
  nomFichier: string;
  taille: number;
  estCouverture?: boolean;
}

export interface PhotoProprieteEntrante {
  id?: string;
  dataUrl: string;
  nomFichier: string;
  taille: number;
  estCouverture: boolean;
  ordre: number;
}

const NOM_BASE = 'preuvileo_photos';
const VERSION_BASE = 1;
const NOM_MAGASIN = 'photos';
const INDEX_PROPRIETE = 'proprieteId';
const TAILLE_MAX_OCTETS = 10 * 1024 * 1024;
const DIMENSION_MAX_PX = 1600;

function indexedDBDisponible(): boolean {
  return typeof globalThis !== 'undefined' && Boolean(globalThis.indexedDB);
}

function ouvrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!indexedDBDisponible()) {
      reject(new Error('IndexedDB n’est pas disponible dans cet environnement.'));
      return;
    }
    const requete = globalThis.indexedDB.open(NOM_BASE, VERSION_BASE);
    requete.onupgradeneeded = () => {
      const base = requete.result;
      if (!base.objectStoreNames.contains(NOM_MAGASIN)) {
        const magasin = base.createObjectStore(NOM_MAGASIN, { keyPath: 'id' });
        magasin.createIndex(INDEX_PROPRIETE, INDEX_PROPRIETE, { unique: false });
      }
    };
    requete.onsuccess = () => resolve(requete.result);
    requete.onerror = () =>
      reject(requete.error ?? new Error('Ouverture de la base IndexedDB impossible.'));
  });
}

function finTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Transaction IndexedDB en échec.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Transaction IndexedDB interrompue.'));
  });
}

function genererId(): string {
  const cryptoObj = globalThis.crypto as
    | (Crypto & { randomUUID?: () => string })
    | undefined;
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function trierParOrdre(photos: PhotoPropriete[]): PhotoPropriete[] {
  return [...photos].sort((a, b) => a.ordre - b.ordre);
}

function normaliserPhotos(photos: PhotoPropriete[]): PhotoPropriete[] {
  const triees = trierParOrdre(photos).map((photo, ordre) => ({ ...photo, ordre }));
  if (triees.length > 0 && !triees.some((photo) => photo.estCouverture)) {
    triees[0] = { ...triees[0], estCouverture: true };
  }
  return triees;
}

async function remplacerPhotosPropriete(
  proprieteId: number,
  photos: PhotoPropriete[]
): Promise<void> {
  const base = await ouvrirBase();
  try {
    const transaction = base.transaction(NOM_MAGASIN, 'readwrite');
    const magasin = transaction.objectStore(NOM_MAGASIN);
    const index = magasin.index(INDEX_PROPRIETE);
    const requete = index.getAllKeys(proprieteId);
    requete.onsuccess = () => {
      for (const cle of requete.result) {
        magasin.delete(cle);
      }
      for (const photo of photos) {
        magasin.put({ ...photo, proprieteId });
      }
    };
    await finTransaction(transaction);
  } finally {
    base.close();
  }
}

export async function listerPhotosPropriete(proprieteId: number): Promise<PhotoPropriete[]> {
  const base = await ouvrirBase();
  try {
    const transaction = base.transaction(NOM_MAGASIN, 'readonly');
    const index = transaction.objectStore(NOM_MAGASIN).index(INDEX_PROPRIETE);
    const photos = await new Promise<PhotoPropriete[]>((resolve, reject) => {
      const requete = index.getAll(proprieteId);
      requete.onsuccess = () => resolve(requete.result as PhotoPropriete[]);
      requete.onerror = () =>
        reject(requete.error ?? new Error('Lecture des photos impossible.'));
    });
    return trierParOrdre(photos);
  } finally {
    base.close();
  }
}

export async function synchroniserPhotosPropriete(
  proprieteId: number,
  photos: PhotoProprieteEntrante[]
): Promise<PhotoPropriete[]> {
  const existantes = await listerPhotosPropriete(proprieteId);
  const existantesParId = new Map(existantes.map((photo) => [photo.id, photo]));
  const horodatage = new Date().toISOString();

  const construites: PhotoPropriete[] = photos.map((photo, index) => {
    const existante = photo.id ? existantesParId.get(photo.id) : undefined;
    return {
      id: existante?.id ?? photo.id ?? genererId(),
      proprieteId,
      dataUrl: photo.dataUrl,
      nomFichier: photo.nomFichier,
      taille: photo.taille,
      estCouverture: photo.estCouverture,
      ordre: photo.ordre ?? index,
      dateAjout: existante?.dateAjout ?? horodatage,
    };
  });

  const normalisees = normaliserPhotos(construites);
  await remplacerPhotosPropriete(proprieteId, normalisees);
  return normalisees;
}

export async function ajouterPhotoPropriete(
  proprieteId: number,
  photo: NouvellePhotoPropriete
): Promise<PhotoPropriete> {
  const existantes = await listerPhotosPropriete(proprieteId);
  const nouvelle: PhotoPropriete = {
    id: genererId(),
    proprieteId,
    dataUrl: photo.dataUrl,
    nomFichier: photo.nomFichier,
    taille: photo.taille,
    estCouverture: photo.estCouverture ?? existantes.length === 0,
    ordre: existantes.length,
    dateAjout: new Date().toISOString(),
  };

  const base = await ouvrirBase();
  try {
    const transaction = base.transaction(NOM_MAGASIN, 'readwrite');
    transaction.objectStore(NOM_MAGASIN).put(nouvelle);
    await finTransaction(transaction);
  } finally {
    base.close();
  }
  return nouvelle;
}

export async function definirPhotoCouverture(
  proprieteId: number,
  photoId: string
): Promise<PhotoPropriete[]> {
  const photos = await listerPhotosPropriete(proprieteId);
  if (!photos.some((photo) => photo.id === photoId)) {
    throw new Error('Photo introuvable pour cette propriété.');
  }
  const misesAJour = photos.map((photo) => ({
    ...photo,
    estCouverture: photo.id === photoId,
  }));
  await remplacerPhotosPropriete(proprieteId, misesAJour);
  return trierParOrdre(misesAJour);
}

export async function reorganiserPhotosPropriete(
  proprieteId: number,
  idsOrdonnes: string[]
): Promise<PhotoPropriete[]> {
  const photos = await listerPhotosPropriete(proprieteId);
  const parId = new Map(photos.map((photo) => [photo.id, photo]));
  const idsValides =
    idsOrdonnes.length === photos.length && idsOrdonnes.every((id) => parId.has(id));
  if (!idsValides) {
    throw new Error('La réorganisation doit inclure toutes les photos de la propriété.');
  }
  const reordonnees = idsOrdonnes.map((id, ordre) => ({ ...parId.get(id)!, ordre }));
  const normalisees = normaliserPhotos(reordonnees);
  await remplacerPhotosPropriete(proprieteId, normalisees);
  return normalisees;
}

export async function supprimerPhotoPropriete(
  proprieteId: number,
  photoId: string
): Promise<PhotoPropriete[]> {
  const photos = await listerPhotosPropriete(proprieteId);
  const restantes = photos.filter((photo) => photo.id !== photoId);
  const normalisees = normaliserPhotos(restantes);
  await remplacerPhotosPropriete(proprieteId, normalisees);
  return normalisees;
}

export async function supprimerPhotosPropriete(proprieteId: number): Promise<void> {
  await remplacerPhotosPropriete(proprieteId, []);
}

export async function obtenirToutesPhotos(): Promise<PhotoPropriete[]> {
  const base = await ouvrirBase();
  try {
    const transaction = base.transaction(NOM_MAGASIN, 'readonly');
    const magasin = transaction.objectStore(NOM_MAGASIN);
    const photos = await new Promise<PhotoPropriete[]>((resolve, reject) => {
      const requete = magasin.getAll();
      requete.onsuccess = () => resolve(trierParOrdre(requete.result as PhotoPropriete[]));
      requete.onerror = () =>
        reject(requete.error ?? new Error('Lecture des photos impossible.'));
    });
    return photos;
  } finally {
    base.close();
  }
}

export async function restaurerPhotos(photos: PhotoPropriete[]): Promise<void> {
  const base = await ouvrirBase();
  try {
    const transaction = base.transaction(NOM_MAGASIN, 'readwrite');
    const magasin = transaction.objectStore(NOM_MAGASIN);
    magasin.clear();
    for (const photo of photos) {
      magasin.put(photo);
    }
    await finTransaction(transaction);
  } finally {
    base.close();
  }
}

export async function compresserImage(
  fichier: File
): Promise<{ dataUrl: string; taille: number }> {
  if (fichier.size > TAILLE_MAX_OCTETS) {
    throw new Error('L’image dépasse la taille maximale autorisée de 10 Mo.');
  }
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(fichier.type)) {
    throw new Error('Format non supporté. Choisissez une image JPG, PNG ou WebP.');
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('La compression de l’image est indisponible pour le moment.');
  }

  const dataUrlSource = await new Promise<string>((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => reject(new Error('Lecture du fichier image impossible.'));
    lecteur.onload = () => resolve(String(lecteur.result));
    lecteur.readAsDataURL(fichier);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Décodage de l’image impossible.'));
    img.onload = () => resolve(img);
    img.src = dataUrlSource;
  });

  const ratio = Math.min(1, DIMENSION_MAX_PX / Math.max(image.width, image.height));
  const largeur = Math.max(1, Math.round(image.width * ratio));
  const hauteur = Math.max(1, Math.round(image.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = largeur;
  canvas.height = hauteur;
  const contexte = canvas.getContext('2d');
  if (!contexte) {
    throw new Error('Initialisation du canvas impossible.');
  }
  contexte.drawImage(image, 0, 0, largeur, hauteur);

  let dataUrl = canvas.toDataURL('image/webp', 0.82);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  }
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return { dataUrl, taille: Math.round(base64.length * 0.75) };
}
