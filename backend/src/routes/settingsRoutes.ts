import { Router, type RequestHandler } from 'express';
import { readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { ApiError } from '../http/errors.js';
import { requireAuth, requirePasswordChange, requirePermission } from '../security/auth.js';
import {
  buildSettingsSnapshot,
  readAppearance,
  readSettingsConfig,
  saveAppearance,
  saveLogoMetadata,
  saveReceiptNumber,
  saveSettingsSection,
  type SettingsSnapshot,
} from '../services/settings.js';
import { lastSuccessfulBackup } from '../services/backup.js';

const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const STORAGE_DIRECTORY = resolve(process.cwd(), 'backend', 'storage');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function isAdmin(request: { auth?: { roleName: string; protectedRole: boolean } }): boolean {
  return Boolean(request.auth && (request.auth.roleName === 'Administrateur' || request.auth.protectedRole));
}

const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!isAdmin(request)) {
    next(new ApiError(403, 'FORBIDDEN', 'Cette action est réservée à la directrice.'));
    return;
  }
  next();
};

function withoutBackup(snapshot: SettingsSnapshot): SettingsSnapshot {
  const { backup: _backup, ...rest } = snapshot;
  void _backup;
  return rest;
}

function decodeLogoPayload(payload: unknown): { buffer: Buffer; mimeType: string; extension: 'png' | 'svg' } {
  const body = z.object({
    fileName: z.string().max(200).optional(),
    mimeType: z.string().max(100).optional(),
    dataBase64: z.string().optional(),
    dataUrl: z.string().optional(),
  }).parse(payload);

  let base64 = body.dataBase64 ?? '';
  let mimeType = body.mimeType ?? '';
  if (body.dataUrl) {
    const match = /^data:([^;,]+);base64,(.+)$/.exec(body.dataUrl);
    if (!match) throw new ApiError(400, 'INVALID_LOGO', 'Le contenu du logo est invalide.');
    mimeType = match[1];
    base64 = match[2];
  }
  if (!base64) throw new ApiError(400, 'INVALID_LOGO', 'Aucun fichier de logo reçu.');

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) throw new ApiError(400, 'INVALID_LOGO', 'Le fichier du logo est vide.');
  if (buffer.length > LOGO_MAX_BYTES) {
    throw new ApiError(413, 'LOGO_TOO_LARGE', 'Le logo ne doit pas dépasser 2 Mo.');
  }

  const isPng = buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
  if (isPng) {
    return { buffer, mimeType: 'image/png', extension: 'png' };
  }

  const text = buffer.toString('utf8').trim();
  const looksLikeSvg = text.startsWith('<svg')
    || (text.startsWith('<?xml') && text.includes('<svg'));
  if (looksLikeSvg && (mimeType === '' || mimeType === 'image/svg+xml' || mimeType === 'text/xml')) {
    return { buffer, mimeType: 'image/svg+xml', extension: 'svg' };
  }

  throw new ApiError(400, 'INVALID_LOGO', 'Seuls les fichiers PNG et SVG sont acceptés.');
}

async function removeLogoFiles(): Promise<void> {
  await Promise.all([
    rm(resolve(STORAGE_DIRECTORY, 'agency-logo.png'), { force: true }),
    rm(resolve(STORAGE_DIRECTORY, 'agency-logo.svg'), { force: true }),
  ]);
}

