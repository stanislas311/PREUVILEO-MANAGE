import { readConfig } from '../src/config.js';

export function assertTestDatabaseTarget(): string {
  let connectionString: string;
  try {
    connectionString = readConfig().DATABASE_URL;
  } catch {
    throw new Error('Refus des tests PostgreSQL: DATABASE_URL absente ou invalide; cible requise: preuvileo_essais (rôle preuvileo).');
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Refus des tests PostgreSQL: DATABASE_URL invalide; cible requise: preuvileo_essais (rôle preuvileo).');
  }
  const database = url.pathname.replace(/^\/+/, '');
  const user = decodeURIComponent(url.username);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)
    || database !== 'preuvileo_essais'
    || user !== 'preuvileo') {
    throw new Error('Refus des tests PostgreSQL: seule la base preuvileo_essais avec le rôle preuvileo est autorisée.');
  }
  return connectionString;
}

export default function databaseGuardSetup(): void {
  assertTestDatabaseTarget();
}
