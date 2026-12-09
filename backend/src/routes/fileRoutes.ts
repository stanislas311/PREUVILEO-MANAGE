import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { formidable, type FormidableFile, type FormidableFields, type FormidableFiles } from 'formidable';
import { z } from 'zod';
import type { DatabaseClient, DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  canAccess,
  requireAuth,
  requirePasswordChange,
  withinPropertyScope,
  type AuthContext,
} from '../security/auth.js';
import {
  MAX_MULTIPART_BYTES,
  MAX_PDF_WORD_BYTES,
  bufferFromUpload,
  contentDisposition,
  firstField,
  readStoredFile,
  removeStoredFile,
  safeOriginalName,
  saveStoredFile,
  uploadFiles,
  validateFile,
  type FileProfile,
} from '../services/fileStorage.js';

const IdSchema = z.coerce.number().int().positive();

type DocumentTargetKind = 'bail' | 'mandat' | 'propriete' | 'proprietaire' | 'locataire';

interface DocumentTarget {
  kind: DocumentTargetKind;
  id: number;
  column: 'lease_id' | 'mandate_id' | 'property_id' | 'owner_id' | 'tenant_id';
  propertyIds: number[];
  module: 'LOCATAIRES' | 'LOGEMENTS' | 'PROPRIETAIRES';
}

const TARGET_COLUMNS: Record<DocumentTargetKind, DocumentTarget['column']> = {
  bail: 'lease_id',
  mandat: 'mandate_id',
  propriete: 'property_id',
  proprietaire: 'owner_id',
  locataire: 'tenant_id',
};

const TARGET_ALIASES: Record<string, DocumentTargetKind> = {
  bailId: 'bail',
  bail: 'bail',
  leaseId: 'bail',
  mandatId: 'mandat',
  mandat: 'mandat',
  mandateId: 'mandat',
  proprieteId: 'propriete',
  propriete: 'propriete',
  propertyId: 'propriete',
  proprietaireId: 'proprietaire',
  proprietaire: 'proprietaire',
  ownerId: 'proprietaire',
  locataireId: 'locataire',
  locataire: 'locataire',
  tenantId: 'locataire',
};

interface DocumentRow extends Record<string, unknown> {
  id: number;
  lease_id: number | null;
  mandate_id: number | null;
  property_id: number | null;
  owner_id: number | null;
  tenant_id: number | null;
  category: string;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  version: number;
  previous_version_id: number | null;
  uploaded_by: number;
  uploaded_at: Date | string;
}

interface PhotoRow extends Record<string, unknown> {
  id: string;
  property_id: number;
  storage_key: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number;
  is_cover: boolean;
  sort_order: number;
  created_at: Date | string;
}

interface IdentityRow extends Record<string, unknown> {
  id: number;
  tenant_id: number;
  identity_type: string;
  side: string | null;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: number | null;
  uploaded_at: Date | string;
}

interface InspectionRow extends Record<string, unknown> {
  id: number;
  lease_id: number;
  kind: 'ENTREE' | 'SORTIE';
  inspected_on: Date | string;
  observations: string;
  photos: unknown;
  responsible_user_id: number;
  created_at: Date | string;
}

interface InspectionPhotoRow extends Record<string, unknown> {
  id: number;
  inspection_id: number;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: Date | string;
}

interface WorkDocumentRow extends Record<string, unknown> {
  id: number;
  work_id: number;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: number;
  uploaded_at: Date | string;
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? '').slice(0, 10);
}

function isoDateTime(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value ?? '')).toISOString();
}

