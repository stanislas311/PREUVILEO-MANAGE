import dotenv from 'dotenv';
import { spawn } from 'node:child_process';
import { mkdir, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
dotenv.config({ path: resolve(repositoryRoot, 'backend', '.env') });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est absent de backend/.env ou de l’environnement.');
}

let connectionUrl;
try {
  connectionUrl = new URL(process.env.DATABASE_URL);
} catch {
  throw new Error('DATABASE_URL est mal formé; aucune sauvegarde n’a été lancée.');
}

if (!['postgres:', 'postgresql:'].includes(connectionUrl.protocol)
  || decodeURIComponent(connectionUrl.pathname.slice(1)) !== 'preuvileo') {
  throw new Error('Refus : la sauvegarde est configurée uniquement pour la base preuvileo.');
}

const outputDirectory = resolve(
  process.env.PREUVILEO_BACKUP_DIR || resolve(repositoryRoot, '..', 'PREUVILEO-backups'),
);
const relativeOutputDirectory = relative(repositoryRoot, outputDirectory);
if (relativeOutputDirectory === '' || (
  relativeOutputDirectory !== '..'
  && !relativeOutputDirectory.startsWith(`..${sep}`)
  && !isAbsolute(relativeOutputDirectory)
)) {
  throw new Error('Refus : PREUVILEO_BACKUP_DIR doit pointer hors du dépôt.');
}

await mkdir(outputDirectory, { recursive: true });
const timestamp = new Date().toISOString().replaceAll(':', '-');
const outputFile = resolve(outputDirectory, `preuvileo-${timestamp}.dump`);

const password = decodeURIComponent(connectionUrl.password);
connectionUrl.password = '';
const child = spawn('pg_dump', [
  '--format=custom',
  '--file',
  outputFile,
  '--dbname',
  connectionUrl.toString(),
], {
  env: { ...process.env, PGPASSWORD: password },
  stdio: 'inherit',
});

const exitCode = await new Promise((resolveExit, reject) => {
  child.once('error', reject);
  child.once('exit', (code, signal) => {
    if (signal) reject(new Error(`pg_dump s’est arrêté sur le signal ${signal}.`));
    else resolveExit(code ?? 1);
  });
});

if (exitCode !== 0) {
  throw new Error(`pg_dump a échoué avec le code ${exitCode}.`);
}

const backup = await stat(outputFile);
if (!backup.isFile() || backup.size === 0) {
  throw new Error('pg_dump n’a pas produit un fichier de sauvegarde valide.');
}

console.log(`Sauvegarde créée : ${outputFile} (${backup.size} octets).`);
