import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { readConfig } from '../config.js';
import { ApiError } from '../http/errors.js';

export type BackupKind = 'MANUELLE' | 'AUTOMATIQUE' | 'SECURITE';

export interface BackupRow {
  id: number;
  file_name: string;
  file_path: string;
  size_bytes: number;
  kind: BackupKind;
  status: 'OK' | 'ECHEC';
  includes_storage: boolean;
  created_by: number | null;
  created_at: string;
  error_message: string | null;
}

export interface BackupManifest {
  format: 'PREUVILEO_BACKUP_ARCHIVE_V1';
  createdAt: string;
  database: {
    fileName: 'database.dump';
    sizeBytes: number;
    sha256: string;
    migrations: Array<{ name: string; appliedAt: string | null }>;
  };
  storage: {
    included: boolean;
    fileCount: number;
    sizeBytes: number;
  };
}

export interface VerifiedBackup {
  temporaryDirectory: string;
  dumpPath: string;
  storagePath: string;
  manifest: BackupManifest;
}

export const MAX_BACKUP_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024;

const BACKUP_FORMAT = 'PREUVILEO_BACKUP_ARCHIVE_V1';
const DATABASE_FILE = 'database.dump';
const MANIFEST_FILE = 'manifest.json';
const STORAGE_DIRECTORY = 'storage';
const DEFAULT_RETENTION = 30;

const ManifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  createdAt: z.string().min(1).refine((value) => !Number.isNaN(Date.parse(value))),
  database: z.object({
    fileName: z.literal(DATABASE_FILE),
    sizeBytes: z.number().int().nonnegative(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    migrations: z.array(z.object({
      name: z.string().min(1),
      appliedAt: z.string().nullable(),
    })),
  }),
  storage: z.object({
    included: z.boolean(),
    fileCount: z.number().int().nonnegative(),
    sizeBytes: z.number().int().nonnegative(),
  }),
});

const INVALID_ARCHIVE_MESSAGE = 'Ce fichier n’est pas une sauvegarde reconnue par l’application.';

interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

function runCommand(command: string, args: string[], env: NodeJS.ProcessEnv = {}): Promise<CommandResult> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once('error', reject);
    child.once('exit', (code) => resolvePromise({ code: code ?? 1, stdout, stderr }));
  });
}

export function parseDatabaseTarget(connectionString: string) {
  const url = new URL(connectionString);
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  const password = decodeURIComponent(url.password);
  url.password = '';
  return { url, database, password };
}

export function assertRestoreAllowed(database: string): void {
  const allowed = process.env.NODE_ENV === 'test'
    ? ['preuvileo_essais']
    : ['preuvileo', 'preuvileo_essais'];
  if (!allowed.includes(database)) {
    throw new ApiError(
      400,
      'RESTORE_TARGET_REFUSED',
      'La restauration n’est pas autorisée sur ce poste.',
    );
  }
}

function assertOutsideRepository(directory: string): void {
  const repositoryRoot = process.cwd();
  const relativePath = relative(repositoryRoot, directory);
  if (
    relativePath === ''
    || (relativePath !== '..'
      && !relativePath.startsWith(`..${sep}`)
      && !isAbsolute(relativePath))
  ) {
    throw new ApiError(
      400,
      'UNSAFE_DIRECTORY',
      'Le dossier de sauvegarde doit être situé hors du dépôt de l’application.',
    );
  }
}

export async function resolveBackupDirectory(destination?: string): Promise<string> {
  const configured = destination?.trim()
    || process.env.PREUVILEO_BACKUP_DIR
    || resolve(process.cwd(), '..', 'PREUVILEO-backups');
  const directory = resolve(configured);
  assertOutsideRepository(directory);
  await mkdir(directory, { recursive: true });
  const probe = join(directory, `.preuvileo-write-test-${Date.now()}`);
  await writeFile(probe, 'ok', 'utf8');
  await rm(probe, { force: true });
  return directory;
}

