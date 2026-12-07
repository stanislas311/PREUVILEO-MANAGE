import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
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

interface CommandResult {
  code: number;
  stderr: string;
}

function runCommand(command: string, args: string[], env: NodeJS.ProcessEnv = {}): Promise<CommandResult> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once('error', reject);
    child.once('exit', (code) => resolvePromise({ code: code ?? 1, stderr }));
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
      `Restauration refusée pour la base « ${database} ».`,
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

async function runTarExtract(archive: string, targetDirectory: string): Promise<void> {
  const result = await runCommand('tar', ['-xzf', archive, '-C', targetDirectory]);
  if (result.code !== 0) {
    throw new Error(`L’extraction de l’archive a échoué. ${result.stderr.trim()}`.trim());
  }
}

export interface CreateBackupOptions {
  userId: number | null;
  kind: BackupKind;
  destination?: string;
  includeStorage?: boolean;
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

  let fileName = `${baseName}.dump`;
  let filePath = join(directory, fileName);
  let includesStorage = false;

  try {
    await mkdir(temporaryDirectory, { recursive: true });
    const dumpFile = join(temporaryDirectory, 'database.dump');
    await runPgDump(connectionString, dumpFile);

    if (includeStorage) {
      await cp(storageDirectory, join(temporaryDirectory, 'storage'), { recursive: true });
      const archivePath = join(directory, `${baseName}.tar.gz`);
      try {
        await runTarCreate(temporaryDirectory, archivePath);
        fileName = `${baseName}.tar.gz`;
        filePath = archivePath;
        includesStorage = true;
      } catch (archiveError) {
        console.warn('Archive de stockage impossible, sauvegarde de la base seule :', archiveError);
        await rename(dumpFile, filePath);
      }
    } else {
      await rename(dumpFile, filePath);
    }

    await rm(temporaryDirectory, { recursive: true, force: true });
    const fileInfo = await stat(filePath);
    const { rows } = await pool.query<BackupRow>(
      `INSERT INTO backups (file_name, file_path, size_bytes, kind, status, includes_storage, created_by)
       VALUES ($1, $2, $3, $4, 'OK', $5, $6)
       RETURNING *`,
      [fileName, filePath, fileInfo.size, options.kind, includesStorage, options.userId],
    );
    return rows[0];
  } catch (error) {
    await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    const message = error instanceof Error ? error.message : 'Sauvegarde impossible.';
    const { rows } = await pool.query<BackupRow>(
      `INSERT INTO backups (file_name, file_path, size_bytes, kind, status, includes_storage, created_by, error_message)
       VALUES ($1, $2, 0, $3, 'ECHEC', FALSE, $4, $5)
       RETURNING *`,
      [fileName, filePath, options.kind, options.userId, message],
    );
    throw new ApiError(500, 'BACKUP_FAILED', message, { backup: rows[0] });
  }
}

export async function restoreBackup(
  pool: DatabasePool,
  backup: BackupRow,
): Promise<void> {
  void pool;
  const connectionString = readConfig().DATABASE_URL;
  const target = parseDatabaseTarget(connectionString);
  assertRestoreAllowed(target.database);

  const fileInfo = await stat(backup.file_path).catch(() => null);
  if (!fileInfo?.isFile()) {
    throw new ApiError(404, 'BACKUP_FILE_NOT_FOUND', 'Le fichier de sauvegarde est introuvable.');
  }

  let dumpPath = backup.file_path;
  let temporaryDirectory: string | null = null;
  try {
    if (backup.file_name.endsWith('.tar.gz')) {
      temporaryDirectory = await mkdtemp(join(tmpdir(), 'preuvileo-restore-'));
      await runTarExtract(backup.file_path, temporaryDirectory);
      const files = await readdir(temporaryDirectory);
      const dumpName = files.find((name) => name.endsWith('.dump'));
      if (!dumpName) {
        throw new ApiError(400, 'BACKUP_ARCHIVE_INVALID', 'L’archive ne contient pas de sauvegarde de base.');
      }
      dumpPath = join(temporaryDirectory, dumpName);
    }

    await runPgRestore(connectionString, dumpPath);

    if (temporaryDirectory) {
      const restoredStorage = join(temporaryDirectory, 'storage');
      if (existsSync(restoredStorage)) {
        const storageDirectory = resolve(process.cwd(), 'backend', 'storage');
        await rm(storageDirectory, { recursive: true, force: true }).catch(() => undefined);
        await cp(restoredStorage, storageDirectory, { recursive: true });
      }
    }
  } finally {
    if (temporaryDirectory) {
      await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  }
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
