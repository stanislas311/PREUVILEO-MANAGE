import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  requireAuth,
  requirePasswordChange,
  verifyPassword,
} from '../security/auth.js';
import { readSettingsConfig } from '../services/settings.js';
import {
  createBackup,
  findBackup,
  listBackups,
  restoreBackup,
  testBackupDirectory,
} from '../services/backup.js';

const requireAdmin: RequestHandler = (request, _response, next) => {
  const auth = request.auth;
  if (!auth || !(auth.roleName === 'Administrateur' || auth.protectedRole)) {
    next(new ApiError(403, 'FORBIDDEN', 'Cette action est réservée à la directrice.'));
    return;
  }
  next();
};

export function createBackupRouter(pool: DatabasePool): Router {
  const router = Router();

  router.use('/backups', requireAuth(pool), requirePasswordChange, requireAdmin);

  router.get('/backups', async (_request, response) => {
    response.json({ data: await listBackups(pool) });
  });

  router.post('/backups', async (request, response) => {
    const settings = await readSettingsConfig(pool);
    const backup = await createBackup(pool, {
      userId: request.auth!.userId,
      kind: 'MANUELLE',
      destination: settings.backup.destination,
    });
    await audit(
      pool,
      request.auth!.userId,
      [request.auth!.firstName, request.auth!.name].filter(Boolean).join(' ') || request.auth!.identifier,
      'CREATION',
      'backups',
      backup.id,
      { kind: backup.kind, fileName: backup.file_name, includesStorage: backup.includes_storage },
    );
    response.status(201).json({ data: backup });
  });

  router.get('/backups/:id/download', async (request, response, next) => {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const backup = await findBackup(pool, id);
    await audit(
      pool,
      request.auth!.userId,
      [request.auth!.firstName, request.auth!.name].filter(Boolean).join(' ') || request.auth!.identifier,
      'TELECHARGEMENT',
      'backups',
      backup.id,
      { fileName: backup.file_name },
    );
    response.download(backup.file_path, backup.file_name, (error) => {
      if (error && !response.headersSent) next(error);
    });
  });

  router.post('/backups/:id/restore', async (request, response) => {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const body = z.object({
      password: z.string().min(1).max(256),
      confirmation: z.literal('RESTAURER'),
    }).parse(request.body);

    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [request.auth!.userId],
    );
    if (!rows[0] || !(await verifyPassword(body.password, rows[0].password_hash))) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe de la directrice est invalide.');
    }

    const backup = await findBackup(pool, id);
    if (backup.status !== 'OK') {
      throw new ApiError(409, 'BACKUP_NOT_RESTORABLE', 'Cette sauvegarde n’est pas exploitable.');
    }

    const settings = await readSettingsConfig(pool);
    const safetyBackup = await createBackup(pool, {
      userId: request.auth!.userId,
      kind: 'SECURITE',
      destination: settings.backup.destination,
    });

    await restoreBackup(pool, backup);

    await audit(
      pool,
      request.auth!.userId,
      [request.auth!.firstName, request.auth!.name].filter(Boolean).join(' ') || request.auth!.identifier,
      'RESTAURATION',
      'backups',
      backup.id,
      { safetyBackupId: safetyBackup.id, fileName: backup.file_name },
    );

    response.json({
      data: {
        restored: true,
        safetyBackupId: safetyBackup.id,
      },
    });
  });

  router.post('/backups/test-directory', async (request, response) => {
    const body = z.object({ path: z.string().min(1).max(500) }).parse(request.body);
    const directory = await testBackupDirectory(body.path);
    response.json({ data: { path: directory } });
  });

  return router;
}
