import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import type { DatabasePool } from '../src/db/pool.js';
import { applyBackupRetention, verifyBackupArchive } from '../src/services/backup.js';

const execFileAsync = promisify(execFile);
const createdRoots: string[] = [];

afterEach(async () => {
  while (createdRoots.length > 0) {
    await rm(createdRoots.pop()!, { recursive: true, force: true });
  }
});

async function makeRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'preuvileo-archive-test-'));
  createdRoots.push(root);
  return root;
}

async function makeArchive(
  root: string,
  options: { badHash?: boolean; extraFile?: boolean } = {},
): Promise<string> {
  const source = join(root, 'source');
  await mkdir(join(source, 'storage'), { recursive: true });
  const dump = Buffer.from('contenu-de-test-de-sauvegarde');
  await writeFile(join(source, 'database.dump'), dump);
  await writeFile(join(source, 'storage', 'photo.txt'), 'photo-test');

  const hash = createHash('sha256').update(dump).digest('hex');
  const manifest = {
    format: 'PREUVILEO_BACKUP_ARCHIVE_V1',
    createdAt: '2026-01-01T20:00:00.000Z',
    database: {
      fileName: 'database.dump',
      sizeBytes: dump.length,
      sha256: options.badHash ? '0'.repeat(64) : hash,
      migrations: [{ name: '001_init.sql', appliedAt: '2026-01-01T00:00:00.000Z' }],
    },
    storage: {
      included: true,
      fileCount: 1,
      sizeBytes: Buffer.byteLength('photo-test'),
    },
  };
  await writeFile(join(source, 'manifest.json'), `${JSON.stringify(manifest)}\n`, 'utf8');
  if (options.extraFile) {
    await writeFile(join(source, 'notes.txt'), 'non autorise');
  }

  const archive = join(root, 'sauvegarde.tar.gz');
  await execFileAsync('tar', ['-czf', archive, '-C', source, '.']);
  return archive;
}

describe('backup archive verification', () => {
  it('accepts a complete archive and exposes its manifest', async () => {
    const root = await makeRoot();
    const archive = await makeArchive(root);
    let temporaryDirectory = '';
    try {
      const verified = await verifyBackupArchive(archive);
      temporaryDirectory = verified.temporaryDirectory;
      expect(verified.manifest.format).toBe('PREUVILEO_BACKUP_ARCHIVE_V1');
      expect(verified.manifest.database.sizeBytes).toBeGreaterThan(0);
      expect(verified.manifest.storage.fileCount).toBe(1);
      expect(verified.dumpPath.endsWith('database.dump')).toBe(true);
      expect(verified.storagePath.endsWith('storage')).toBe(true);
    } finally {
      if (temporaryDirectory) {
        await rm(temporaryDirectory, { recursive: true, force: true });
      }
    }
  });

  it('refuses an archive whose database fingerprint does not match', async () => {
    const root = await makeRoot();
    const archive = await makeArchive(root, { badHash: true });
    await expect(verifyBackupArchive(archive)).rejects.toMatchObject({
      code: 'BACKUP_INTEGRITY_FAILED',
    });
  });

  it('refuses an archive containing an unexpected file', async () => {
    const root = await makeRoot();
    const archive = await makeArchive(root, { extraFile: true });
    await expect(verifyBackupArchive(archive)).rejects.toMatchObject({
      code: 'BACKUP_ARCHIVE_INVALID',
    });
  });

  it('refuses a file that is not an archive', async () => {
    const root = await makeRoot();
    const archive = join(root, 'faux.tar.gz');
    await writeFile(archive, 'ceci n est pas une sauvegarde', 'utf8');
    await expect(verifyBackupArchive(archive)).rejects.toMatchObject({
      code: 'BACKUP_ARCHIVE_INVALID',
    });
  });
});

describe('backup retention', () => {
  it('removes the oldest backups beyond the configured limit', async () => {
    const root = await makeRoot();
    const firstFile = join(root, 'premiere.tar.gz');
    const secondFile = join(root, 'seconde.tar.gz');
    await writeFile(firstFile, 'x', 'utf8');
    await writeFile(secondFile, 'x', 'utf8');
    const deleted: number[] = [];

    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        if (sql.includes('OFFSET')) {
          expect(params).toEqual([30]);
          return {
            rows: [
              { id: 1, file_path: firstFile },
              { id: 2, file_path: secondFile },
            ],
          };
        }
        if (sql.startsWith('DELETE')) {
          deleted.push((params as number[])[0]);
          return { rows: [] };
        }
        throw new Error('Requête inattendue.');
      },
    } as unknown as DatabasePool;

    await applyBackupRetention(pool, 30);

    expect(deleted).toEqual([1, 2]);
    await expect(stat(firstFile)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(secondFile)).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
