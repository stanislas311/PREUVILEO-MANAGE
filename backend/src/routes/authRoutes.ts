import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import {
  audit,
  createSessionToken,
  digestToken,
  hashPassword,
  requireAuth,
  requireDirectrice,
  requirePermission,
  verifyPassword,
} from '../security/auth.js';
import { readConfig } from '../config.js';
import { readSettingsConfig } from '../services/settings.js';

const LoginSchema = z.object({
  identifier: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(256),
});
const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(8).max(256),
});
const ResetPasswordSchema = z.object({
  userId: z.number().int().positive(),
  administratorPassword: z.string().min(1).max(256),
});
const UnlockSchema = z.object({
  userId: z.number().int().positive(),
  administratorPassword: z.string().min(1).max(256),
});

function assertPasswordPolicy(newPassword: string, currentPassword?: string): void {
  if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new ApiError(400, 'INVALID_PASSWORD', 'Le nouveau mot de passe doit contenir au moins une lettre et un chiffre.');
  }
  if (currentPassword && newPassword === currentPassword) {
    throw new ApiError(400, 'INVALID_PASSWORD', 'Le nouveau mot de passe doit être différent de l’ancien.');
  }
}

function withAliases(value: unknown, aliases: Record<string, string>): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) normalized[target] = record[source];
  }
  return normalized;
}

