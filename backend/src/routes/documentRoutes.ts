import { Router, type Request } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  requireAuth,
  requireDirectrice,
  requirePasswordChange,
  requirePermission,
  type AuthContext,
} from '../security/auth.js';
import { loadDocumentBranding } from '../services/documentBranding.js';
import {
  assertDocumentPermission,
  assertDocumentScope,
  buildDocumentValues,
  fillDocumentTemplate,
  resolveDocumentTarget,
  targetKindFromAliases,
  type DocumentTargetKind,
  type ResolvedDocumentTarget,
} from '../services/documentContext.js';
import { renderDocumentDocx } from '../services/documentDocx.js';
import { sanitizeDocumentHtml } from '../services/documentHtml.js';
import { renderDocumentPdf } from '../services/documentPdf.js';
import {
  listDocumentTemplateVersions,
  listDocumentTemplates,
  readDocumentTemplate,
  restoreDocumentTemplate,
  templatePlaceholders,
  updateDocumentTemplate,
  type DocumentTemplateRow,
} from '../services/documentTemplates.js';
import {
  contentDisposition,
  readStoredFile,
  removeStoredFile,
  safeOriginalName,
  saveStoredFile,
} from '../services/fileStorage.js';

const IdSchema = z.coerce.number().int().positive();
const TargetSchema = z.enum(['BAIL', 'MANDAT', 'DOCUMENT']);

interface DocumentRecord extends Record<string, unknown> {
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
  template_id: number | null;
  content_html: string | null;
}

function isoDateTime(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value ?? '')).toISOString();
}

function userName(auth: AuthContext): string {
  return [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier;
}

function serializeTemplate(row: DocumentTemplateRow) {
  return {
    id: row.id,
    code: row.code,
    nom: row.name,
    description: row.description,
    cible: row.target_kind,
    categorie: row.category,
    contenuHtml: row.content_html,
    version: row.version,
    ordre: row.sort_order,
    placeholders: templatePlaceholders(row.content_html),
    modifieParId: row.updated_by,
    dateCreation: isoDateTime(row.created_at),
    dateModification: isoDateTime(row.updated_at),
  };
}

function serializeVersion(row: {
  id: number;
  template_id: number;
  version: number;
  created_by: number | null;
  created_at: Date | string;
}) {
  return {
    id: row.id,
    modeleId: row.template_id,
    version: row.version,
    creeParId: row.created_by,
    dateCreation: isoDateTime(row.created_at),
  };
}

function serializeDocument(row: DocumentRecord & { is_latest?: boolean }) {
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
    modeleId: row.template_id,
    contenuDisponible: Boolean(row.content_html),
    ajouteParId: row.uploaded_by,
    dateAjout: isoDateTime(row.uploaded_at),
    url: `/api/documents/${row.id}/download`,
  };
}

function assertTemplateCompatible(template: DocumentTemplateRow, target: ResolvedDocumentTarget): void {
  if (template.target_kind === 'DOCUMENT') return;
  if (template.target_kind === 'BAIL' && target.kind === 'bail') return;
  if (template.target_kind === 'MANDAT' && target.kind === 'mandat') return;
  throw new ApiError(
    422,
    'TEMPLATE_TARGET_MISMATCH',
    'Ce modèle ne correspond pas au document choisi.',
  );
}

function safeDocumentName(base: string, extension: '.docx'): string {
  const cleaned = safeOriginalName(base)
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  const name = cleaned || 'document';
  return name.toLowerCase().endsWith(extension) ? name : `${name}${extension}`;
}