export function createSettingsRouter(pool: DatabasePool): Router {
  const router = Router();

  router.get('/settings/public', async (_request, response) => {
    const settings = await readSettingsConfig(pool);
    response.json({
      data: {
        ...settings.identity,
        logoUrl: settings.identity.logoFileName ? '/api/settings/logo' : null,
      },
    });
  });

  router.get('/settings/logo', async (_request, response) => {
    const settings = await readSettingsConfig(pool);
    if (!settings.identity.logoFileName) {
      throw new ApiError(404, 'NOT_FOUND', 'Aucun logo enregistré.');
    }
    const fileName = basename(settings.identity.logoFileName);
    const filePath = resolve(STORAGE_DIRECTORY, fileName);
    let contents: Buffer;
    try {
      contents = await readFile(filePath);
    } catch {
      throw new ApiError(404, 'NOT_FOUND', 'Le fichier du logo est introuvable.');
    }
    response.set('Content-Type', settings.identity.logoMimeType ?? 'application/octet-stream');
    response.set('X-Content-Type-Options', 'nosniff');
    response.set('Cache-Control', 'no-cache');
    if (settings.identity.logoMimeType === 'image/svg+xml') {
      response.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
    response.send(contents);
  });

  router.use('/settings', requireAuth(pool), requirePasswordChange);

  router.get('/settings', requirePermission('PARAMETRES', 'LECTURE'), async (request, response) => {
    const snapshot = await buildSettingsSnapshot(pool);
    response.json({ data: isAdmin(request) ? snapshot : withoutBackup(snapshot) });
  });

  router.get('/settings/host', requirePermission('PARAMETRES', 'LECTURE'), async (request, response) => {
    let database = 'connectée';
    try {
      await pool.query('SELECT 1');
    } catch {
      database = 'indisponible';
    }
    const sessions = await pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM sessions
       WHERE revoked_at IS NULL AND expires_at > NOW()`,
    );
    let version = '1.0.0';
    try {
      const packageJson = JSON.parse(
        await readFile(resolve(process.cwd(), 'package.json'), 'utf8'),
      ) as { version?: unknown };
      if (typeof packageJson.version === 'string') version = packageJson.version;
    } catch {
      // La version reste la valeur par défaut si package.json est illisible.
    }
    const lastBackup = await lastSuccessfulBackup(pool);
    response.json({
      data: {
        apiUrl: `${request.protocol}://${request.get('host')}/api`,
        database,
        version,
        activeSessions: Number(sessions.rows[0]?.total ?? 0),
        lastBackupAt: lastBackup?.created_at ?? null,
      },
    });
  });

  router.get('/settings/appearance', async (request, response) => {
    response.json({ data: await readAppearance(pool, request.auth!.userId) });
  });

  router.put('/settings/appearance', async (request, response) => {
    response.json({ data: await saveAppearance(pool, request.auth!.userId, request.body) });
  });

  for (const section of ['identity', 'rules', 'security'] as const) {
    router.put(
      `/settings/${section}`,
      requirePermission('PARAMETRES', 'MODIFICATION'),
      async (request, response) => {
        const snapshot = await saveSettingsSection(
          pool,
          section,
          request.body?.data ?? request.body,
          request.auth!,
        );
        response.json({ data: isAdmin(request) ? snapshot : withoutBackup(snapshot) });
      },
    );
  }

  router.put(
    '/settings/receipts',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    async (request, response) => {
      const snapshot = await saveReceiptNumber(
        pool,
        request.body?.data ?? request.body,
        request.auth!,
      );
      response.json({ data: isAdmin(request) ? snapshot : withoutBackup(snapshot) });
    },
  );

  router.put(
    '/settings/backup',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    requireAdmin,
    async (request, response) => {
      const snapshot = await saveSettingsSection(
        pool,
        'backup',
        request.body?.data ?? request.body,
        request.auth!,
      );
      response.json({ data: snapshot });
    },
  );

  router.post(
    '/settings/logo',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    async (request, response) => {
      const logo = decodeLogoPayload(request.body);
      await mkdir(STORAGE_DIRECTORY, { recursive: true });
      await removeLogoFiles();
      const fileName = `agency-logo.${logo.extension}`;
      await writeFile(resolve(STORAGE_DIRECTORY, fileName), logo.buffer);
      try {
        const snapshot = await saveLogoMetadata(pool, request.auth!, {
          fileName,
          mimeType: logo.mimeType,
          updatedAt: new Date().toISOString(),
        });
        response.json({ data: isAdmin(request) ? snapshot : withoutBackup(snapshot) });
      } catch (error) {
        await rm(resolve(STORAGE_DIRECTORY, fileName), { force: true });
        throw error;
      }
    },
  );

  router.delete(
    '/settings/logo',
    requirePermission('PARAMETRES', 'MODIFICATION'),
    async (request, response) => {
      await removeLogoFiles();
      const snapshot = await saveLogoMetadata(pool, request.auth!, null);
      response.json({ data: isAdmin(request) ? snapshot : withoutBackup(snapshot) });
    },
  );

  return router;
}
