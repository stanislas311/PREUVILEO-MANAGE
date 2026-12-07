import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { readConfig } from '../config.js';
import { createPool } from './pool.js';
import {
  normalizeSettings,
  writeSettingsConfig,
} from '../services/settings.js';

const modules = [
  'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
  'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
  'ADMINISTRATION', 'PARAMETRES',
] as const;

const config = readConfig();
const pool = createPool(config.DATABASE_URL);

function temporaryPassword(): string {
  return `${randomBytes(9).toString('base64url')}A1`;
}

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

    const managerModules = new Set([
      'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
      'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
    ]);

    for (const name of ['Administrateur', 'Gestionnaire', 'Agent'] as const) {
      const roleId = roleIds.get(name);
      if (!roleId) throw new Error(`Rôle manquant: ${name}.`);
      for (const module of modules) {
        const effectiveLevel = name === 'Administrateur'
          ? 'MODIFICATION'
          : name === 'Gestionnaire' && managerModules.has(module)
            ? 'MODIFICATION'
            : name === 'Gestionnaire' && module === 'PARAMETRES'
              ? 'LECTURE'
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

    const administratorRoleId = roleIds.get('Administrateur');
    if (!administratorRoleId) throw new Error('Rôle Administrateur introuvable.');

    const existing = await client.query<{ id: number }>(
      'SELECT id FROM users WHERE identifier = $1',
      ['direction.demo'],
    );
    let passwordPrinted: string | null = null;
    if (!existing.rows[0]) {
      passwordPrinted = temporaryPassword();
      const passwordHash = await bcrypt.hash(passwordPrinted, config.BCRYPT_ROUNDS);
      await client.query(
        `INSERT INTO users (role_id, name, first_name, identifier, password_hash, must_change_password)
         VALUES ($1, 'Directrice', '', 'direction.demo', $2, TRUE)`,
        [administratorRoleId, passwordHash],
      );
    }

    const settingsRow = await client.query<{ config: unknown }>(
      'SELECT config FROM app_settings WHERE singleton = TRUE',
    );
    const settings = normalizeSettings(settingsRow.rows[0]?.config);
    await writeSettingsConfig(client, settings, null);

    await client.query(
      `INSERT INTO receipt_counter (singleton, next_number) VALUES (TRUE, 1)
       ON CONFLICT (singleton) DO NOTHING`,
    );

    await client.query('COMMIT');

    if (passwordPrinted) {
      console.log('');
      console.log('============================================================');
      console.log(' Compte directrice créé : direction.demo');
      console.log(` Mot de passe temporaire : ${passwordPrinted}`);
      console.log(' Ce mot de passe est affiché une seule fois.');
      console.log(' Il devra être changé à la première connexion.');
      console.log('============================================================');
      console.log('');
    } else {
      console.log('Compte direction.demo déjà présent : mot de passe inchangé.');
    }
    console.log('Amorçage minimal terminé (aucune donnée de démonstration).');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