async function runPgDump(connectionString: string, outputFile: string): Promise<void> {
  const target = parseDatabaseTarget(connectionString);
  const result = await runCommand(
    'pg_dump',
    ['--format=custom', '--file', outputFile, '--dbname', target.url.toString()],
    { PGPASSWORD: target.password },
  );
  if (result.code !== 0) {
    throw new Error(`pg_dump a échoué (code ${result.code}). ${result.stderr.trim()}`.trim());
  }
}

async function runPgRestore(connectionString: string, inputFile: string): Promise<void> {
  const target = parseDatabaseTarget(connectionString);
  const result = await runCommand(
    'pg_restore',
    [
      '--clean',
      '--if-exists',
      '--no-owner',
      '--no-privileges',
      '--single-transaction',
      '--dbname',
      target.url.toString(),
      inputFile,
    ],
    { PGPASSWORD: target.password },
  );
  if (result.code !== 0) {
    throw new Error(`pg_restore a échoué (code ${result.code}). ${result.stderr.trim()}`.trim());
  }
}

async function runTarCreate(sourceDirectory: string, outputFile: string): Promise<void> {
  const result = await runCommand('tar', ['-czf', outputFile, '-C', sourceDirectory, '.']);
  if (result.code !== 0) {
    throw new Error(`La création de l’archive a échoué. ${result.stderr.trim()}`.trim());
  }
}

async function runTarList(archive: string): Promise<string[]> {
  const result = await runCommand('tar', ['-tzf', archive]);
  if (result.code !== 0) {
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }
  return result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

async function runTarExtract(archive: string, targetDirectory: string): Promise<void> {
  const result = await runCommand('tar', ['-xzf', archive, '-C', targetDirectory]);
  if (result.code !== 0) {
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }
}

async function sha256File(filePath: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

async function directoryStats(directory: string): Promise<{ fileCount: number; sizeBytes: number }> {
  let fileCount = 0;
  let sizeBytes = 0;

  async function walk(current: string): Promise<void> {
    const entries = await readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(current, entry.name);
      if (entry.isSymbolicLink()) {
        throw new ApiError(400, 'BACKUP_STORAGE_INVALID', 'La sauvegarde contient un élément non pris en charge.');
      }
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const info = await stat(fullPath);
        fileCount += 1;
        sizeBytes += info.size;
      } else {
        throw new ApiError(400, 'BACKUP_STORAGE_INVALID', 'La sauvegarde contient un élément non pris en charge.');
      }
    }
  }

  await walk(directory);
  return { fileCount, sizeBytes };
}

async function readMigrations(pool: DatabasePool): Promise<BackupManifest['database']['migrations']> {
  try {
    const { rows } = await pool.query<{ name: string; applied_at: Date | string | null }>(
      'SELECT name, applied_at FROM schema_migrations ORDER BY name',
    );
    return rows.map((row) => ({
      name: row.name,
      appliedAt: row.applied_at ? new Date(row.applied_at).toISOString() : null,
    }));
  } catch (error) {
    if ((error as { code?: string }).code === '42P01') return [];
    throw error;
  }
}

function normalizeArchiveEntry(value: string): string {
  let entry = value.trim().replace(/\\/g, '/');
  while (entry.startsWith('./')) entry = entry.slice(2);
  if (entry === '.') return '';
  return entry;
}

function assertArchiveEntries(listing: string[]): void {
  let hasManifest = false;
  let hasDatabase = false;
  let hasStorage = false;

  for (const raw of listing) {
    const entry = normalizeArchiveEntry(raw);
    if (!entry) continue;
    if (entry.startsWith('/') || /^[A-Za-z]:/.test(entry)) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    if (entry.split('/').includes('..')) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    if (entry === MANIFEST_FILE) {
      hasManifest = true;
      continue;
    }
    if (entry === DATABASE_FILE) {
      hasDatabase = true;
      continue;
    }
    if (entry === STORAGE_DIRECTORY || entry.startsWith(`${STORAGE_DIRECTORY}/`)) {
      hasStorage = true;
      continue;
    }
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }

  if (!hasManifest || !hasDatabase || !hasStorage) {
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }
}