async function findDocument(pool: DatabasePool, id: number): Promise<DocumentRecord> {
  const { rows } = await pool.query<DocumentRecord>(
    `SELECT d.*,
            NOT EXISTS (SELECT 1 FROM documents next WHERE next.previous_version_id = d.id) AS is_latest
     FROM documents d WHERE d.id = $1`,
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Document introuvable.');
  return rows[0];
}

async function targetOfDocument(
  client: Parameters<typeof resolveDocumentTarget>[0],
  row: DocumentRecord,
): Promise<ResolvedDocumentTarget> {
  if (row.lease_id !== null) return resolveDocumentTarget(client, 'bail', row.lease_id);
  if (row.mandate_id !== null) return resolveDocumentTarget(client, 'mandat', row.mandate_id);
  if (row.property_id !== null) return resolveDocumentTarget(client, 'propriete', row.property_id);
  if (row.owner_id !== null) return resolveDocumentTarget(client, 'proprietaire', row.owner_id);
  if (row.tenant_id !== null) return resolveDocumentTarget(client, 'locataire', row.tenant_id);
  throw new ApiError(500, 'DOCUMENT_TARGET_MISSING', 'Document sans rattachement.');
}

function targetFromQuery(request: Request): { kind: DocumentTargetKind; id: number } {
  return targetKindFromAliases(request.query as Record<string, unknown>);
}

function targetFromBody(request: Request): { kind: DocumentTargetKind; id: number } {
  return targetKindFromAliases((request.body ?? {}) as Record<string, unknown>);
}

function formattedDueRows(rows: Array<{
  month: number;
  year: number;
  due_date: Date | string;
  amount: number;
  paid_amount: number;
  remaining: number;
}>) {
  return rows.map((row) => ({
    periode: `${row.month}/${row.year}`,
    dateLimite: typeof row.due_date === 'string' ? row.due_date.slice(0, 10) : row.due_date.toISOString().slice(0, 10),
    montant: Number(row.amount),
    resteDu: Number(row.remaining),
  }));
}

const UpdateTemplateSchema = z.object({
  contenuHtml: z.string().min(1).max(200_000).optional(),
  contentHtml: z.string().min(1).max(200_000).optional(),
}).refine((body) => Boolean(body.contenuHtml ?? body.contentHtml), {
  message: 'Le contenu du modèle est requis.',
});

const GenerateDocumentSchema = z.object({
  modeleId: z.coerce.number().int().positive().optional(),
  templateId: z.coerce.number().int().positive().optional(),
  contenuHtml: z.string().min(1).max(200_000).optional(),
  contentHtml: z.string().min(1).max(200_000).optional(),
  nomFichier: z.string().max(150).optional(),
  fileName: z.string().max(150).optional(),
  remplaceDocumentId: z.coerce.number().int().positive().optional(),
  replaceDocumentId: z.coerce.number().int().positive().optional(),
  categorie: z.string().trim().min(1).max(80).optional(),
  category: z.string().trim().min(1).max(80).optional(),
}).passthrough();

export function createDocumentRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(requireAuth(pool), requirePasswordChange);

  router.get('/document-templates', async (request, response) => {
    const target = TargetSchema.optional().parse(
      request.query.cible ?? request.query.target ?? request.query.targetKind,
    );
    const rows = await listDocumentTemplates(pool, target);
    response.json({ data: rows.map(serializeTemplate) });
  });

  router.get('/document-templates/:id', async (request, response) => {
    const template = await readDocumentTemplate(pool, IdSchema.parse(request.params.id));
    response.json({ data: serializeTemplate(template) });
  });

  router.get('/document-templates/:id/prepare', async (request, response) => {
    const template = await readDocumentTemplate(pool, IdSchema.parse(request.params.id));
    const requested = targetFromQuery(request);
    const target = await resolveDocumentTarget(pool, requested.kind, requested.id);
    assertDocumentPermission(request.auth!, target, 'LECTURE');
    assertDocumentScope(request.auth!, target);
    assertTemplateCompatible(template, target);
    const branding = await loadDocumentBranding(pool);
    const fill = await buildDocumentValues(pool, target, branding);
    const html = sanitizeDocumentHtml(fillDocumentTemplate(template.content_html, fill.values));
    response.json({
      data: {
        modele: serializeTemplate(template),
        cible: {
          type: target.kind,
          id: target.id,
          module: target.module,
          propertyIds: target.propertyIds,
        },
        contenuHtml: html,
        placeholders: templatePlaceholders(template.content_html),
        impayes: formattedDueRows(fill.dueRows),
      },
    });
  });

  router.put(
    '/document-templates/:id',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
      const body = UpdateTemplateSchema.parse(request.body);
      const template = await updateDocumentTemplate(
        pool,
        IdSchema.parse(request.params.id),
        body.contenuHtml ?? body.contentHtml ?? '',
        request.auth!,
      );
      response.json({ data: serializeTemplate(template) });
    },
  );

  router.post(
    '/document-templates/:id/restore',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
      const template = await restoreDocumentTemplate(
        pool,
        IdSchema.parse(request.params.id),
        request.auth!,
      );
      response.json({ data: serializeTemplate(template) });
    },
  );

  router.get(
    '/document-templates/:id/versions',
    requirePermission('PARAMETRES', 'LECTURE'),
    async (request, response) => {
      const rows = await listDocumentTemplateVersions(pool, IdSchema.parse(request.params.id));
      response.json({ data: rows.map(serializeVersion) });
    },
  );

  router.post('/documents/generated', async (request, response) => {
    const body = GenerateDocumentSchema.parse(request.body ?? {});
    const requested = targetFromBody(request);
    const target = await resolveDocumentTarget(pool, requested.kind, requested.id);
    assertDocumentPermission(request.auth!, target, 'MODIFICATION');
    assertDocumentScope(request.auth!, target);
    const templateId = body.modeleId ?? body.templateId;
    const template = templateId ? await readDocumentTemplate(pool, templateId) : null;
    if (template) assertTemplateCompatible(template, target);
    const rawHtml = body.contenuHtml ?? body.contentHtml;
    if (!rawHtml) {
      throw new ApiError(422, 'DOCUMENT_CONTENT_REQUIRED', 'Le contenu du document est requis.');
    }
    const contentHtml = sanitizeDocumentHtml(rawHtml);
    if (!contentHtml.replace(/<[^>]*>/g, '').trim()) {
      throw new ApiError(422, 'DOCUMENT_EMPTY', 'Le document doit contenir du texte.');
    }
    const category = template
      ? template.category
      : (body.categorie ?? body.category ?? 'Courrier');
    const branding = await loadDocumentBranding(pool);
    const docx = await renderDocumentDocx(contentHtml, branding);
    const fileName = safeDocumentName(
      body.nomFichier ?? body.fileName ?? (template ? `${template.name}.docx` : 'Document.docx'),
      '.docx',
    );
    const stored = await saveStoredFile(docx, {
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      extension: '.docx',
      sizeBytes: docx.length,
    });
    const replaceId = body.remplaceDocumentId ?? body.replaceDocumentId ?? null;

    try {
      const row = await withTransaction(pool, async (client) => {
        let version = 1;
        let previousVersionId: number | null = null;
        let action = 'AJOUT';
        if (replaceId !== null) {
          const old = await client.query<DocumentRecord>(
            `SELECT * FROM documents
             WHERE id = $1 AND ${target.column} = $2 AND category = $3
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
        const inserted = await client.query<DocumentRecord>(
          `INSERT INTO documents
             (${target.column}, category, storage_key, file_name, mime_type, size_bytes,
              version, previous_version_id, uploaded_by, template_id, content_html)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           RETURNING *`,
          [
            target.id,
            category,
            stored,
            fileName,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            docx.length,
            version,
            previousVersionId,
            request.auth!.userId,
            template?.id ?? null,
            contentHtml,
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
            cible: target.kind,
            cibleId: target.id,
            modeleId: template?.id ?? null,
            modeleCode: template?.code ?? 'LIBRE',
            categorie: category,
            version,
            nomFichier: fileName,
            versionPrecedenteId: previousVersionId,
          },
        );
        return inserted.rows[0];
      });
      response.status(201).json({ data: serializeDocument({ ...row, is_latest: true }) });
    } catch (error) {
      await removeStoredFile(stored);
      throw error;
    }
  });

  router.get('/documents/:id/content', async (request, response) => {
    const document = await findDocument(pool, IdSchema.parse(request.params.id));
    const target = await targetOfDocument(pool, document);
    assertDocumentPermission(request.auth!, target, 'LECTURE');
    assertDocumentScope(request.auth!, target);
    if (!document.content_html) {
      throw new ApiError(
        409,
        'DOCUMENT_CONTENT_MISSING',
        'Ce document ne contient pas de texte modifiable.',
      );
    }
    response.json({
      data: {
        id: document.id,
        modeleId: document.template_id,
        contenuHtml: document.content_html,
        version: document.version,
        categorie: document.category,
      },
    });
  });

  router.get('/documents/:id/export/pdf', async (request, response) => {
    const document = await findDocument(pool, IdSchema.parse(request.params.id));
    const target = await targetOfDocument(pool, document);
    assertDocumentPermission(request.auth!, target, 'LECTURE');
    assertDocumentScope(request.auth!, target);
    if (!document.content_html) {
      throw new ApiError(
        409,
        'DOCUMENT_CONTENT_MISSING',
        'Ce document ne contient pas de texte exploitable pour créer un PDF.',
      );
    }
    const branding = await loadDocumentBranding(pool);
    const pdf = await renderDocumentPdf(document.content_html, branding);
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
      'TELECHARGEMENT',
      'DOCUMENT',
      document.id,
      { format: 'PDF', categorie: document.category, version: document.version },
    );
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      contentDisposition(document.file_name.replace(/\.docx$/i, '.pdf')),
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    response.send(pdf);
  });

  router.get('/documents/:id/export/docx', async (request, response) => {
    const document = await findDocument(pool, IdSchema.parse(request.params.id));
    const target = await targetOfDocument(pool, document);
    assertDocumentPermission(request.auth!, target, 'LECTURE');
    assertDocumentScope(request.auth!, target);
    const contents = await readStoredFile(document.storage_key);
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
      'TELECHARGEMENT',
      'DOCUMENT',
      document.id,
      { format: 'DOCX', categorie: document.category, version: document.version },
    );
    response.setHeader('Content-Type', document.mime_type);
    response.setHeader('Content-Disposition', contentDisposition(document.file_name));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    response.send(contents);
  });

  return router;
}
