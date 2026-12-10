import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { audit, type AuthContext } from '../security/auth.js';
import { sanitizeDocumentHtml } from './documentHtml.js';

export type DocumentTemplateTarget = 'BAIL' | 'MANDAT' | 'DOCUMENT';

export interface DocumentTemplateRow {
  id: number;
  code: string;
  name: string;
  description: string;
  target_kind: DocumentTemplateTarget;
  category: string;
  content_html: string;
  default_content_html: string;
  version: number;
  sort_order: number;
  updated_by: number | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface DocumentTemplateVersionRow {
  id: number;
  template_id: number;
  version: number;
  content_html: string;
  created_by: number | null;
  created_at: Date | string;
}

function templateName(auth: AuthContext): string {
  return [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier;
}

function assertContent(html: string): string {
  const sanitized = sanitizeDocumentHtml(html);
  if (!sanitized.replace(/<[^>]*>/g, '').trim()) {
    throw new ApiError(422, 'TEMPLATE_EMPTY', 'Le modèle doit contenir du texte.');
  }
  return sanitized;
}

export async function listDocumentTemplates(
  pool: DatabasePool,
  target?: DocumentTemplateTarget,
): Promise<DocumentTemplateRow[]> {
  const params: unknown[] = [];
  let filter = '';
  if (target) {
    params.push(target);
    filter = 'WHERE target_kind = $1';
  }
  const { rows } = await pool.query<DocumentTemplateRow>(
    `SELECT * FROM document_templates ${filter} ORDER BY sort_order ASC, name ASC`,
    params,
  );
  return rows;
}

export async function readDocumentTemplate(pool: DatabasePool, id: number): Promise<DocumentTemplateRow> {
  const { rows } = await pool.query<DocumentTemplateRow>(
    'SELECT * FROM document_templates WHERE id = $1',
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'TEMPLATE_NOT_FOUND', 'Modèle de document introuvable.');
  return rows[0];
}

export async function updateDocumentTemplate(
  pool: DatabasePool,
  id: number,
  contentHtml: string,
  auth: AuthContext,
): Promise<DocumentTemplateRow> {
  const sanitized = assertContent(contentHtml);
  return withTransaction(pool, async (client) => {
    const current = await client.query<DocumentTemplateRow>(
      'SELECT * FROM document_templates WHERE id = $1 FOR UPDATE',
      [id],
    );
    const template = current.rows[0];
    if (!template) throw new ApiError(404, 'TEMPLATE_NOT_FOUND', 'Modèle de document introuvable.');
    const version = template.version + 1;
    await client.query(
      `INSERT INTO document_template_versions (template_id, version, content_html, created_by)
       VALUES ($1, $2, $3, $4)`,
      [id, version, sanitized, auth.userId],
    );
    const updated = await client.query<DocumentTemplateRow>(
      `UPDATE document_templates
       SET content_html = $1, version = $2, updated_by = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [sanitized, version, auth.userId, id],
    );
    await audit(
      client,
      auth.userId,
      templateName(auth),
      'MODIFICATION',
      'MODELE_DOCUMENT',
      id,
      { code: template.code, version, nom: template.name },
    );
    return updated.rows[0];
  });
}

export async function restoreDocumentTemplate(
  pool: DatabasePool,
  id: number,
  auth: AuthContext,
): Promise<DocumentTemplateRow> {
  return withTransaction(pool, async (client) => {
    const current = await client.query<DocumentTemplateRow>(
      'SELECT * FROM document_templates WHERE id = $1 FOR UPDATE',
      [id],
    );
    const template = current.rows[0];
    if (!template) throw new ApiError(404, 'TEMPLATE_NOT_FOUND', 'Modèle de document introuvable.');
    const version = template.version + 1;
    await client.query(
      `INSERT INTO document_template_versions (template_id, version, content_html, created_by)
       VALUES ($1, $2, $3, $4)`,
      [id, version, template.default_content_html, auth.userId],
    );
    const updated = await client.query<DocumentTemplateRow>(
      `UPDATE document_templates
       SET content_html = $1, version = $2, updated_by = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [template.default_content_html, version, auth.userId, id],
    );
    await audit(
      client,
      auth.userId,
      templateName(auth),
      'RESTAURATION',
      'MODELE_DOCUMENT',
      id,
      { code: template.code, version, nom: template.name },
    );
    return updated.rows[0];
  });
}

export async function listDocumentTemplateVersions(
  pool: DatabasePool,
  id: number,
): Promise<DocumentTemplateVersionRow[]> {
  await readDocumentTemplate(pool, id);
  const { rows } = await pool.query<DocumentTemplateVersionRow>(
    `SELECT * FROM document_template_versions
     WHERE template_id = $1
     ORDER BY version DESC`,
    [id],
  );
  return rows;
}

export function templatePlaceholders(html: string): string[] {
  return [...new Set([...html.matchAll(/\{\{([A-Za-z0-9_]+)\}\}/g)].map((match) => match[1]))].sort();
}