async function assertNoUnsupportedEntries(directory: string): Promise<void> {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    if (entry.isDirectory()) {
      await assertNoUnsupportedEntries(fullPath);
    } else if (!entry.isFile()) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
  }
}

export async function verifyBackupArchive(archivePath: string): Promise<VerifiedBackup> {
  const fileInfo = await stat(archivePath).catch(() => null);
  if (!fileInfo?.isFile()) {
    throw new ApiError(404, 'BACKUP_FILE_NOT_FOUND', 'Le fichier de sauvegarde est introuvable.');
  }

  let listing: string[];
  try {
    listing = await runTarList(archivePath);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ApiError(500, 'BACKUP_TOOL_MISSING', 'La vérification des sauvegardes n’est pas disponible sur ce poste.');
    }
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }
  assertArchiveEntries(listing);

  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'preuvileo-restore-'));
  try {
    await runTarExtract(archivePath, temporaryDirectory);
    await assertNoUnsupportedEntries(temporaryDirectory);

    const manifestContents = await readFile(join(temporaryDirectory, MANIFEST_FILE), 'utf8').catch(() => null);
    if (!manifestContents) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }

    let manifestValue: unknown;
    try {
      manifestValue = JSON.parse(manifestContents);
    } catch {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    const parsedManifest = ManifestSchema.safeParse(manifestValue);
    if (!parsedManifest.success) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    const manifest = parsedManifest.data;

    const dumpPath = join(temporaryDirectory, DATABASE_FILE);
    const dumpInfo = await stat(dumpPath).catch(() => null);
    if (!dumpInfo?.isFile() || dumpInfo.size !== manifest.database.sizeBytes) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    const actualSha256 = await sha256File(dumpPath);
    if (actualSha256 !== manifest.database.sha256) {
      throw new ApiError(
        400,
        'BACKUP_INTEGRITY_FAILED',
        'Cette sauvegarde est incomplète ou a été modifiée. Choisissez un autre fichier.',
      );
    }

    const storagePath = join(temporaryDirectory, STORAGE_DIRECTORY);
    const storageInfo = await stat(storagePath).catch(() => null);
    if (!storageInfo?.isDirectory()) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }
    const actualStorage = await directoryStats(storagePath);
    if (
      actualStorage.fileCount !== manifest.storage.fileCount
      || actualStorage.sizeBytes !== manifest.storage.sizeBytes
    ) {
      throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
    }

    return {
      temporaryDirectory,
      dumpPath,
      storagePath,
      manifest,
    };
  } catch (error) {
    await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', INVALID_ARCHIVE_MESSAGE);
  }
}

export interface CreateBackupOptions {
  userId: number | null;
  kind: BackupKind;
  destination?: string;
  includeStorage?: boolean;
  retention?: number | null;
}