export function createAuthRouter(pool: DatabasePool): Router {
  const router = Router();
  const config = readConfig();

  router.post('/login', async (request, response) => {
    const { identifier, password } = LoginSchema.parse(withAliases(request.body, {
      identifiant: 'identifier',
      motDePasse: 'password',
    }));
    const { rows } = await pool.query<{
      id: number;
      name: string;
      first_name: string;
      identifier: string;
      role_id: number;
      role_name: string;
      protected_role: boolean;
      password_hash: string;
      active: boolean;
      locked: boolean;
      locked_until: Date | null;
      login_failures: number;
      must_change_password: boolean;
    }>(
      `SELECT u.id, u.name, u.first_name, u.identifier, u.role_id, r.name AS role_name,
              r.protected AS protected_role, u.password_hash, u.active, u.locked,
              u.locked_until, u.login_failures, u.must_change_password
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.identifier = $1`,
      [identifier],
    );
    const user = rows[0];
    if (!user || !user.active) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe invalide.');
    }
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      const remaining = Math.max(
        1,
        Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60_000),
      );
      throw new ApiError(
        423,
        'ACCOUNT_LOCKED',
        `Le compte est temporairement bloqué. Réessayez dans ${remaining} minute(s).`,
      );
    }
    if (user.locked) {
      throw new ApiError(423, 'ACCOUNT_LOCKED', 'Le compte est bloqué après plusieurs échecs de connexion.');
    }

    const security = (await readSettingsConfig(pool)).security;
    const limit = security.maxEchecsConnexion > 0 ? security.maxEchecsConnexion : 5;
    const blockMinutes = security.dureeBlocageMinutes > 0 ? security.dureeBlocageMinutes : 15;

    if (!(await verifyPassword(password, user.password_hash))) {
      const failures = user.login_failures + 1;
      if (failures >= limit) {
        await pool.query(
          `UPDATE users
           SET login_failures = $1::integer, locked_until = NOW() + ($2::integer * INTERVAL '1 minute')
           WHERE id = $3`,
          [failures, blockMinutes, user.id],
        );
        throw new ApiError(
          423,
          'ACCOUNT_LOCKED',
          `Le compte est bloqué après plusieurs échecs de connexion. Réessayez dans ${blockMinutes} minute(s).`,
        );
      }
      await pool.query(
        'UPDATE users SET login_failures = $1::integer WHERE id = $2',
        [failures, user.id],
      );
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe invalide.');
    }

    const token = createSessionToken();
    const session = await withTransaction(pool, async (client) => {
      await client.query(
        'UPDATE users SET login_failures = 0, locked = FALSE, locked_until = NULL, last_login_at = NOW() WHERE id = $1',
        [user.id],
      );
      await client.query(
        `INSERT INTO sessions (token_hash, user_id, expires_at)
         VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 hour'))`,
        [digestToken(token), user.id, config.SESSION_TTL_HOURS],
      );
      await audit(client, user.id, `${user.first_name} ${user.name}`, 'CONNEXION', 'sessions', user.id);
      return client.query<{ module: string; level: string }>(
        `SELECT rp.module, COALESCE(up.level, rp.level) AS level
         FROM role_permissions rp
         LEFT JOIN user_permissions up ON up.user_id = $1 AND up.module = rp.module
         WHERE rp.role_id = $2`,
        [user.id, user.role_id],
      );
    });

    response.json({
      token,
      expiresIn: config.SESSION_TTL_HOURS * 3600,
      user: {
        id: user.id,
        nom: user.name,
        prenom: user.first_name,
        identifiant: user.identifier,
        role: { id: user.role_id, nom: user.role_name, protege: user.protected_role },
        doitChangerMotDePasse: user.must_change_password,
        permissions: Object.fromEntries(session.rows.map(({ module, level }) => [module, level])),
      },
    });
  });

  router.get('/me', requireAuth(pool), async (request, response) => {
    const auth = request.auth!;
    response.json({
      data: {
        id: auth.userId,
        nom: auth.name,
        prenom: auth.firstName,
        identifiant: auth.identifier,
        role: { id: auth.roleId, nom: auth.roleName, protege: auth.protectedRole },
        doitChangerMotDePasse: auth.mustChangePassword,
        proprietesAutorisees: auth.allowedPropertyIds,
        droits: Object.fromEntries(auth.rights),
      },
    });
  });

  router.post('/logout', requireAuth(pool), async (request, response) => {
    const token = request.header('authorization')!.replace(/^Bearer\s+/i, '');
    await pool.query(
      'UPDATE sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
      [digestToken(token)],
    );
    await audit(
      pool,
      request.auth!.userId,
      `${request.auth!.firstName} ${request.auth!.name}`,
      'DECONNEXION',
      'sessions',
      request.auth!.userId,
    );
    response.status(204).end();
  });

  router.post('/change-password', requireAuth(pool), async (request, response) => {
    const { currentPassword, newPassword } = ChangePasswordSchema.parse(withAliases(request.body, {
      ancienMotDePasse: 'currentPassword',
      nouveauMotDePasse: 'newPassword',
    }));
    assertPasswordPolicy(newPassword, currentPassword);
    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [request.auth!.userId],
    );
    if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe actuel est invalide.');
    }
    const passwordHash = await hashPassword(newPassword, config.BCRYPT_ROUNDS);
    await withTransaction(pool, async (client) => {
      await client.query(
        'UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2',
        [passwordHash, request.auth!.userId],
      );
      await client.query(
        `UPDATE sessions SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL AND token_hash <> $2`,
        [
          request.auth!.userId,
          digestToken(request.header('authorization')!.replace(/^Bearer\s+/i, '')),
        ],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CHANGEMENT_MOT_DE_PASSE',
        'users',
        request.auth!.userId,
      );
    });
    response.status(204).end();
  });

  router.post(
    '/reset-password',
    requireAuth(pool),
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
      const { userId, administratorPassword } = ResetPasswordSchema.parse(withAliases(request.body, {
        utilisateurId: 'userId',
        motDePasseAdministrateur: 'administratorPassword',
      }));
      const administrator = await pool.query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE id = $1',
        [request.auth!.userId],
      );
      if (!administrator.rows[0] || !(await verifyPassword(administratorPassword, administrator.rows[0].password_hash))) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe administrateur est invalide.');
      }
      const { rows } = await pool.query<{ id: number; first_name: string; name: string }>(
        'SELECT id, first_name, name FROM users WHERE id = $1',
        [userId],
      );
      const target = rows[0];
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
      const temporaryPassword = `${randomBytes(24).toString('base64url')}A1`;
      const passwordHash = await hashPassword(temporaryPassword, config.BCRYPT_ROUNDS);
      await withTransaction(pool, async (client) => {
        await client.query(
          `UPDATE users
           SET password_hash = $1, must_change_password = TRUE, login_failures = 0, locked = FALSE, locked_until = NULL
           WHERE id = $2`,
          [passwordHash, target.id],
        );
        await client.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
          [target.id],
        );
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'REINITIALISATION_MOT_DE_PASSE',
          'users',
          target.id,
          {
            avant: { identifiant: target.first_name + ' ' + target.name, doitChangerMotDePasse: false },
            apres: { identifiant: target.first_name + ' ' + target.name, doitChangerMotDePasse: true, sessionsRevoquees: true },
          },
        );
      });
      response.json({ motDePasseTemporaire: temporaryPassword });
    },
  );

  router.post(
    '/unlock',
    requireAuth(pool),
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    requireDirectrice,
    async (request, response) => {
      const { userId, administratorPassword } = UnlockSchema.parse(withAliases(request.body, {
        utilisateurId: 'userId',
        motDePasseAdministrateur: 'administratorPassword',
      }));
      const administrator = await pool.query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE id = $1',
        [request.auth!.userId],
      );
      if (!administrator.rows[0] || !(await verifyPassword(administratorPassword, administrator.rows[0].password_hash))) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe administrateur est invalide.');
      }
      await withTransaction(pool, async (client) => {
        const { rowCount } = await client.query(
          'UPDATE users SET locked = FALSE, locked_until = NULL, login_failures = 0 WHERE id = $1',
          [userId],
        );
        if (!rowCount) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'DEBLOCAGE',
          'users',
          userId,
        );
      });
      response.status(204).end();
    },
  );

  return router;
}
