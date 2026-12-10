import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import type { DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { readConfig } from '../config.js';
import {
  audit,
  hashPassword,
  requireAuth,
  requireDirectrice,
  requirePasswordChange,
  requirePermission,
  verifyPassword,
} from '../security/auth.js';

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
function assertAdministrationReserved(permissions: Array<{ module: string; level: string }>): void {
  if (permissions.some((permission) => (
    permission.module === 'ADMINISTRATION' && permission.level !== 'AUCUN'
  ))) {
    throw new ApiError(
      422,
      'ADMINISTRATION_RESERVED',
      'Le module Administration est réservé à la directrice.',
    );
  }
}
const CreateUserSchema = z.object({
  roleId: z.number().int().positive(),
  name: z.string().trim().min(1).max(160),
  firstName: z.string().trim().min(1).max(160),
  identifier: z.string().trim().min(1).max(120),
  allowedPropertyIds: z.array(z.number().int().positive()).default([]),
  droitsPersonnalises: z.array(PermissionSchema).default([]),
  administratorPassword: z.string().min(1).max(256).optional(),
});
const UpdateUserSchema = z.object({
  roleId: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(160).optional(),
  firstName: z.string().trim().min(1).max(160).optional(),
  identifier: z.string().trim().min(1).max(120).optional(),
  active: z.boolean().optional(),
  allowedPropertyIds: z.array(z.number().int().positive()).optional(),
  droitsPersonnalises: z.array(PermissionSchema).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), {
  message: 'Au moins une modification est requise.',
});

type Row = Record<string, any>;

const USER_SELECT = `
  SELECT u.id, u.name, u.first_name, u.identifier, u.active, u.locked,
         u.login_failures, u.must_change_password, u.last_login_at,
         u.allowed_property_ids,
         r.id AS role_id, r.name AS role_name, r.protected AS role_protected,
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object('module', rp.module, 'level', rp.level) ORDER BY rp.module)
           FROM role_permissions rp WHERE rp.role_id = r.id
         ), '[]'::jsonb) AS role_permissions,
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object('module', up.module, 'level', up.level) ORDER BY up.module)
           FROM user_permissions up WHERE up.user_id = u.id
         ), '[]'::jsonb) AS user_permissions
  FROM users u JOIN roles r ON r.id = u.role_id`;

function withAliases(value: unknown, aliases: Record<string, string>): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...record };
  for (const [source, target] of Object.entries(aliases)) {
    if (normalized[target] === undefined && record[source] !== undefined) normalized[target] = record[source];
  }
  return normalized;
}

function toRights(value: unknown): Array<{ fonction: string; niveau: string }> {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item !== 'object' || item === null) return [];
      const record = item as Record<string, unknown>;
      const fonction = record.fonction ?? record.module;
      const niveau = record.niveau ?? record.level;
      if (typeof fonction !== 'string' || typeof niveau !== 'string') return [];
      return [{ fonction, niveau }];
    });
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value as Record<string, unknown>).flatMap(([fonction, niveau]) =>
      typeof niveau === 'string' ? [{ fonction, niveau }] : []);
  }
  return [];
}

function serializeUser(row: Row) {
  return {
    id: Number(row.id),
    nom: row.name,
    prenom: row.first_name,
    identifiant: row.identifier,
    motDePasse: '',
    role: {
      id: Number(row.role_id),
      nom: row.role_name,
      protege: row.role_protected === true,
      droits: toRights(row.role_permissions),
    },
    droitsPersonnalises: toRights(row.user_permissions),
    doitChangerMotDePasse: row.must_change_password === true,
    actif: row.active === true,
    echecsConnexion: Number(row.login_failures ?? 0),
    bloque: row.locked === true,
    derniereConnexion: row.last_login_at ? new Date(row.last_login_at).toISOString() : undefined,
    proprietesAutorisees: Array.isArray(row.allowed_property_ids)
      ? row.allowed_property_ids.map(Number)
      : [],
  };
}

function serializeRole(row: Row) {
  return {
    id: Number(row.id),
    nom: row.name,
    protege: row.protected === true,
    droits: toRights(row.permissions ?? row.droits),
  };
}

async function loadUser(pool: Pool | PoolClient, userId: number, lock = false): Promise<Row | undefined> {
  const { rows } = await pool.query<Row>(
    `${USER_SELECT} WHERE u.id = $1 AND u.deleted_at IS NULL${lock ? ' FOR UPDATE OF u' : ''}`,
    [userId],
  );
  return rows[0];
}

function generateTemporaryPassword(): string {
  return `${randomBytes(18).toString('base64url')}A1`;
}