export async function createBackup(
  pool: DatabasePool,
  options: CreateBackupOptions,
): Promise<BackupRow> {
  const connectionString = readConfig().DATABASE_URL;
  const directory = await resolveBackupDirectory(options.destination);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseName = `preuvileo-${stamp}`;
  const temporaryDirectory = join(directory, `.tmp-${baseName}`);
  const storageDirectory = resolve(process.cwd(), 'backend', 'storage');
  const includeStorage = options.includeStorage !== false && existsSync(storageDirectory);
  const fileName = `${baseName}.tar.gz`;
  const filePath = join(directory, fileName);

  try {
    await mkdir(temporaryDirectory, { recursive: true });
    const dumpFile = join(temporaryDirectory, DATABASE_FILE);
    await runPgDump(connectionString, dumpFile);
    const dumpInfo = await stat(dumpFile);
    const dumpSha256 = await sha256File(dumpFile);
    const migrations = await readMigrations(pool);

    let storageStats = { fileCount: 0, sizeBytes: 0 };
    if (includeStorage) {
      await cp(storageDirectory, join(temporaryDirectory, STORAGE_DIRECTORY), { recursive: true });
      storageStats = await directoryStats(join(temporaryDirectory, STORAGE_DIRECTORY));
    } else {
      await mkdir(join(temporaryDirectory, STORAGE_DIRECTORY), { recursive: true });
    }

    const manifest: BackupManifest = {
      format: BACKUP_FORMAT,
      createdAt: new Date().toISOString(),
      database: {
        fileName: DATABASE_FILE,
        sizeBytes: dumpInfo.size,
        sha256: dumpSha256,
        migrations,
      },
      storage: {
        included: includeStorage,
        fileCount: storageStats.fileCount,
        sizeBytes: storageStats.sizeBytes,
      },
    };
    await writeFile(
      join(temporaryDirectory, MANIFEST_FILE),
      `${JSON.stringify(manifest, null, 2)}\n`,
      'utf8',
    );

    await runTarCreate(temporaryDirectory, filePath);
    await rm(temporaryDirectory, { recursive: true, force: true });
    const fileInfo = await stat(filePath);

    const { rows } = await pool.query<BackupRow>(
      `INSERT INTO backups (file_name, file_path, size_bytes, kind, status, includes_storage, created_by)
       VALUES ($1, $2, $3, $4, 'OK', $5, $6)
       RETURNING *`,
      [fileName, filePath, fileInfo.size, options.kind, includeStorage, options.userId],
    );

    let retention: number | null = DEFAULT_RETENTION;
    if (options.retention === null) {
      retention = null;
    } else if (typeof options.retention === 'number' && Number.isFinite(options.retention)) {
      retention = Math.max(1, Math.min(365, Math.trunc(options.retention)));
    }
    if (retention !== null) {
      await applyBackupRetention(pool, retention).catch((error) => {
        console.warn('Nettoyage des anciennes sauvegardes impossible :', error);
      });
    }

    return rows[0];
  } catch (error) {
    await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    await rm(filePath, { force: true }).catch(() => undefined);
    const technicalMessage = error instanceof Error ? error.message : 'Sauvegarde impossible.';
    console.error('Sauvegarde impossible :', error);

    let failedBackup: BackupRow | undefined;
    try {
      const { rows } = await pool.query<BackupRow>(
        `INSERT INTO backups (file_name, file_path, size_bytes, kind, status, includes_storage, created_by, error_message)
         VALUES ($1, $2, 0, $3, 'ECHEC', FALSE, $4, $5)
         RETURNING *`,
        [fileName, filePath, options.kind, options.userId, technicalMessage],
      );
      failedBackup = rows[0];
    } catch (recordError) {
      console.error('Enregistrement de l’échec de sauvegarde impossible :', recordError);
    }

    throw new ApiError(
      500,
      'BACKUP_FAILED',
      'La sauvegarde n’a pas pu être créée. Vérifiez le dossier choisi et l’espace disponible.',
      failedBackup ? { backup: failedBackup } : undefined,
    );
  }
}

export async function applyBackupRetention(pool: DatabasePool, retention: number): Promise<void> {
  const limit = Math.max(1, Math.min(365, Math.trunc(retention)));
  const { rows } = await pool.query<{ id: number; file_path: string }>(
    `SELECT id, file_path FROM backups
     WHERE status = 'OK' AND kind IN ('MANUELLE', 'AUTOMATIQUE')
     ORDER BY created_at DESC, id DESC
     OFFSET $1`,
    [limit],
  );

  for (const row of rows) {
    await rm(row.file_path, { force: true });
    await pool.query('DELETE FROM backups WHERE id = $1', [row.id]);
  }
}

