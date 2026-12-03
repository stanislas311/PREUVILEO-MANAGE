import bcrypt from 'bcryptjs';
import { readConfig } from '../config.js';
import { createPool } from './pool.js';

const modules = [
  'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
  'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
  'ADMINISTRATION', 'PARAMETRES',
] as const;
const seedPassword = process.env.PREUVILEO_SEED_PASSWORD;

if (!seedPassword || seedPassword.length < 10) {
  throw new Error('PREUVILEO_SEED_PASSWORD must be set to at least 10 characters.');
}

const config = readConfig();
const pool = createPool(config.DATABASE_URL);
const passwordHash = await bcrypt.hash(seedPassword, config.BCRYPT_ROUNDS);

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleIds = new Map<string, number>();
    for (const [name, protectedRole] of [
      ['Administrateur', true],
      ['Gestionnaire', false],
      ['Agent', false],
    ] as const) {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO roles (name, protected) VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET protected = EXCLUDED.protected
         RETURNING id`,
        [name, protectedRole],
      );
      roleIds.set(name, rows[0].id);
    }

    const administratorRoleId = roleIds.get('Administrateur');
    const managerRoleId = roleIds.get('Gestionnaire');
    const agentRoleId = roleIds.get('Agent');
    if (!administratorRoleId || !managerRoleId || !agentRoleId) {
      throw new Error('Unable to create the standard roles.');
    }

    const managerModules = new Set([
      'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
      'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
    ]);
    for (const name of ['Administrateur', 'Gestionnaire', 'Agent'] as const) {
      const roleId = roleIds.get(name);
      if (!roleId) throw new Error(`Missing role ${name}.`);
      for (const module of modules) {
        const effectiveLevel = name === 'Administrateur'
          ? 'MODIFICATION'
          : name === 'Gestionnaire' && managerModules.has(module)
            ? 'MODIFICATION'
            : name === 'Agent' && module === 'VACANTS'
              ? 'MODIFICATION'
              : 'AUCUN';
        await client.query(
          `INSERT INTO role_permissions (role_id, module, level)
           VALUES ($1, $2, $3)
           ON CONFLICT (role_id, module) DO UPDATE SET level = EXCLUDED.level`,
          [roleId, module, effectiveLevel],
        );
      }
    }

    await client.query(
      `INSERT INTO users (role_id, name, first_name, identifier, password_hash, must_change_password)
       VALUES ($1, 'Démonstration', 'Administration', 'admin.demo', $2, FALSE)
       ON CONFLICT (identifier) DO UPDATE
       SET role_id = EXCLUDED.role_id, password_hash = EXCLUDED.password_hash`,
      [administratorRoleId, passwordHash],
    );

    const owners = await client.query<{ id: number }>(
      `INSERT INTO property_owners (code, name, first_name, phone, is_ramia_group)
       VALUES ('PROP-DEMO', 'Propriétaire de démonstration', NULL, '0000000000', FALSE)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    );
    const ownerId = owners.rows[0]?.id;
    if (!ownerId) throw new Error('Unable to create the demo owner.');
    const properties = await client.query<{ id: number }>(
      `INSERT INTO properties (code, owner_id, name, address, locality)
       VALUES ('BIEN-DEMO', $1, 'Résidence de démonstration', 'Adresse fictive', 'DEMO')
       ON CONFLICT (code) DO UPDATE SET owner_id = EXCLUDED.owner_id
       RETURNING id`,
      [ownerId],
    );
    const propertyId = properties.rows[0]?.id;
    if (!propertyId) throw new Error('Unable to create the demo property.');
    await client.query(
      `INSERT INTO units (code, property_id, designation, unit_type, monthly_rent, status)
       VALUES ('DEMO-01', $1, 'DEMO-01', 'Studio', 80000, 'VACANT')
       ON CONFLICT (property_id, code) DO NOTHING`,
      [propertyId],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  console.log('Fictitious demo data seeded for admin.demo; set a unique PREUVILEO_SEED_PASSWORD.');
} finally {
  await pool.end();
}
