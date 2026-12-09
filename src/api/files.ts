import type {
  CibleDocument,
  DocumentRattache,
  DocumentTravaux,
  EtatDesLieuxApi,
  FichierInspection,
  PhotoProprieteApi,
  PieceIdentiteDocument,
} from '@/types';
import { apiDownload, apiRequest } from './client';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière invalide : ${label}.`);
  return parsed;
}

function optionalInteger(value: unknown): number | null {
  return value === null || value === undefined ? null : integer(value, 'identifiant');
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(`Texte attendu : ${label}.`);
  return value;
}

function rows(payload: unknown, label: string): Record<string, unknown>[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(`Réponse ${label} invalide.`);
  }
  return payload.data.map((row) => {
    if (!isRecord(row)) throw new Error(`Ligne ${label} invalide.`);
    return row;
  });
}

function one(payload: unknown, label: string): Record<string, unknown> {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error(`Réponse ${label} invalide.`);
  }
  return payload.data;
}

function decodePhoto(row: Record<string, unknown>): PhotoProprieteApi {
  return {
    id: text(row.id, 'id photo'),
    proprieteId: integer(row.proprieteId, 'id propriété'),
    nomFichier: text(row.nomFichier, 'nom fichier'),
    mimeType: typeof row.mimeType === 'string' ? row.mimeType : null,
    taille: integer(row.taille, 'taille'),
    estCouverture: row.estCouverture === true,
    ordre: integer(row.ordre, 'ordre'),
    dateAjout: text(row.dateAjout, 'date ajout'),
    url: text(row.url, 'adresse photo'),
  };
}

function decodeIdentity(row: Record<string, unknown>): PieceIdentiteDocument {
  const type = String(row.typePiece);
  if (!['CNI', 'Passeport', 'Attestation'].includes(type)) {
    throw new Error('Type de pièce invalide.');
  }
  return {
    id: integer(row.id, 'id pièce'),
    locataireId: integer(row.locataireId, 'id locataire'),
    typePiece: type as PieceIdentiteDocument['typePiece'],
    cote: row.cote === 'RECTO' || row.cote === 'VERSO' ? row.cote : null,
    nomFichier: text(row.nomFichier, 'nom fichier'),
    mimeType: text(row.mimeType, 'type fichier'),
    taille: integer(row.taille, 'taille'),
    ajouteParId: optionalInteger(row.ajouteParId),
    dateAjout: text(row.dateAjout, 'date ajout'),
    url: text(row.url, 'adresse pièce'),
  };
}

function decodeInspectionFile(row: Record<string, unknown>): FichierInspection {
  return {
    id: integer(row.id, 'id photo état des lieux'),
    nomFichier: text(row.nomFichier, 'nom fichier'),
    mimeType: text(row.mimeType, 'type fichier'),
    taille: integer(row.taille, 'taille'),
    dateAjout: text(row.dateAjout, 'date ajout'),
    url: text(row.url, 'adresse photo'),
  };
}

function decodeInspection(row: Record<string, unknown>): EtatDesLieuxApi {
  const type = String(row.type);
  if (!['ENTREE', 'SORTIE'].includes(type)) throw new Error('Type d’état des lieux invalide.');
  return {
    id: integer(row.id, 'id état des lieux'),
    bailId: integer(row.bailId, 'id bail'),
    type: type as EtatDesLieuxApi['type'],
    date: text(row.date, 'date état des lieux').slice(0, 10),
    observations: text(row.observations, 'observations'),
    photos: Array.isArray(row.photos) ? row.photos.filter((item): item is string => typeof item === 'string') : [],
    fichiers: Array.isArray(row.fichiers)
      ? row.fichiers.map((file) => {
        if (!isRecord(file)) throw new Error('Photo d’état des lieux invalide.');
        return decodeInspectionFile(file);
      })
      : [],
    responsableId: integer(row.responsableId, 'responsable'),
  };
}

function decodeWorkDocument(row: Record<string, unknown>): DocumentTravaux {
  return {
    id: integer(row.id, 'id justificatif'),
    travauxId: integer(row.travauxId, 'id travaux'),
    nomFichier: text(row.nomFichier, 'nom fichier'),
    mimeType: text(row.mimeType, 'type fichier'),
    taille: integer(row.taille, 'taille'),
    ajouteParId: integer(row.ajouteParId, 'auteur'),
    dateAjout: text(row.dateAjout, 'date ajout'),
    url: text(row.url, 'adresse justificatif'),
  };
}

function decodeDocument(row: Record<string, unknown>): DocumentRattache {
  const mimeType = text(row.mimeType, 'type document');
  return {
    id: integer(row.id, 'id document'),
    bailId: optionalInteger(row.bailId),
    mandatId: optionalInteger(row.mandatId),
    proprieteId: optionalInteger(row.proprieteId),
    proprietaireId: optionalInteger(row.proprietaireId),
    locataireId: optionalInteger(row.locataireId),
    categorie: text(row.categorie, 'catégorie'),
    nomFichier: text(row.nomFichier, 'nom fichier'),
    mimeType,
    taille: integer(row.taille, 'taille'),
    version: integer(row.version, 'version'),
    versionPrecedenteId: optionalInteger(row.versionPrecedenteId),
    derniereVersion: row.derniereVersion !== false,
    ajouteParId: integer(row.ajouteParId, 'auteur'),
    dateAjout: text(row.dateAjout, 'date ajout'),
    url: text(row.url, 'adresse document'),
  };
}

function formData(entries: Record<string, string | number | undefined>, file: File | File[], field = 'fichier'): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) data.set(key, String(value));
  }
  const files = Array.isArray(file) ? file : [file];
  for (const item of files) data.append(field, item, item.name);
  return data;
}

function triggerDownload(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function telechargerFichierApi(path: string, fileName = 'document'): Promise<void> {
  const blob = await apiDownload(path);
  triggerDownload(blob, fileName);
}

export async function chargerApercuFichierApi(path: string): Promise<string> {
  const blob = await apiDownload(path);
  return URL.createObjectURL(blob);
}

export async function listerPhotosProprieteApi(proprieteId: number): Promise<PhotoProprieteApi[]> {
  const data = await apiRequest(`/properties/${proprieteId}/photos`, (payload) => rows(payload, 'photos'));
  return (data ?? []).map(decodePhoto);
}

export async function ajouterPhotoProprieteApi(proprieteId: number, fichier: File): Promise<PhotoProprieteApi> {
  const data = await apiRequest(
    `/properties/${proprieteId}/photos`,
    (payload) => decodePhoto(one(payload, 'ajout photo')),
    { method: 'POST', body: formData({}, fichier) },
  );
  if (!data) throw new Error('Aucune photo ajoutée.');
  return data;
}

export async function definirPhotoCouvertureApi(proprieteId: number, photoId: string): Promise<void> {
  await apiRequest(
    `/properties/${proprieteId}/photos/${photoId}/cover`,
    () => undefined,
    { method: 'PUT' },
  );
}

export async function reorganiserPhotosProprieteApi(proprieteId: number, ids: string[]): Promise<PhotoProprieteApi[]> {
  const data = await apiRequest(
    `/properties/${proprieteId}/photos/order`,
    (payload) => rows(payload, 'ordre photos'),
    { method: 'PUT', body: JSON.stringify({ ids }) },
  );
  return (data ?? []).map(decodePhoto);
}

export async function supprimerPhotoProprieteApi(proprieteId: number, photoId: string): Promise<void> {
  await apiRequest(`/properties/${proprieteId}/photos/${photoId}`, () => undefined, { method: 'DELETE' });
}

export async function listerPiecesIdentiteApi(locataireId: number): Promise<PieceIdentiteDocument[]> {
  const data = await apiRequest(`/tenants/${locataireId}/identity-documents`, (payload) => rows(payload, 'pièces d’identité'));
  return (data ?? []).map(decodeIdentity);
}

export async function ajouterPieceIdentiteApi(
  locataireId: number,
  input: { typePiece: string; cote?: 'RECTO' | 'VERSO'; fichier: File },
): Promise<PieceIdentiteDocument> {
  const data = await apiRequest(
    `/tenants/${locataireId}/identity-documents`,
    (payload) => decodeIdentity(one(payload, 'ajout pièce')),
    {
      method: 'POST',
      body: formData({ type: input.typePiece, cote: input.cote }, input.fichier),
    },
  );
  if (!data) throw new Error('Aucune pièce ajoutée.');
  return data;
}

export async function supprimerPieceIdentiteApi(locataireId: number, documentId: number): Promise<void> {
  await apiRequest(`/tenants/${locataireId}/identity-documents/${documentId}`, () => undefined, { method: 'DELETE' });
}

export async function listerEtatsDesLieuxApi(bailId: number): Promise<EtatDesLieuxApi[]> {
  const data = await apiRequest(`/leases/${bailId}/inspections`, (payload) => rows(payload, 'états des lieux'));
  return (data ?? []).map(decodeInspection);
}

export async function creerEtatDesLieuxApi(
  bailId: number,
  input: { type: 'ENTREE' | 'SORTIE'; date: string; observations: string; photos: File[] },
): Promise<EtatDesLieuxApi> {
  const data = await apiRequest(
    `/leases/${bailId}/inspections`,
    (payload) => decodeInspection(one(payload, 'état des lieux')),
    {
      method: 'POST',
      body: formData(
        { type: input.type, date: input.date, observations: input.observations },
        input.photos.length ? input.photos : [],
        'photos',
      ),
    },
  );
  if (!data) throw new Error('Aucun état des lieux créé.');
  return data;
}

export async function listerJustificatifsTravauxApi(travauxId: number): Promise<DocumentTravaux[]> {
  const data = await apiRequest(`/works/${travauxId}/documents`, (payload) => rows(payload, 'justificatifs'));
  return (data ?? []).map(decodeWorkDocument);
}

export async function ajouterJustificatifsTravauxApi(travauxId: number, fichiers: File[]): Promise<DocumentTravaux[]> {
  const data = await apiRequest(
    `/works/${travauxId}/documents`,
    (payload) => rows(payload, 'justificatifs'),
    { method: 'POST', body: formData({}, fichiers, 'fichiers') },
  );
  return (data ?? []).map(decodeWorkDocument);
}

export async function supprimerJustificatifTravauxApi(travauxId: number, documentId: number): Promise<void> {
  await apiRequest(`/works/${travauxId}/documents/${documentId}`, () => undefined, { method: 'DELETE' });
}

function cibleEntries(cible: CibleDocument): Record<string, number> {
  const entries: Record<string, number> = {};
  if (cible.bailId !== undefined) entries.bailId = cible.bailId;
  if (cible.mandatId !== undefined) entries.mandatId = cible.mandatId;
  if (cible.proprieteId !== undefined) entries.proprieteId = cible.proprieteId;
  if (cible.proprietaireId !== undefined) entries.proprietaireId = cible.proprietaireId;
  if (cible.locataireId !== undefined) entries.locataireId = cible.locataireId;
  return entries;
}

export async function listerDocumentsApi(cible: CibleDocument, categorie?: string): Promise<DocumentRattache[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(cibleEntries(cible))) params.set(key, String(value));
  if (categorie?.trim()) params.set('categorie', categorie.trim());
  const data = await apiRequest(`/documents?${params.toString()}`, (payload) => rows(payload, 'documents'));
  return (data ?? []).map(decodeDocument);
}

export async function ajouterDocumentApi(
  cible: CibleDocument,
  input: { categorie: string; fichier: File; remplaceDocumentId?: number },
): Promise<DocumentRattache> {
  const entries: Record<string, string | number | undefined> = {
    ...cibleEntries(cible),
    categorie: input.categorie,
    remplaceDocumentId: input.remplaceDocumentId,
  };
  const data = await apiRequest(
    '/documents',
    (payload) => decodeDocument(one(payload, 'ajout document')),
    { method: 'POST', body: formData(entries, input.fichier) },
  );
  if (!data) throw new Error('Aucun document ajouté.');
  return data;
}

export async function supprimerDocumentApi(documentId: number): Promise<void> {
  await apiRequest(`/documents/${documentId}`, () => undefined, { method: 'DELETE' });
}