export async function removeBackup(pool: DatabasePool, id: number): Promise<BackupRow> {
  const backup = await findBackup(pool, id);
  if (backup.status === 'OK') {
    try {
      await rm(backup.file_path, { force: true });
    } catch {
      throw new ApiError(
        500,
        'BACKUP_DELETE_FAILED',
        'La sauvegarde n’a pas pu être supprimée. Vérifiez qu’elle n’est pas utilisée.',
      );
    }
  }
  await pool.query('DELETE FROM backups WHERE id = $1', [id]);
  return backup;
}

export async function restoreVerifiedBackup(
  pool: DatabasePool,
  verified: VerifiedBackup,
): Promise<void> {
  void pool;
  const connectionString = readConfig().DATABASE_URL;
  const target = parseDatabaseTarget(connectionString);
  assertRestoreAllowed(target.database);

  await runPgRestore(connectionString, verified.dumpPath);

  const storageDirectory = resolve(process.cwd(), 'backend', 'storage');
  await rm(storageDirectory, { recursive: true, force: true }).catch(() => undefined);
  await mkdir(storageDirectory, { recursive: true });
  const entries = await readdir(verified.storagePath, { withFileTypes: true });
  for (const entry of entries) {
    await cp(join(verified.storagePath, entry.name), join(storageDirectory, entry.name), {
      recursive: true,
    });
  }
}

export async function restoreBackup(
  pool: DatabasePool,
  backup: BackupRow,
): Promise<void> {
  const verified = await verifyBackupArchive(backup.file_path);
  try {
    await restoreVerifiedBackup(pool, verified);
  } finally {
    await rm(verified.temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
  }
}

export interface BackupRecordInput {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  kind: BackupKind;
  includesStorage: boolean;
  createdAt?: string | null;
}

export async function ensureBackupRecord(
  pool: DatabasePool,
  input: BackupRecordInput,
  createdBy: number | null,
): Promise<BackupRow> {
  const existing = await pool.query<BackupRow>(
    `SELECT id, file_name, file_path, size_bytes, kind, status, includes_storage,
            created_by, created_at, error_message
     FROM backups WHERE file_path = $1 ORDER BY id DESC LIMIT 1`,
    [input.filePath],
  );
  if (existing.rows[0]) return existing.rows[0];

  const { rows } = await pool.query<BackupRow>(
    `INSERT INTO backups (file_name, file_path, size_bytes, kind, status, includes_storage, created_by, created_at)
     VALUES ($1, $2, $3, $4, 'OK', $5, $6, COALESCE($7::timestamptz, NOW()))
     RETURNING *`,
    [
      input.fileName,
      input.filePath,
      input.sizeBytes,
      input.kind,
      input.includesStorage,
      createdBy,
      input.createdAt ?? null,
    ],
  );
  return rows[0];
}

export async function testBackupDirectory(directory: string): Promise<string> {
  return resolveBackupDirectory(directory);
}

export async function listBackups(pool: DatabasePool): Promise<BackupRow[]> {
  const { rows } = await pool.query<BackupRow>(
    `SELECT id, file_name, file_path, size_bytes, kind, status, includes_storage,
            created_by, created_at, error_message
     FROM backups ORDER BY created_at DESC, id DESC LIMIT 100`,
  );
  return rows;
}

export async function findBackup(pool: DatabasePool, id: number): Promise<BackupRow> {
  const { rows } = await pool.query<BackupRow>(
    `SELECT id, file_name, file_path, size_bytes, kind, status, includes_storage,
            created_by, created_at, error_message
     FROM backups WHERE id = $1`,
    [id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Sauvegarde introuvable.');
  return rows[0];
}

export async function lastSuccessfulBackup(pool: DatabasePool): Promise<BackupRow | null> {
  const { rows } = await pool.query<BackupRow>(
    `SELECT id, file_name, file_path, size_bytes, kind, status, includes_storage,
            created_by, created_at, error_message
     FROM backups WHERE status = 'OK' ORDER BY created_at DESC, id DESC LIMIT 1`,
  );
  return rows[0] ?? null;
}