function userName(auth: AuthContext): string {
  return [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier;
}

function assertPermission(auth: AuthContext, module: string, level: 'LECTURE' | 'MODIFICATION'): void {
  if (!canAccess(auth, module, level)) {
    throw new ApiError(403, 'FORBIDDEN', `Droit ${module}:${level} requis.`);
  }
}

function assertScope(auth: AuthContext, propertyIds: number[]): void {
  if (auth.allowedPropertyIds.length === 0) return;
  if (propertyIds.some((propertyId) => withinPropertyScope(auth, propertyId))) return;
  throw new ApiError(403, 'FORBIDDEN', 'Cette pièce est hors de votre périmètre.');
}

async function resolveDocumentTarget(
  client: DatabaseClient | DatabasePool,
  kind: DocumentTargetKind,
  id: number,
): Promise<DocumentTarget> {
  if (kind === 'bail') {
    const { rows } = await client.query<{ property_id: number }>(
      `SELECT u.property_id FROM leases l
       JOIN units u ON u.id = l.unit_id
       WHERE l.id = $1`,
      [id],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Bail introuvable.');
    return { kind, id, column: TARGET_COLUMNS[kind], propertyIds: [rows[0].property_id], module: 'LOCATAIRES' };
  }
  if (kind === 'mandat') {
    const { rows } = await client.query<{ property_id: number }>(
      'SELECT property_id FROM mandates WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Mandat introuvable.');
    return { kind, id, column: TARGET_COLUMNS[kind], propertyIds: [rows[0].property_id], module: 'PROPRIETAIRES' };
  }
  if (kind === 'propriete') {
    const { rows } = await client.query<{ id: number }>(
      'SELECT id FROM properties WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
    return { kind, id, column: TARGET_COLUMNS[kind], propertyIds: [id], module: 'LOGEMENTS' };
  }
  if (kind === 'proprietaire') {
    const { rows } = await client.query<{ id: number }>(
      'SELECT id FROM property_owners WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Propriétaire introuvable.');
    const properties = await client.query<{ id: number }>(
      'SELECT id FROM properties WHERE owner_id = $1',
      [id],
    );
    return {
      kind,
      id,
      column: TARGET_COLUMNS[kind],
      propertyIds: properties.rows.map((row) => row.id),
      module: 'PROPRIETAIRES',
    };
  }
  const { rows } = await client.query<{ id: number }>(
    'SELECT id FROM tenants WHERE id = $1',
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');
  const properties = await client.query<{ property_id: number }>(
    `SELECT DISTINCT u.property_id FROM leases l
     JOIN units u ON u.id = l.unit_id
     WHERE l.tenant_id = $1`,
    [id],
  );
  return {
    kind,
    id,
    column: TARGET_COLUMNS[kind],
    propertyIds: properties.rows.map((row) => row.property_id),
    module: 'LOCATAIRES',
  };
}

async function parseMultipart(
  request: Request,
  options: { multiples?: boolean; maxFiles?: number } = {},
): Promise<[FormidableFields, FormidableFiles]> {
  try {
    return await formidable({
      maxFileSize: MAX_PDF_WORD_BYTES,
      maxTotalFileSize: MAX_MULTIPART_BYTES,
      maxFiles: options.maxFiles ?? 1,
      multiples: options.multiples ?? false,
      allowEmptyFiles: false,
    }).parse(request);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      422,
      'UPLOAD_REJECTED',
      'Le fichier n’a pas pu être reçu. Vérifiez son format et sa taille.',
    );
  }
}

async function storeUpload(
  file: FormidableFile,
  profile: FileProfile,
): Promise<{ storageKey: string; mimeType: string; sizeBytes: number; fileName: string }> {
  const buffer = await bufferFromUpload(file);
  const detected = validateFile(buffer, file.originalFilename, profile);
  const storageKey = await saveStoredFile(buffer, detected);
  return {
    storageKey,
    mimeType: detected.mimeType,
    sizeBytes: detected.sizeBytes,
    fileName: safeOriginalName(file.originalFilename),
  };
}

function sendStored(
  response: Response,
  file: { storage_key: string; file_name: string; mime_type: string | null },
): Promise<void> {
  return readStoredFile(file.storage_key).then((buffer) => {
    response.setHeader('Content-Type', file.mime_type ?? 'application/octet-stream');
    response.setHeader('Content-Disposition', contentDisposition(file.file_name));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    response.send(buffer);
  });
}

function serializePhoto(row: PhotoRow) {
  return {
    id: row.id,
    proprieteId: row.property_id,
    nomFichier: row.file_name,
    mimeType: row.mime_type,
    taille: row.size_bytes,
    estCouverture: row.is_cover,
    ordre: row.sort_order,
    dateAjout: isoDateTime(row.created_at),
    url: `/api/properties/${row.property_id}/photos/${row.id}`,
  };
}

function serializeIdentity(row: IdentityRow) {
  return {
    id: row.id,
    locataireId: row.tenant_id,
    typePiece: row.identity_type,
    cote: row.side,
    nomFichier: row.file_name,
    mimeType: row.mime_type,
    taille: row.size_bytes,
    ajouteParId: row.uploaded_by,
    dateAjout: isoDateTime(row.uploaded_at),
    url: `/api/tenants/${row.tenant_id}/identity-documents/${row.id}`,
  };
}

function serializeInspection(
  row: InspectionRow,
  photos: InspectionPhotoRow[],
) {
  const legacyPhotos = Array.isArray(row.photos)
    ? row.photos.filter((item): item is string => typeof item === 'string')
    : [];
  return {
    id: row.id,
    bailId: row.lease_id,
    type: row.kind,
    date: isoDate(row.inspected_on),
    observations: row.observations,
    photos: [
      ...legacyPhotos,
      ...photos.map((photo) => `/api/leases/${row.lease_id}/inspections/${row.id}/photos/${photo.id}`),
    ],
    fichiers: photos.map((photo) => ({
      id: photo.id,
      nomFichier: photo.file_name,
      mimeType: photo.mime_type,
      taille: photo.size_bytes,
      dateAjout: isoDateTime(photo.created_at),
      url: `/api/leases/${row.lease_id}/inspections/${row.id}/photos/${photo.id}`,
    })),
    responsableId: row.responsible_user_id,
  };
}

function serializeWorkDocument(row: WorkDocumentRow) {
  return {
    id: row.id,
    travauxId: row.work_id,
    nomFichier: row.file_name,
    mimeType: row.mime_type,
    taille: row.size_bytes,
    ajouteParId: row.uploaded_by,
    dateAjout: isoDateTime(row.uploaded_at),
    url: `/api/works/${row.work_id}/documents/${row.id}`,
  };
}

function serializeDocument(row: DocumentRow & { is_latest?: boolean }) {
  return {
    id: row.id,
    bailId: row.lease_id,
    mandatId: row.mandate_id,
    proprieteId: row.property_id,
    proprietaireId: row.owner_id,
    locataireId: row.tenant_id,
    categorie: row.category,
    nomFichier: row.file_name,
    mimeType: row.mime_type,
    taille: row.size_bytes,
    version: row.version,
    versionPrecedenteId: row.previous_version_id,
    derniereVersion: row.is_latest !== false,
    ajouteParId: row.uploaded_by,
    dateAjout: isoDateTime(row.uploaded_at),
    url: `/api/documents/${row.id}/download`,
  };
}

function documentTargetFrom(
  source: Record<string, unknown>,
): { kind: DocumentTargetKind; id: number } {
  const found: Array<{ kind: DocumentTargetKind; id: number }> = [];
  for (const [key, kind] of Object.entries(TARGET_ALIASES)) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    const id = IdSchema.parse(value);
    if (!found.some((item) => item.kind === kind && item.id === id)) {
      found.push({ kind, id });
    }
  }
  if (found.length !== 1) {
    throw new ApiError(
      422,
      'DOCUMENT_TARGET_REQUIRED',
      'Rattachez le document à un seul bail, mandat, propriété, propriétaire ou locataire.',
    );
  }
  return found[0];
}

function targetFromBody(fields: FormidableFields): { kind: DocumentTargetKind; id: number } {
  const source: Record<string, unknown> = {};
  for (const key of Object.keys(TARGET_ALIASES)) {
    const value = firstField(fields, key);
    if (value !== undefined) source[key] = value;
  }
  return documentTargetFrom(source);
}

function targetFromQuery(query: Request['query']): { kind: DocumentTargetKind; id: number } {
  return documentTargetFrom(query as Record<string, unknown>);
}

async function findDocument(pool: DatabasePool, id: number): Promise<DocumentRow> {
  const { rows } = await pool.query<DocumentRow>(
    `SELECT d.*,
            NOT EXISTS (SELECT 1 FROM documents next WHERE next.previous_version_id = d.id) AS is_latest
     FROM documents d WHERE d.id = $1`,
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Document introuvable.');
  return rows[0];
}

async function targetOfDocument(
  client: DatabaseClient | DatabasePool,
  row: DocumentRow,
): Promise<DocumentTarget> {
  if (row.lease_id !== null) return resolveDocumentTarget(client, 'bail', row.lease_id);
  if (row.mandate_id !== null) return resolveDocumentTarget(client, 'mandat', row.mandate_id);
  if (row.property_id !== null) return resolveDocumentTarget(client, 'propriete', row.property_id);
  if (row.owner_id !== null) return resolveDocumentTarget(client, 'proprietaire', row.owner_id);
  if (row.tenant_id !== null) return resolveDocumentTarget(client, 'locataire', row.tenant_id);
  throw new ApiError(500, 'DOCUMENT_TARGET_MISSING', 'Document sans rattachement.');
}

export function createFileRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(requireAuth(pool), requirePasswordChange);

  router.get(['/properties/:id/photos', '/proprietes/:id/photos'], async (request, response) => {
    assertPermission(request.auth!, 'LOGEMENTS', 'LECTURE');
    const propertyId = IdSchema.parse(request.params.id);
    assertScope(request.auth!, [propertyId]);
    const exists = await pool.query('SELECT 1 FROM properties WHERE id = $1', [propertyId]);
    if (!exists.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');
    const { rows } = await pool.query<PhotoRow>(
      `SELECT * FROM property_photos
       WHERE property_id = $1
       ORDER BY sort_order ASC, created_at ASC`,
      [propertyId],
    );
    response.json({ data: rows.map(serializePhoto) });
  });

  router.post(['/properties/:id/photos', '/proprietes/:id/photos'], async (request, response) => {
    assertPermission(request.auth!, 'LOGEMENTS', 'MODIFICATION');
    const propertyId = IdSchema.parse(request.params.id);
    assertScope(request.auth!, [propertyId]);
    const exists = await pool.query('SELECT 1 FROM properties WHERE id = $1', [propertyId]);
    if (!exists.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Propriété introuvable.');

    const [, files] = await parseMultipart(request);
    const file = uploadFiles(files, 'fichier')[0] ?? uploadFiles(files, 'file')[0];
    if (!file) throw new ApiError(422, 'FILE_REQUIRED', 'Sélectionnez une photo.');
    const stored = await storeUpload(file, 'PHOTO');
    try {
      const row = await withTransaction(pool, async (client) => {
        const count = await client.query<{ total: number; cover: boolean }>(
          `SELECT COUNT(*)::int AS total, COALESCE(BOOL_OR(is_cover), FALSE) AS cover
           FROM property_photos WHERE property_id = $1`,
          [propertyId],
        );
        const inserted = await client.query<PhotoRow>(
          `INSERT INTO property_photos
             (id, property_id, storage_key, file_name, mime_type, size_bytes, is_cover, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING *`,
          [
            randomUUID(),
            propertyId,
            stored.storageKey,
            stored.fileName,
            stored.mimeType,
            stored.sizeBytes,
            count.rows[0].total === 0 || !count.rows[0].cover,
            count.rows[0].total,
          ],
        );
        return inserted.rows[0];
      });
      response.status(201).json({ data: serializePhoto(row) });
    } catch (error) {
      await removeStoredFile(stored.storageKey);
      throw error;
    }
  });

  router.get(['/properties/:id/photos/:photoId', '/proprietes/:id/photos/:photoId'], async (request, response) => {
    assertPermission(request.auth!, 'LOGEMENTS', 'LECTURE');
    const propertyId = IdSchema.parse(request.params.id);
    assertScope(request.auth!, [propertyId]);
    const photoId = String(request.params.photoId);
    const { rows } = await pool.query<PhotoRow>(
      'SELECT * FROM property_photos WHERE id = $1 AND property_id = $2',
      [photoId, propertyId],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Photo introuvable.');
    await sendStored(response, rows[0]);
  });

  router.delete(['/properties/:id/photos/:photoId', '/proprietes/:id/photos/:photoId'], async (request, response) => {
    assertPermission(request.auth!, 'LOGEMENTS', 'MODIFICATION');
    const propertyId = IdSchema.parse(request.params.id);
    assertScope(request.auth!, [propertyId]);
    const photoId = String(request.params.photoId);
    const { rows } = await pool.query<PhotoRow>(
      'SELECT * FROM property_photos WHERE id = $1 AND property_id = $2',
      [photoId, propertyId],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Photo introuvable.');
    await withTransaction(pool, async (client) => {
      await client.query('DELETE FROM property_photos WHERE id = $1', [photoId]);
      if (rows[0].is_cover) {
        await client.query(
          `UPDATE property_photos SET is_cover = TRUE
           WHERE id = (
             SELECT id FROM property_photos WHERE property_id = $1
             ORDER BY sort_order ASC, created_at ASC LIMIT 1
           )`,
          [propertyId],
        );
      }
    });
    await removeStoredFile(rows[0].storage_key);
    response.status(204).end();
  });

  router.put(
    ['/properties/:id/photos/:photoId/cover', '/proprietes/:id/photos/:photoId/couverture'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOGEMENTS', 'MODIFICATION');
      const propertyId = IdSchema.parse(request.params.id);
      assertScope(request.auth!, [propertyId]);
      const photoId = String(request.params.photoId);
      const exists = await pool.query('SELECT 1 FROM property_photos WHERE id = $1 AND property_id = $2', [photoId, propertyId]);
      if (!exists.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Photo introuvable.');
      await withTransaction(pool, async (client) => {
        await client.query('UPDATE property_photos SET is_cover = FALSE WHERE property_id = $1', [propertyId]);
        await client.query('UPDATE property_photos SET is_cover = TRUE WHERE id = $1', [photoId]);
      });
      response.json({ data: { id: photoId, estCouverture: true } });
    },
  );

  router.put(
    ['/properties/:id/photos/order', '/proprietes/:id/photos/ordre'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOGEMENTS', 'MODIFICATION');
      const propertyId = IdSchema.parse(request.params.id);
      assertScope(request.auth!, [propertyId]);
      const body = z.object({
        ids: z.array(z.string().min(1)).optional(),
        ordre: z.array(z.string().min(1)).optional(),
      }).parse(request.body);
      const ids = body.ids ?? body.ordre ?? [];
      const existing = await pool.query<{ id: string }>(
        'SELECT id FROM property_photos WHERE property_id = $1',
        [propertyId],
      );
      const existingIds = new Set(existing.rows.map((row) => row.id));
      if (ids.length !== existingIds.size || !ids.every((id) => existingIds.has(id))) {
        throw new ApiError(422, 'INVALID_PHOTO_ORDER', 'L’ordre doit contenir toutes les photos de la propriété.');
      }
      await withTransaction(pool, async (client) => {
        for (const [index, id] of ids.entries()) {
          await client.query('UPDATE property_photos SET sort_order = $1 WHERE id = $2', [index, id]);
        }
      });
      const { rows } = await pool.query<PhotoRow>(
        'SELECT * FROM property_photos WHERE property_id = $1 ORDER BY sort_order ASC',
        [propertyId],
      );
      response.json({ data: rows.map(serializePhoto) });
    },
  );

  router.get(['/tenants/:id/identity-documents', '/locataires/:id/pieces-identite'], async (request, response) => {
    assertPermission(request.auth!, 'LOCATAIRES', 'LECTURE');
    const tenantId = IdSchema.parse(request.params.id);
    const target = await resolveDocumentTarget(pool, 'locataire', tenantId);
    assertScope(request.auth!, target.propertyIds);
    const { rows } = await pool.query<IdentityRow>(
      `SELECT * FROM tenant_documents
       WHERE tenant_id = $1
       ORDER BY uploaded_at DESC, id DESC`,
      [tenantId],
    );
    response.json({ data: rows.map(serializeIdentity) });
  });

  router.post(['/tenants/:id/identity-documents', '/locataires/:id/pieces-identite'], async (request, response) => {
    assertPermission(request.auth!, 'LOCATAIRES', 'MODIFICATION');
    const tenantId = IdSchema.parse(request.params.id);
    const target = await resolveDocumentTarget(pool, 'locataire', tenantId);
    assertScope(request.auth!, target.propertyIds);
    const tenant = await pool.query<{ identity_type: string }>(
      'SELECT identity_type FROM tenants WHERE id = $1',
      [tenantId],
    );
    if (!tenant.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');

    const [fields, files] = await parseMultipart(request);
    const file = uploadFiles(files, 'fichier')[0] ?? uploadFiles(files, 'file')[0];
    if (!file) throw new ApiError(422, 'FILE_REQUIRED', 'Sélectionnez un fichier.');
    const type = z.enum(['CNI', 'Passeport', 'Attestation']).parse(
      firstField(fields, 'type') ?? firstField(fields, 'typePiece') ?? tenant.rows[0].identity_type,
    );
    const sideValue = firstField(fields, 'cote') ?? firstField(fields, 'side');
    const side = type === 'CNI'
      ? z.enum(['RECTO', 'VERSO']).parse(sideValue)
      : sideValue === undefined || sideValue === '' ? null : z.enum(['RECTO', 'VERSO']).parse(sideValue);

    const stored = await storeUpload(file, 'IDENTITY');
    try {
      const inserted = await pool.query<IdentityRow>(
        `INSERT INTO tenant_documents
           (tenant_id, identity_type, side, storage_key, file_name, mime_type, size_bytes, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          tenantId,
          type,
          side,
          stored.storageKey,
          stored.fileName,
          stored.mimeType,
          stored.sizeBytes,
          request.auth!.userId,
        ],
      );
      await audit(
        pool,
        request.auth!.userId,
        userName(request.auth!),
        'AJOUT',
        'PIECE_IDENTITE',
        inserted.rows[0].id,
        { locataireId: tenantId, type, cote: side, nomFichier: stored.fileName },
      );
      response.status(201).json({ data: serializeIdentity(inserted.rows[0]) });
    } catch (error) {
      await removeStoredFile(stored.storageKey);
      throw error;
    }
  });

  router.get(
    ['/tenants/:id/identity-documents/:documentId', '/locataires/:id/pieces-identite/:documentId'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOCATAIRES', 'LECTURE');
      const tenantId = IdSchema.parse(request.params.id);
      const target = await resolveDocumentTarget(pool, 'locataire', tenantId);
      assertScope(request.auth!, target.propertyIds);
      const documentId = IdSchema.parse(request.params.documentId);
      const { rows } = await pool.query<IdentityRow>(
        'SELECT * FROM tenant_documents WHERE id = $1 AND tenant_id = $2',
        [documentId, tenantId],
      );
      if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Pièce d’identité introuvable.');
      await audit(
        pool,
        request.auth!.userId,
        userName(request.auth!),
        'TELECHARGEMENT',
        'PIECE_IDENTITE',
        documentId,
        { locataireId: tenantId, nomFichier: rows[0].file_name },
      );
      await sendStored(response, rows[0]);
    },
  );

  router.delete(
    ['/tenants/:id/identity-documents/:documentId', '/locataires/:id/pieces-identite/:documentId'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOCATAIRES', 'MODIFICATION');
      const tenantId = IdSchema.parse(request.params.id);
      const target = await resolveDocumentTarget(pool, 'locataire', tenantId);
      assertScope(request.auth!, target.propertyIds);
      const documentId = IdSchema.parse(request.params.documentId);
      const { rows } = await pool.query<IdentityRow>(
        'SELECT * FROM tenant_documents WHERE id = $1 AND tenant_id = $2',
        [documentId, tenantId],
      );
      if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Pièce d’identité introuvable.');
      await pool.query('DELETE FROM tenant_documents WHERE id = $1', [documentId]);
      await removeStoredFile(rows[0].storage_key);
      await audit(
        pool,
        request.auth!.userId,
        userName(request.auth!),
        'SUPPRESSION',
        'PIECE_IDENTITE',
        documentId,
        { locataireId: tenantId, nomFichier: rows[0].file_name },
      );
      response.status(204).end();
    },
  );

  router.get(['/leases/:id/inspections', '/baux/:id/etats-des-lieux'], async (request, response) => {
    assertPermission(request.auth!, 'LOCATAIRES', 'LECTURE');
    const leaseId = IdSchema.parse(request.params.id);
    const target = await resolveDocumentTarget(pool, 'bail', leaseId);
    assertScope(request.auth!, target.propertyIds);
    const inspections = await pool.query<InspectionRow>(
      'SELECT * FROM inspections WHERE lease_id = $1 ORDER BY inspected_on DESC, id DESC',
      [leaseId],
    );
    const photos = inspections.rowCount
      ? await pool.query<InspectionPhotoRow>(
        'SELECT * FROM inspection_photos WHERE inspection_id = ANY($1::bigint[]) ORDER BY id ASC',
        [inspections.rows.map((row) => row.id)],
      )
      : { rows: [] as InspectionPhotoRow[] };
    response.json({
      data: inspections.rows.map((row) => serializeInspection(
        row,
        photos.rows.filter((photo) => photo.inspection_id === row.id),
      )),
    });
  });

  router.post(
    ['/leases/:id/inspections', '/baux/:id/etats-des-lieux'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOCATAIRES', 'MODIFICATION');
      const leaseId = IdSchema.parse(request.params.id);
      const target = await resolveDocumentTarget(pool, 'bail', leaseId);
      assertScope(request.auth!, target.propertyIds);
      const [fields, files] = await parseMultipart(request, { multiples: true, maxFiles: 10 });
      const kind = z.enum(['ENTREE', 'SORTIE']).parse(
        firstField(fields, 'type') ?? firstField(fields, 'kind'),
      );
      const inspectedOn = z.iso.date().parse(
        firstField(fields, 'date') ?? firstField(fields, 'inspectedOn'),
      );
      const observations = z.string().trim().min(1).max(4000).parse(firstField(fields, 'observations'));
      const storedFiles: Array<{ storageKey: string; mimeType: string; sizeBytes: number; fileName: string }> = [];
      try {
        for (const file of uploadFiles(files, 'photos')) {
          storedFiles.push(await storeUpload(file, 'PHOTO'));
        }
        const result = await withTransaction(pool, async (client) => {
          const inserted = await client.query<InspectionRow>(
            `INSERT INTO inspections
               (lease_id, kind, inspected_on, observations, photos, responsible_user_id)
             VALUES ($1, $2, $3, $4, '[]'::jsonb, $5)
             RETURNING *`,
            [leaseId, kind, inspectedOn, observations, request.auth!.userId],
          );
          const photoRows: InspectionPhotoRow[] = [];
          for (const stored of storedFiles) {
            const photo = await client.query<InspectionPhotoRow>(
              `INSERT INTO inspection_photos
                 (inspection_id, storage_key, file_name, mime_type, size_bytes)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING *`,
              [inserted.rows[0].id, stored.storageKey, stored.fileName, stored.mimeType, stored.sizeBytes],
            );
            photoRows.push(photo.rows[0]);
          }
          return { inspection: inserted.rows[0], photos: photoRows };
        });
        response.status(201).json({
          data: serializeInspection(result.inspection, result.photos),
        });
      } catch (error) {
        await Promise.all(storedFiles.map((file) => removeStoredFile(file.storageKey)));
        throw error;
      }
    },
  );

  router.get(
    ['/leases/:id/inspections/:inspectionId/photos/:photoId', '/baux/:id/etats-des-lieux/:inspectionId/photos/:photoId'],
    async (request, response) => {
      assertPermission(request.auth!, 'LOCATAIRES', 'LECTURE');
      const leaseId = IdSchema.parse(request.params.id);
      const target = await resolveDocumentTarget(pool, 'bail', leaseId);
      assertScope(request.auth!, target.propertyIds);
      const inspectionId = IdSchema.parse(request.params.inspectionId);
      const photoId = IdSchema.parse(request.params.photoId);
      const inspection = await pool.query('SELECT 1 FROM inspections WHERE id = $1 AND lease_id = $2', [inspectionId, leaseId]);
      if (!inspection.rowCount) throw new ApiError(404, 'NOT_FOUND', 'État des lieux introuvable.');
      const { rows } = await pool.query<InspectionPhotoRow>(
        'SELECT * FROM inspection_photos WHERE id = $1 AND inspection_id = $2',
        [photoId, inspectionId],
      );
      if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Photo introuvable.');
      await sendStored(response, rows[0]);
    },
  );

  router.get(['/works/:id/documents', '/travaux/:id/justificatifs'], async (request, response) => {
    assertPermission(request.auth!, 'TRAVAUX', 'LECTURE');
    const workId = IdSchema.parse(request.params.id);
    const work = await pool.query<{ property_id: number }>('SELECT property_id FROM works WHERE id = $1', [workId]);
    if (!work.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Travaux introuvables.');
    assertScope(request.auth!, [work.rows[0].property_id]);
    const { rows } = await pool.query<WorkDocumentRow>(
      'SELECT * FROM work_documents WHERE work_id = $1 ORDER BY uploaded_at DESC, id DESC',
      [workId],
    );
    response.json({ data: rows.map(serializeWorkDocument) });
  });

  router.post(['/works/:id/documents', '/travaux/:id/justificatifs'], async (request, response) => {
    assertPermission(request.auth!, 'TRAVAUX', 'MODIFICATION');
    const workId = IdSchema.parse(request.params.id);
    const work = await pool.query<{ property_id: number }>('SELECT property_id FROM works WHERE id = $1', [workId]);
    if (!work.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Travaux introuvables.');
    assertScope(request.auth!, [work.rows[0].property_id]);
    const [, files] = await parseMultipart(request, { multiples: true, maxFiles: 10 });
    const uploaded = uploadFiles(files, 'fichiers');
    const allUploads = uploaded.length
      ? uploaded
      : uploadFiles(files, 'justificatifs').length
        ? uploadFiles(files, 'justificatifs')
        : uploadFiles(files, 'fichier');
    if (allUploads.length === 0) throw new ApiError(422, 'FILE_REQUIRED', 'Sélectionnez au moins un justificatif.');
    const storedFiles: Array<{ storageKey: string; mimeType: string; sizeBytes: number; fileName: string }> = [];
    try {
      for (const file of allUploads) {
        storedFiles.push(await storeUpload(file, 'WORK_PROOF'));
      }
      const rows = await withTransaction(pool, async (client) => {
        const inserted: WorkDocumentRow[] = [];
        for (const stored of storedFiles) {
          const row = await client.query<WorkDocumentRow>(
            `INSERT INTO work_documents
               (work_id, storage_key, file_name, mime_type, size_bytes, uploaded_by)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [workId, stored.storageKey, stored.fileName, stored.mimeType, stored.sizeBytes, request.auth!.userId],
          );
          inserted.push(row.rows[0]);
        }
        return inserted;
      });
      response.status(201).json({ data: rows.map(serializeWorkDocument) });
    } catch (error) {
      await Promise.all(storedFiles.map((file) => removeStoredFile(file.storageKey)));
      throw error;
    }
  });

  router.get(['/works/:id/documents/:documentId', '/travaux/:id/justificatifs/:documentId'], async (request, response) => {
    assertPermission(request.auth!, 'TRAVAUX', 'LECTURE');
    const workId = IdSchema.parse(request.params.id);
    const work = await pool.query<{ property_id: number }>('SELECT property_id FROM works WHERE id = $1', [workId]);
    if (!work.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Travaux introuvables.');
    assertScope(request.auth!, [work.rows[0].property_id]);
    const documentId = IdSchema.parse(request.params.documentId);
    const { rows } = await pool.query<WorkDocumentRow>(
      'SELECT * FROM work_documents WHERE id = $1 AND work_id = $2',
      [documentId, workId],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Justificatif introuvable.');
    await sendStored(response, rows[0]);
  });

  router.delete(['/works/:id/documents/:documentId', '/travaux/:id/justificatifs/:documentId'], async (request, response) => {
    assertPermission(request.auth!, 'TRAVAUX', 'MODIFICATION');
    const workId = IdSchema.parse(request.params.id);
    const work = await pool.query<{ property_id: number }>('SELECT property_id FROM works WHERE id = $1', [workId]);
    if (!work.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Travaux introuvables.');
    assertScope(request.auth!, [work.rows[0].property_id]);
    const documentId = IdSchema.parse(request.params.documentId);
    const { rows } = await pool.query<WorkDocumentRow>(
      'SELECT * FROM work_documents WHERE id = $1 AND work_id = $2',
      [documentId, workId],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Justificatif introuvable.');
    await pool.query('DELETE FROM work_documents WHERE id = $1', [documentId]);
    await removeStoredFile(rows[0].storage_key);
    response.status(204).end();
  });

  router.get('/documents', async (request, response) => {
    const target = targetFromQuery(request.query);
    const resolved = await resolveDocumentTarget(pool, target.kind, target.id);
    assertPermission(request.auth!, resolved.module, 'LECTURE');
    assertScope(request.auth!, resolved.propertyIds);
    const category = request.query.categorie ?? request.query.category;
    if (category !== undefined && typeof category !== 'string') {
      throw new ApiError(400, 'INVALID_CATEGORY', 'Catégorie invalide.');
    }
    const params: unknown[] = [target.id];
    let categoryFilter = '';
    if (typeof category === 'string' && category.trim()) {
      params.push(category.trim());
      categoryFilter = 'AND d.category = $2';
    }
    const { rows } = await pool.query<DocumentRow>(
      `SELECT d.*,
              NOT EXISTS (SELECT 1 FROM documents next WHERE next.previous_version_id = d.id) AS is_latest
       FROM documents d
       WHERE d.${resolved.column} = $1 ${categoryFilter}
       ORDER BY d.category ASC, d.version DESC, d.uploaded_at DESC`,
      params,
    );
    response.json({ data: rows.map(serializeDocument) });
  });

  router.post('/documents', async (request, response) => {
    const [fields, files] = await parseMultipart(request);
    const target = targetFromBody(fields);
    const resolved = await resolveDocumentTarget(pool, target.kind, target.id);
    assertPermission(request.auth!, resolved.module, 'MODIFICATION');
    assertScope(request.auth!, resolved.propertyIds);
    const category = z.string().trim().min(1).max(80).parse(
      firstField(fields, 'categorie') ?? firstField(fields, 'category'),
    );
    const replaceValue = firstField(fields, 'remplaceDocumentId') ?? firstField(fields, 'replaceDocumentId');
    const replaceId = replaceValue ? IdSchema.parse(replaceValue) : null;
    const file = uploadFiles(files, 'fichier')[0] ?? uploadFiles(files, 'file')[0];
    if (!file) throw new ApiError(422, 'FILE_REQUIRED', 'Sélectionnez un document.');
    const stored = await storeUpload(file, 'DOCUMENT');

    try {
      const row = await withTransaction(pool, async (client) => {
        let version = 1;
        let previousVersionId: number | null = null;
        let action = 'AJOUT';
        if (replaceId !== null) {
          const old = await client.query<DocumentRow>(
            `SELECT * FROM documents
             WHERE id = $1 AND ${resolved.column} = $2 AND category = $3
             FOR UPDATE`,
            [replaceId, target.id, category],
          );
          if (!old.rows[0]) {
            throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document à remplacer introuvable.');
          }
          version = old.rows[0].version + 1;
          previousVersionId = old.rows[0].id;
          action = 'REMPLACEMENT';
        }
        const inserted = await client.query<DocumentRow>(
          `INSERT INTO documents
             (${resolved.column}, category, storage_key, file_name, mime_type, size_bytes,
              version, previous_version_id, uploaded_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [
            target.id,
            category,
            stored.storageKey,
            stored.fileName,
            stored.mimeType,
            stored.sizeBytes,
            version,
            previousVersionId,
            request.auth!.userId,
          ],
        );
        await audit(
          client,
          request.auth!.userId,
          userName(request.auth!),
          action,
          'DOCUMENT',
          inserted.rows[0].id,
          {
            cible: resolved.kind,
            cibleId: target.id,
            categorie: category,
            version,
            nomFichier: stored.fileName,
            versionPrecedenteId: previousVersionId,
          },
        );
        return inserted.rows[0];
      });
      response.status(201).json({ data: serializeDocument({ ...row, is_latest: true }) });
    } catch (error) {
      await removeStoredFile(stored.storageKey);
      throw error;
    }
  });

  router.get('/documents/:id/download', async (request, response) => {
    const documentId = IdSchema.parse(request.params.id);
    const document = await findDocument(pool, documentId);
    const target = await targetOfDocument(pool, document);
    assertPermission(request.auth!, target.module, 'LECTURE');
    assertScope(request.auth!, target.propertyIds);
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
      'TELECHARGEMENT',
      'DOCUMENT',
      documentId,
      {
        cible: target.kind,
        cibleId: target.id,
        categorie: document.category,
        version: document.version,
        nomFichier: document.file_name,
      },
    );
    await sendStored(response, document);
  });

  router.delete('/documents/:id', async (request, response) => {
    const documentId = IdSchema.parse(request.params.id);
    const document = await findDocument(pool, documentId);
    const target = await targetOfDocument(pool, document);
    assertPermission(request.auth!, target.module, 'MODIFICATION');
    assertScope(request.auth!, target.propertyIds);
    await pool.query('DELETE FROM documents WHERE id = $1', [documentId]);
    await removeStoredFile(document.storage_key);
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
      'SUPPRESSION',
      'DOCUMENT',
      documentId,
      {
        cible: target.kind,
        cibleId: target.id,
        categorie: document.category,
        version: document.version,
        nomFichier: document.file_name,
      },
    );
    response.status(204).end();
  });

  return router;
}
