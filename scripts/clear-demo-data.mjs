import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const backendEnv = fileURLToPath(new URL('../backend/.env', import.meta.url));
dotenv.config({ path: backendEnv });

const confirmation = '--confirm=EFFACER_DEMO_PREUVILEO';
if (!process.argv.includes('--execute') || !process.argv.includes(confirmation)) {
  console.log('Aucune connexion ni suppression effectuée.');
  console.log('Pour exécuter après confirmation explicite : npm run db:clear-demo -- --execute --confirm=EFFACER_DEMO_PREUVILEO');
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est absent de backend/.env ou de l’environnement.');
}

let connectionUrl;
try {
  connectionUrl = new URL(process.env.DATABASE_URL);
} catch {
  throw new Error('DATABASE_URL est mal formé; aucune connexion n’a été ouverte.');
}

if (!['postgres:', 'postgresql:'].includes(connectionUrl.protocol)
  || decodeURIComponent(connectionUrl.pathname.slice(1)) !== 'preuvileo') {
  throw new Error('Refus : le nettoyage est autorisé uniquement sur la base preuvileo.');
}

const { Pool } = pg;
const pool = new Pool({ connectionString: connectionUrl.toString() });
let client;

try {
  client = await pool.connect();
  await client.query('BEGIN');

  const { rows: databaseRows } = await client.query('SELECT current_database() AS name');
  if (databaseRows[0]?.name !== 'preuvileo') {
    throw new Error('Refus : la connexion n’est pas à la base preuvileo.');
  }

  const { rows: administrators } = await client.query(
    `SELECT u.id
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.active = TRUE AND r.name = 'Administrateur'
     LIMIT 1`,
  );
  if (!administrators.length) {
    throw new Error('Refus : aucun compte Directrice/Administrateur actif à préserver.');
  }

  const { rows: owners } = await client.query(
    `SELECT id FROM property_owners WHERE code = 'PROP-DEMO'`,
  );
  const ownerId = owners[0]?.id;
  const { rows: properties } = await client.query(
    `SELECT id, owner_id FROM properties WHERE code = 'BIEN-DEMO'`,
  );
  const property = properties[0];
  if (property && (!ownerId || property.owner_id !== ownerId)) {
    throw new Error('Refus : BIEN-DEMO n’est pas rattaché à PROP-DEMO.');
  }

  const { rows: units } = property
    ? await client.query(
      `SELECT id FROM units WHERE property_id = $1 AND code = 'DEMO-01'`,
      [property.id],
    )
    : { rows: [] };
  const unitId = units[0]?.id;

  if (unitId) {
    const { rows: references } = await client.query(
      `SELECT
         EXISTS (SELECT 1 FROM leases WHERE unit_id = $1)
         OR EXISTS (SELECT 1 FROM receipts WHERE unit_id = $1)
         OR EXISTS (SELECT 1 FROM works WHERE unit_id = $1)
         OR EXISTS (SELECT 1 FROM candidates WHERE target_unit_id = $1) AS referenced`,
      [unitId],
    );
    if (references[0]?.referenced) {
      throw new Error('Refus : DEMO-01 est référencé par des baux, quittances, travaux ou candidats.');
    }
  }

  if (property) {
    const { rows: references } = await client.query(
      `SELECT
         EXISTS (SELECT 1 FROM units WHERE property_id = $1 AND ($2::bigint IS NULL OR id <> $2::bigint))
         OR EXISTS (SELECT 1 FROM property_photos WHERE property_id = $1)
         OR EXISTS (SELECT 1 FROM mandates WHERE property_id = $1)
         OR EXISTS (SELECT 1 FROM works WHERE property_id = $1)
         OR EXISTS (SELECT 1 FROM disbursements WHERE property_id = $1) AS referenced`,
      [property.id, unitId ?? null],
    );
    if (references[0]?.referenced) {
      throw new Error('Refus : BIEN-DEMO contient d’autres logements ou des pièces métier à conserver.');
    }
  }

  if (unitId) await client.query('DELETE FROM units WHERE id = $1', [unitId]);
  if (property) await client.query('DELETE FROM properties WHERE id = $1', [property.id]);

  let ownerRemoved = false;
  if (ownerId) {
    const { rows: ownerReferences } = await client.query(
      `SELECT
         EXISTS (SELECT 1 FROM properties WHERE owner_id = $1)
         OR EXISTS (SELECT 1 FROM mandates WHERE owner_id = $1)
         OR EXISTS (SELECT 1 FROM disbursements WHERE owner_id = $1) AS referenced`,
      [ownerId],
    );
    if (!ownerReferences[0]?.referenced) {
      await client.query('DELETE FROM property_owners WHERE id = $1', [ownerId]);
      ownerRemoved = true;
    }
  }

  await client.query('COMMIT');
  console.log(`Données seed supprimées : ${unitId ? 'logement DEMO-01' : 'aucun logement'}`);
  console.log(`Données seed supprimées : ${property ? 'bien BIEN-DEMO' : 'aucun bien'}`);
  console.log(`Propriétaire PROP-DEMO : ${ownerRemoved ? 'supprimé' : 'conservé'}`);
  console.log('Rôles, permissions, comptes utilisateurs, sessions et journal d’audit conservés.');
} catch (error) {
  if (client) await client.query('ROLLBACK');
  throw error;
} finally {
  client?.release();
  await pool.end();
}
