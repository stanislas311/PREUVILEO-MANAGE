import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Router, type Request } from 'express';
import { formidable } from 'formidable';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  requireAuth,
  requireDirectrice,
  requirePasswordChange,
  verifyPassword,
} from '../security/auth.js';
import { readSettingsConfig } from '../services/settings.js';
import {
  createBackup,
  ensureBackupRecord,
  findBackup,
  listBackups,
  MAX_BACKUP_UPLOAD_BYTES,
  removeBackup,
  restoreVerifiedBackup,
  testBackupDirectory,
  verifyBackupArchive,
  type BackupRow,
  type VerifiedBackup,
} from '../services/backup.js';
import { firstField, uploadFiles } from '../services/fileStorage.js';

function userName(auth: NonNullable<Request['auth']>): string {
  return [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier;
}

async function verifyDirectorPassword(
  pool: DatabasePool,
  auth: NonNullable<Request['auth']>,
  password: string,
): Promise<void> {
  const { rows } = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1',
    [auth.userId],
  );
  if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe de la directrice est invalide.');
  }
}

async function parseUpload(request: Request) {
  const uploadDirectory = await mkdtemp(join(tmpdir(), 'preuvileo-upload-'));
  try {
    const [fields, files] = await formidable({
      uploadDir: uploadDirectory,
      maxFileSize: MAX_BACKUP_UPLOAD_BYTES,
      maxTotalFileSize: MAX_BACKUP_UPLOAD_BYTES,
      maxFiles: 1,
      multiples: false,
      allowEmptyFiles: false,
    }).parse(request);
    const file = uploadFiles(files, 'fichier')[0]
      ?? uploadFiles(files, 'file')[0]
      ?? uploadFiles(files, 'archive')[0];
    return { uploadDirectory, fields, file };
  } catch (error) {
    await rm(uploadDirectory, { recursive: true, force: true }).catch(() => undefined);
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      422,
      'UPLOAD_REJECTED',
      'Le fichier n’a pas pu être reçu. Vérifiez sa taille et réessayez.',
    );
  }
}