export function createAdminRouter(pool: DatabasePool): Router {
  const router = Router();
  router.use(
    ['/users', '/utilisateurs', '/roles'],
    requireAuth(pool),
    requirePasswordChange,
    requireDirectrice,
  );

  router.get(['/users', '/utilisateurs'], requirePermission('ADMINISTRATION', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query<Row>(
      `${USER_SELECT} WHERE u.deleted_at IS NULL ORDER BY u.id`,
    );
    response.json({ data: rows.map(serializeUser) });
  });

  router.get(
    ['/users/:id', '/utilisateurs/:id'],
    requirePermission('ADMINISTRATION', 'LECTURE'),
    async (request, response) => {
      const userId = z.coerce.number().int().positive().parse(request.params.id);
      const user = await loadUser(pool, userId);
      if (!user) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
      response.json({ data: serializeUser(user) });
    },
  );

  router.post(['/users', '/utilisateurs'], requirePermission('ADMINISTRATION', 'MODIFICATION'), async (request, response) => {
    const user = CreateUserSchema.parse(withAliases(request.body, {
      nom: 'name',
      prenom: 'firstName',
      identifiant: 'identifier',
      proprietesAutorisees: 'allowedPropertyIds',
      motDePasseAdministrateur: 'administratorPassword',
    }));
    assertAdministrationReserved(user.droitsPersonnalises);
    if (user.administratorPassword) {
      const administrator = await pool.query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE id = $1',
        [request.auth!.userId],
      );
      if (!administrator.rows[0]
        || !(await verifyPassword(user.administratorPassword, administrator.rows[0].password_hash))) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Le mot de passe administrateur est invalide.');
      }
    }
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword, readConfig().BCRYPT_ROUNDS);
    const created = await withTransaction(pool, async (client) => {
      const role = await client.query<{ protected: boolean }>(
        'SELECT protected FROM roles WHERE id = $1',
        [user.roleId],
      );
      if (!role.rows[0]) throw new ApiError(400, 'INVALID_ROLE', 'Rôle introuvable.');
      if (role.rows[0].protected) {
        throw new ApiError(422, 'PROTECTED_ROLE', 'Le rôle protégé ne peut pas être attribué à un nouvel utilisateur.');
      }
      const existing = await client.query('SELECT 1 FROM users WHERE identifier = $1', [user.identifier]);
      if (existing.rowCount) throw new ApiError(409, 'IDENTIFIER_TAKEN', 'Cet identifiant est déjà utilisé.');
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO users
         (role_id, name, first_name, identifier, password_hash, must_change_password, allowed_property_ids)
         VALUES ($1, $2, $3, $4, $5, TRUE, $6) RETURNING id`,
        [
          user.roleId, user.name, user.firstName, user.identifier,
          passwordHash, user.allowedPropertyIds,
        ],
      );
      for (const permission of user.droitsPersonnalises) {
        await client.query(
          'INSERT INTO user_permissions (user_id, module, level) VALUES ($1, $2, $3)',
          [rows[0].id, permission.module, permission.level],
        );
      }
      const createdUser = await loadUser(client, rows[0].id);
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'users',
        rows[0].id,
        { avant: null, apres: createdUser ? serializeUser(createdUser) : null },
      );
      return createdUser;
    });
    response.status(201).json({
      data: created ? serializeUser(created) : null,
      motDePasseTemporaire: temporaryPassword,
    });
  });

  router.patch(
    ['/users/:id', '/utilisateurs/:id'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
      const userId = z.coerce.number().int().positive().parse(request.params.id);
      const input = UpdateUserSchema.parse(withAliases(request.body, {
        nom: 'name',
        prenom: 'firstName',
        identifiant: 'identifier',
        actif: 'active',
        proprietesAutorisees: 'allowedPropertyIds',
      }));
      const updated = await withTransaction(pool, async (client) => {
        const beforeRow = await loadUser(client, userId, true);
        if (!beforeRow) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        const before = serializeUser(beforeRow);
        const targetProtected = beforeRow.role_protected === true;

        if (targetProtected) {
          if (input.roleId !== undefined && input.roleId !== Number(beforeRow.role_id)) {
            throw new ApiError(403, 'PROTECTED_USER', 'Le rôle du compte directrice ne peut pas être modifié.');
          }
          if (input.active === false) {
            throw new ApiError(403, 'PROTECTED_USER', 'Le compte directrice ne peut pas être désactivé.');
          }
          if (input.allowedPropertyIds !== undefined && input.allowedPropertyIds.length > 0) {
            throw new ApiError(403, 'PROTECTED_USER', 'Le compte directrice ne peut pas être restreint à certaines propriétés.');
          }
          if (input.droitsPersonnalises !== undefined) {
            throw new ApiError(403, 'PROTECTED_USER', 'Les droits du compte directrice ne peuvent pas être restreints.');
          }
        } else if (input.droitsPersonnalises !== undefined) {
          assertAdministrationReserved(input.droitsPersonnalises);
        }

        if (input.roleId !== undefined && input.roleId !== Number(beforeRow.role_id)) {
          const role = await client.query<{ protected: boolean }>(
            'SELECT protected FROM roles WHERE id = $1',
            [input.roleId],
          );
          if (!role.rows[0]) throw new ApiError(400, 'INVALID_ROLE', 'Rôle introuvable.');
          if (role.rows[0].protected) {
            throw new ApiError(403, 'PROTECTED_ROLE', 'Le rôle protégé ne peut pas être attribué à un autre utilisateur.');
          }
        }

        if (input.identifier !== undefined && input.identifier !== beforeRow.identifier) {
          const existing = await client.query(
            'SELECT 1 FROM users WHERE identifier = $1 AND id <> $2',
            [input.identifier, userId],
          );
          if (existing.rowCount) throw new ApiError(409, 'IDENTIFIER_TAKEN', 'Cet identifiant est déjà utilisé.');
        }

        await client.query(
          `UPDATE users SET
             name = COALESCE($1, name),
             first_name = COALESCE($2, first_name),
             identifier = COALESCE($3, identifier),
             role_id = COALESCE($4, role_id),
             active = COALESCE($5, active),
             allowed_property_ids = COALESCE($6::bigint[], allowed_property_ids)
           WHERE id = $7`,
          [
            input.name ?? null,
            input.firstName ?? null,
            input.identifier ?? null,
            input.roleId ?? null,
            input.active ?? null,
            input.allowedPropertyIds ?? null,
            userId,
          ],
        );

        if (input.droitsPersonnalises !== undefined) {
          await client.query('DELETE FROM user_permissions WHERE user_id = $1', [userId]);
          for (const permission of input.droitsPersonnalises) {
            await client.query(
              'INSERT INTO user_permissions (user_id, module, level) VALUES ($1, $2, $3)',
              [userId, permission.module, permission.level],
            );
          }
        }

        if (input.active === false) {
          await client.query(
            'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
            [userId],
          );
        }

        const afterRow = await loadUser(client, userId);
        if (!afterRow) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        const after = serializeUser(afterRow);
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'MODIFICATION',
          'users',
          userId,
          { avant: before, apres: after },
        );
        return afterRow;
      });
      response.json({ data: serializeUser(updated) });
    },
  );

  router.patch(
    ['/users/:id/active', '/utilisateurs/:id/active'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
      const userId = z.coerce.number().int().positive().parse(request.params.id);
      const { active } = z.union([
        z.object({ active: z.boolean() }),
        z.object({ actif: z.boolean() }).transform(({ actif }) => ({ active: actif })),
      ]).parse(request.body);
      const updated = await withTransaction(pool, async (client) => {
        const beforeRow = await loadUser(client, userId, true);
        if (!beforeRow) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        if (beforeRow.role_protected === true && !active) {
          throw new ApiError(403, 'PROTECTED_USER', 'Le compte directrice ne peut pas être désactivé.');
        }
        await client.query('UPDATE users SET active = $1 WHERE id = $2', [active, userId]);
        if (!active) {
          await client.query(
            'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
            [userId],
          );
        }
        const afterRow = await loadUser(client, userId);
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          active ? 'ACTIVATION' : 'DESACTIVATION',
          'users',
          userId,
          { avant: serializeUser(beforeRow), apres: afterRow ? serializeUser(afterRow) : null },
        );
        return afterRow;
      });
      response.json({ data: updated ? serializeUser(updated) : null });
    },
  );

  router.post(
    ['/users/:id/unlock', '/utilisateurs/:id/debloquer'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
      const userId = z.coerce.number().int().positive().parse(request.params.id);
      const updated = await withTransaction(pool, async (client) => {
        const beforeRow = await loadUser(client, userId, true);
        if (!beforeRow) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        await client.query(
          'UPDATE users SET locked = FALSE, locked_until = NULL, login_failures = 0 WHERE id = $1',
          [userId],
        );
        const afterRow = await loadUser(client, userId);
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'DEBLOCAGE',
          'users',
          userId,
          { avant: serializeUser(beforeRow), apres: afterRow ? serializeUser(afterRow) : null },
        );
        return afterRow;
      });
      response.json({ data: updated ? serializeUser(updated) : null });
    },
  );

  router.delete(
    ['/users/:id', '/utilisateurs/:id'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
      const userId = z.coerce.number().int().positive().parse(request.params.id);
      await withTransaction(pool, async (client) => {
        const beforeRow = await loadUser(client, userId, true);
        if (!beforeRow) throw new ApiError(404, 'NOT_FOUND', 'Utilisateur introuvable.');
        if (beforeRow.role_protected === true) {
          throw new ApiError(403, 'PROTECTED_USER', 'Le compte directrice ne peut pas être supprimé.');
        }
        const before = serializeUser(beforeRow);
        await client.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
          [userId],
        );
        await client.query(
          'UPDATE users SET active = FALSE, deleted_at = NOW() WHERE id = $1',
          [userId],
        );
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'SUPPRESSION',
          'users',
          userId,
          { avant: before, apres: null },
        );
      });
      response.status(204).end();
    },
  );

  router.get('/roles', requirePermission('ADMINISTRATION', 'LECTURE'), async (_request, response) => {
    const { rows } = await pool.query<Row>(
      `SELECT r.id, r.name, r.protected, COALESCE(
        jsonb_object_agg(rp.module, rp.level) FILTER (WHERE rp.module IS NOT NULL), '{}'::jsonb
       ) AS permissions
       FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
       GROUP BY r.id ORDER BY r.id`,
    );
    response.json({ data: rows.map(serializeRole) });
  });

  router.post('/roles', requirePermission('ADMINISTRATION', 'MODIFICATION'), async (request, response) => {
    const body = z.object({
      name: z.string().trim().min(1).max(120),
    }).parse(withAliases(request.body, { nom: 'name' }));
    const permissions = RolePermissionsSchema.parse(request.body);
    assertAdministrationReserved(permissions);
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
      const { rows: roleRows } = await client.query<Row>(
        `SELECT r.id, r.name, r.protected, COALESCE(
          jsonb_object_agg(rp.module, rp.level) FILTER (WHERE rp.module IS NOT NULL), '{}'::jsonb
         ) AS permissions
         FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
         WHERE r.id = $1 GROUP BY r.id`,
        [rows[0].id],
      );
      await audit(
        client,
        request.auth!.userId,
        `${request.auth!.firstName} ${request.auth!.name}`,
        'CREATION',
        'roles',
        rows[0].id,
        { avant: null, apres: roleRows[0] ? serializeRole(roleRows[0]) : null },
      );
      return roleRows[0];
    });
    response.status(201).json({ data: serializeRole(created) });
  });

  router.put(
    ['/roles/:id', '/roles/:id/permissions'],
    requirePermission('ADMINISTRATION', 'MODIFICATION'),
    async (request, response) => {
      const roleId = z.coerce.number().int().positive().parse(request.params.id);
      const permissions = RolePermissionsSchema.parse(request.body);
      const result = await withTransaction(pool, async (client) => {
        const { rows } = await client.query<{ protected: boolean; name: string }>(
          'SELECT protected, name FROM roles WHERE id = $1 FOR UPDATE',
          [roleId],
        );
        if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Rôle introuvable.');
        if (rows[0].protected) {
          throw new ApiError(403, 'PROTECTED_ROLE', 'Les droits du rôle protégé ne peuvent pas être modifiés.');
        }
        assertAdministrationReserved(permissions);
        const beforeResult = await client.query<Row>(
          `SELECT r.id, r.name, r.protected, COALESCE(
            jsonb_object_agg(rp.module, rp.level) FILTER (WHERE rp.module IS NOT NULL), '{}'::jsonb
           ) AS permissions
           FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
           WHERE r.id = $1 GROUP BY r.id`,
          [roleId],
        );
        for (const permission of permissions) {
          await client.query(
            `INSERT INTO role_permissions (role_id, module, level) VALUES ($1, $2, $3)
             ON CONFLICT (role_id, module) DO UPDATE SET level = EXCLUDED.level`,
            [roleId, permission.module, permission.level],
          );
        }
        const afterResult = await client.query<Row>(
          `SELECT r.id, r.name, r.protected, COALESCE(
            jsonb_object_agg(rp.module, rp.level) FILTER (WHERE rp.module IS NOT NULL), '{}'::jsonb
           ) AS permissions
           FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
           WHERE r.id = $1 GROUP BY r.id`,
          [roleId],
        );
        await audit(
          client,
          request.auth!.userId,
          `${request.auth!.firstName} ${request.auth!.name}`,
          'MODIFICATION_DROITS',
          'roles',
          roleId,
          {
            avant: beforeResult.rows[0] ? serializeRole(beforeResult.rows[0]) : null,
            apres: afterResult.rows[0] ? serializeRole(afterResult.rows[0]) : null,
          },
        );
        return afterResult.rows[0];
      });
      response.json({ data: serializeRole(result) });
    },
  );

  return router;
}
