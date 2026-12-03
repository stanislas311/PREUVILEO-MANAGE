import { Router } from 'express';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { readConfig } from '../config.js';
import { audit, hashPassword, requireAuth, requirePasswordChange, requirePermission } from '../security/auth.js';

const Modules = [
  'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
  'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
  'ADMINISTRATION', 'PARAMETRES',
] as const;
const PermissionSchema = z.object({
  module: z.enum(Modules),
  level: z.enum(['AUCUN', 'LECTURE', 'MODIFICATION']),
});
const RolePermissionsSchema = z.union([
  z.object({ permissions: z.array(PermissionSchema).min(1) })
    .transform(({ permissions }) => permissions),
  z.object({
    droits: z.array(z.object({
      module: z.enum(Modules),
      niveau: z.enum(['AUCUN', 'LECTURE', 'MODIFICATION']),
    })).min(1),
  }).transform(({ droits }) => droits.map(({ module, niveau }) => ({ module, level: niveau }))),
]);
const CreateUserSchema = z.object({
  roleId: z.number().int().positive(),
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().min(1).max(160),
  identifier: z.string().trim().min(1).max(120),
  temporaryPassword: z.string().min(8).max(256),
  allowedPropertyIds: z.array(z.number().int().positive()).default([]),
});

function withAliases(value: unknown, aliases: Record<string, string>): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) normalized[target] = record[source];
  }
  return normalized;
}

export function createAdminRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(
    ['/users', '/utilisateurs', '/roles'],
    requireAuth(pool),
    requirePasswordChange,
  );

  router.get(['/users', '/utilisateurs'], requirePermission('ADMINISTRATION', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.first_name, u.identifier, u.active, u.locked,
              u.must_change_password, u.allowed_property_ids, r.id AS role_id, r.name AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id
       ORDER BY u.id`,
    );
    response.json({ data: rows });
  });

  router.get('/utilisateurs/:id', requirePermission('ADMINISTRATION', 'LECTURE'), async (request, response) => {
    const userId = z.coerce.number().int().positive().parse(request.params.id);
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.first_name, u.identifier, u.active, u.locked,
              u.login_failures, u.must_change_password, u.allowed_property_ids,
              r.id AS role_id, r.name AS role_name, r.protected AS role_protected
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
      [userId],
    );
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
    response.json({ data: rows[0] });
  });

  router.post(['/users', '/utilisateurs'], requirePermission('ADMINISTRATION', 'MODIFICATION'), async (request, response) => {
    const user = CreateUserSchema.parse(withAliases(request.body, {
      nom: 'name',
      prenom: 'firstName',
      identifiant: 'identifier',
      motDePasseInitial: 'temporaryPassword',
      proprietesAutorisees: 'allowedPropertyIds',
    }));
    if (!/[A-Za-z]/.test(user.temporaryPassword) || !/\d/.test(user.temporaryPassword)) {
      throw new ApiError(400, 'INVALID_PASSWORD', 'Le mot de passe temporaire doit contenir au moins une lettre et un chiffre.');
    }
    const passwordHash = await hashPassword(user.temporaryPassword, readConfig().BCRYPT_ROUNDS);
    const created = await withTransaction(pool, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (role_id, name, first_name, identifier, password_hash, must_change_password, allowed_property_ids)
         VALUES ($1, $2, $3, $4, $5, TRUE, $6) RETURNING id, name, first_name, identifier, role_id`,
        [user.roleId, user.name, user.firstName, user.identifier, passwordHash, user.allowedPropertyIds],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'users',
        rows[0].id,
      );
      return rows[0];
    });
    response.status(201).json({ data: created });
  });

  router.get('/roles', requirePermission('ADMINISTRATION', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query(
      `SELECT r.id, r.name, r.protected, COALESCE(
        jsonb_object_agg(rp.module, rp.level) FILTER (WHERE rp.module IS NOT NULL), '{}'::jsonb
       ) AS permissions
       FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
       GROUP BY r.id ORDER BY r.id`,
    );
    response.json({ data: rows });
  });

  router.post('/roles', requirePermission('ADMINISTRATION', 'MODIFICATION'), async (request, response) => {
    const body = z.object({
      name: z.string().trim().min(1).max(120),
    }).parse(withAliases(request.body, { nom: 'name' }));
    const permissions = RolePermissionsSchema.parse(request.body);
    const created = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ id: number }>(
        'INSERT INTO roles (name, protected) VALUES ($1, FALSE) RETURNING id',
        [body.name],
      );
      for (const permission of permissions) {
        await client.query(
          'INSERT INTO role_permissions (role_id, module, level) VALUES ($1, $2, $3)',
          [rows[0].id, permission.module, permission.level],
        );
      }
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'roles',
        rows[0].id,
      );
      return { id: rows[0].id, name: body.name, protected: false, permissions };
    });
    response.status(201).json({ data: created });
  });

  router.put(
    ['/roles/:id', '/roles/:id/permissions'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
    const roleId = z.coerce.number().int().positive().parse(request.params.id);
    const permissions = RolePermissionsSchema.parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ protected: boolean }>(
        'SELECT protected FROM roles WHERE id = $1 FOR UPDATE',
        [roleId],
      );
      if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Rôle introuvable.');
      if (rows[0].protected) throw new ApiError(403, 'PROTECTED_ROLE', 'Les droits du rôle protégé ne peuvent pas être modifiés.');
      for (const permission of permissions) {
        await client.query(
          `INSERT INTO role_permissions (role_id, module, level) VALUES ($1, $2, $3)
           ON CONFLICT (role_id, module) DO UPDATE SET level = EXCLUDED.level`,
          [roleId, permission.module, permission.level],
        );
      }
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'MODIFICATION_DROITS',
        'roles',
        roleId,
        { permissions },
      );
      return { id: roleId, permissions };
    });
    response.json({ data: result });
  });

  router.patch(
    ['/users/:id/active', '/utilisateurs/:id'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
    const userId = z.coerce.number().int().positive().parse(request.params.id);
    const { active } = z.union([
      z.object({ active: z.boolean() }),
      z.object({ actif: z.boolean() }).transform(({ actif }) => ({ active: actif })),
    ]).parse(request.body);
    const result = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ protected_role: boolean }>(
        `SELECT r.protected AS protected_role FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1 FOR UPDATE OF u`,
        [userId],
      );
      if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
      if (rows[0].protected_role && !active) {
        throw new ApiError(403, 'PROTECTED_USER', 'Un utilisateur associé à un rôle protégé ne peut pas être désactivé ici.');
      }
      await client.query('UPDATE users SET active = $1 WHERE id = $2', [active, userId]);
      if (!active) {
        await client.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
          [userId],
        );
      }
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        active ? 'ACTIVATION' : 'DESACTIVATION',
        'users',
        userId,
      );
      return { id: userId, active };
    });
    response.json({ data: result });
  });

  router.post('/users/:id/unlock', requirePermission('ADMINISTRATION', 'MODIFICATION'), async (request, response) => {
    const userId = z.coerce.number().int().positive().parse(request.params.id);
    const result = await withTransaction(pool, async (client) => {
      const { rowCount } = await client.query(
        'UPDATE users SET locked = FALSE, login_failures = 0 WHERE id = $1',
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
      return { id: userId, locked: false };
    });
    response.json({ data: result });
  });

  return router;
}