async function resolveRestoredUser(
  pool: DatabasePool,
  auth: NonNullable<Request['auth']>,
): Promise<{ id: number; name: string; first_name: string } | null> {
  try {
    const { rows } = await pool.query<{ id: number; name: string; first_name: string }>(
      `SELECT u.id, u.name, u.first_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.identifier = $1 OR r.protected = TRUE
       ORDER BY (u.identifier = $1) DESC, r.protected DESC, u.id ASC
       LIMIT 1`,
      [auth.identifier],
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

async function performRestore(
  pool: DatabasePool,
  auth: NonNullable<Request['auth']>,
  verified: VerifiedBackup,
  source: { backup?: BackupRow; fileName: string },
): Promise<{ safetyBackupId: number; restoredBackupId: number | null }> {
  const settings = await readSettingsConfig(pool);
  const safetyBackup = await createBackup(pool, {
    userId: auth.userId,
    kind: 'SECURITE',
    destination: settings.backup.destination,
    retention: null,
  });

  await restoreVerifiedBackup(pool, verified);

  const restoredUser = await resolveRestoredUser(pool, auth);
  const createdBy = restoredUser?.id ?? null;
  const safetyRecord = await ensureBackupRecord(
    pool,
    {
      fileName: safetyBackup.file_name,
      filePath: safetyBackup.file_path,
      sizeBytes: safetyBackup.size_bytes,
      kind: safetyBackup.kind,
      includesStorage: safetyBackup.includes_storage,
      createdAt: safetyBackup.created_at,
    },
    createdBy,
  );
  const restoredRecord = source.backup
    ? await ensureBackupRecord(
      pool,
      {
        fileName: source.backup.file_name,
        filePath: source.backup.file_path,
        sizeBytes: source.backup.size_bytes,
        kind: source.backup.kind,
        includesStorage: source.backup.includes_storage,
        createdAt: source.backup.created_at,
      },
      createdBy,
    )
    : null;

  const auditName = restoredUser
    ? [restoredUser.first_name, restoredUser.name].filter(Boolean).join(' ')
    : userName(auth);
  await audit(
    pool,
    createdBy,
    auditName,
    'RESTAURATION',
    'backups',
    restoredRecord?.id ?? source.backup?.id ?? safetyRecord.id,
    {
      safetyBackupId: safetyRecord.id,
      fileName: source.fileName,
      source: source.backup ? 'LISTE' : 'FICHIER',
    },
  );

  return {
    safetyBackupId: safetyRecord.id,
    restoredBackupId: restoredRecord?.id ?? null,
  };
}

export function createBackupRouter(pool: DatabasePool): Router {
  const router = Router();

  router.use('/backups', requireAuth(pool), requirePasswordChange, requireDirectrice);

  router.get('/backups', async (_request, response) => {
    response.json({ data: await listBackups(pool) });
  });

  router.post('/backups', async (request, response) => {
    const settings = await readSettingsConfig(pool);
    const backup = await createBackup(pool, {
      userId: request.auth!.userId,
      kind: 'MANUELLE',
      destination: settings.backup.destination,
      retention: settings.backup.retention,
    });
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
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
      userName(request.auth!),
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

    await verifyDirectorPassword(pool, request.auth!, body.password);

    const backup = await findBackup(pool, id);
    if (backup.status !== 'OK') {
      throw new ApiError(409, 'BACKUP_NOT_RESTORABLE', 'Cette sauvegarde n’est pas exploitable.');
    }
    if (backup.file_name.toLowerCase().endsWith('.dump')) {
      throw new ApiError(
        409,
        'BACKUP_LEGACY_FORMAT',
        'Cette ancienne sauvegarde ne peut pas être restaurée depuis l’application. Utilisez la procédure manuelle.',
      );
    }

    const verified = await verifyBackupArchive(backup.file_path);
    try {
      const result = await performRestore(pool, request.auth!, verified, {
        backup,
        fileName: backup.file_name,
      });
      response.json({ data: { restored: true, ...result } });
    } finally {
      await rm(verified.temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  router.post('/backups/restore-upload', async (request, response) => {
    const parsed = await parseUpload(request);
    try {
      const password = z.string().min(1).max(256).parse(firstField(parsed.fields, 'password'));
      const confirmation = z.literal('RESTAURER').parse(firstField(parsed.fields, 'confirmation'));
      void confirmation;

      if (!parsed.file) {
        throw new ApiError(422, 'BACKUP_FILE_REQUIRED', 'Sélectionnez une sauvegarde à restaurer.');
      }

      await verifyDirectorPassword(pool, request.auth!, password);

      const verified = await verifyBackupArchive(parsed.file.filepath);
      try {
        const result = await performRestore(pool, request.auth!, verified, {
          fileName: parsed.file.originalFilename ?? 'sauvegarde.tar.gz',
        });
        response.json({ data: { restored: true, ...result } });
      } finally {
        await rm(verified.temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
      }
    } finally {
      await rm(parsed.uploadDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  router.delete('/backups/:id', async (request, response) => {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const backup = await findBackup(pool, id);
    if (backup.kind !== 'SECURITE') {
      throw new ApiError(
        409,
        'BACKUP_DELETE_FORBIDDEN',
        'Seules les sauvegardes de sécurité peuvent être supprimées manuellement.',
      );
    }
    const removed = await removeBackup(pool, id);
    await audit(
      pool,
      request.auth!.userId,
      userName(request.auth!),
      'SUPPRESSION',
      'backups',
      removed.id,
      { kind: removed.kind, fileName: removed.file_name },
    );
    response.status(204).end();
  });

  router.post('/backups/test-directory', async (request, response) => {
    const body = z.object({ path: z.string().min(1).max(500) }).parse(request.body);
    const directory = await testBackupDirectory(body.path);
    response.json({ data: { path: directory } });
  });

  return router;
}
