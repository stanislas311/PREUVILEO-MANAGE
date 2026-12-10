import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Pool, PoolClient } from 'pg';
import type { DatabasePool } from '../db/pool.js';
import { ApiError } from '../http/errors.js';

const LEVEL_RANK: Record<string, number> = {
  AUCUN: 0,
  LECTURE: 1,
  MODIFICATION: 2,
};

export interface AuthContext {
  userId: number;
  name: string;
  firstName: string;
  identifier: string;
  roleId: number;
  roleName: string;
  protectedRole: boolean;
  mustChangePassword: boolean;
  allowedPropertyIds: number[];
  rights: Map<string, string>;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function digestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function canAccess(auth: AuthContext, module: string, required: 'LECTURE' | 'MODIFICATION'): boolean {
  if (module === 'ADMINISTRATION' && !auth.protectedRole) return false;
  const actual = LEVEL_RANK[auth.rights.get(module) ?? 'AUCUN'] ?? 0;
  return actual >= LEVEL_RANK[required];
}

export function withinPropertyScope(auth: AuthContext, propertyId: number): boolean {
  return auth.allowedPropertyIds.length === 0 || auth.allowedPropertyIds.includes(propertyId);
}

export function requireAuth(pool: DatabasePool): RequestHandler {
  return async (request: Request, _response: Response, next: NextFunction) => {
    const header = request.header('authorization');
    const match = header?.match(/^Bearer\s+([A-Za-z0-9_-]+)$/i);
    if (!match) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Une session Bearer valide est requise.'));
      return;
    }

    try {
      const { rows } = await pool.query<{
        user_id: number;
        name: string;
        first_name: string;
        identifier: string;
        role_id: number;
        role_name: string;
        protected_role: boolean;
        must_change_password: boolean;
        allowed_property_ids: number[];
        active: boolean;
        locked: boolean;
      }>(
        `SELECT s.user_id, u.name, u.first_name, u.identifier, u.role_id,
                r.name AS role_name, r.protected AS protected_role,
                u.must_change_password, u.allowed_property_ids, u.active, u.locked
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()`,
        [digestToken(match[1])],
      );
      const user = rows[0];
      if (!user || !user.active || user.locked) {
        next(new ApiError(401, 'UNAUTHENTICATED', 'La session est invalide, expirée ou le compte est bloqué.'));
        return;
      }

      const rightsResult = await pool.query<{ module: string; level: string }>(
        `SELECT rp.module, COALESCE(up.level, rp.level) AS level
         FROM role_permissions rp
         LEFT JOIN user_permissions up ON up.user_id = $1 AND up.module = rp.module
         WHERE rp.role_id = $2`,
        [user.user_id, user.role_id],
      );
      request.auth = {
        userId: user.user_id,
        name: user.name,
        firstName: user.first_name,
        identifier: user.identifier,
        roleId: user.role_id,
        roleName: user.role_name,
        protectedRole: user.protected_role,
        mustChangePassword: user.must_change_password,
        allowedPropertyIds: user.allowed_property_ids.map(Number),
        rights: new Map(rightsResult.rows.map(({ module, level }) => [module, level])),
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requirePermission(module: string, level: 'LECTURE' | 'MODIFICATION'): RequestHandler {
  return (request, _response, next) => {
    if (!request.auth) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Une session est requise.'));
      return;
    }
    if (!canAccess(request.auth, module, level)) {
      next(new ApiError(403, 'FORBIDDEN', `Droit ${module}:${level} requis.`));
      return;
    }
    next();
  };
}

export const requirePasswordChange: RequestHandler = (request, _response, next) => {
  if (request.auth?.mustChangePassword) {
    next(new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'Changez le mot de passe temporaire avant de continuer.'));
    return;
  }
  next();
};

export const requireDirectrice: RequestHandler = (request, _response, next) => {
  if (!request.auth?.protectedRole) {
    next(new ApiError(403, 'FORBIDDEN', 'Cette action est réservée à la directrice.'));
    return;
  }
  next();
};

export async function audit(
  pool: Pool | PoolClient,
  userId: number | null,
  userName: string,
  action: string,
  entity: string,
  entityId: number,
  details: Record<string, unknown> = {},
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_log (user_id, user_name, action, entity, entity_id, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [userId, userName, action, entity, entityId, JSON.stringify(details)],
  );
}

export async function hashPassword(password: string, rounds: number): Promise<string> {
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
