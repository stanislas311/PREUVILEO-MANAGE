import type { NiveauDroit } from '@/types';
import { apiRequest, setApiSessionToken } from './client';

export interface ApiSessionUser {
  id: number;
  nom: string;
  prenom: string;
  identifiant: string;
  role: {
    id: number;
    nom: string;
    protege: boolean;
  };
  doitChangerMotDePasse: boolean;
  permissions: Record<string, NiveauDroit>;
}

interface LoginResponse {
  token: string;
  expiresIn: number;
  user: ApiSessionUser;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function decodeUser(user: unknown, errorMessage: string): ApiSessionUser {
  if (!isRecord(user)) throw new Error(errorMessage);
  const role = user.role;
  const permissions = user.permissions;
  if (
    typeof user.id !== 'number'
    || typeof user.nom !== 'string'
    || typeof user.prenom !== 'string'
    || typeof user.identifiant !== 'string'
    || !isRecord(role)
    || typeof role.id !== 'number'
    || typeof role.nom !== 'string'
    || typeof role.protege !== 'boolean'
    || typeof user.doitChangerMotDePasse !== 'boolean'
    || !isRecord(permissions)
  ) {
    throw new Error(errorMessage);
  }

  const normalizedPermissions: Record<string, NiveauDroit> = {};
  for (const [module, level] of Object.entries(permissions)) {
    if (level !== 'AUCUN' && level !== 'LECTURE' && level !== 'MODIFICATION') {
      throw new Error(`${errorMessage} Droits inconnus.`);
    }
    normalizedPermissions[module] = level;
  }

  return {
    id: user.id,
    nom: user.nom,
    prenom: user.prenom,
    identifiant: user.identifiant,
    role: {
      id: role.id,
      nom: role.nom,
      protege: role.protege,
    },
    doitChangerMotDePasse: user.doitChangerMotDePasse,
    permissions: normalizedPermissions,
  };
}

function decodeLoginResponse(payload: unknown): LoginResponse {
  if (
    !isRecord(payload)
    || typeof payload.token !== 'string'
    || payload.token.length === 0
    || typeof payload.expiresIn !== 'number'
    || !Number.isFinite(payload.expiresIn)
    || payload.expiresIn <= 0
  ) {
    throw new Error('Réponse de connexion API invalide.');
  }
  return {
    token: payload.token,
    expiresIn: payload.expiresIn,
    user: decodeUser(payload.user, 'Réponse de connexion API invalide.'),
  };
}

export async function ouvrirSessionApi(
  identifiant: string,
  motDePasse: string,
): Promise<ApiSessionUser> {
  const result = await apiRequest(
    '/auth/login',
    decodeLoginResponse,
    {
      method: 'POST',
      body: JSON.stringify({ identifier: identifiant, password: motDePasse }),
    },
  );
  if (!result) throw new Error('La connexion API n’a retourné aucune session.');
  setApiSessionToken(result.token);
  return result.user;
}

export async function fermerSessionApi(token?: string): Promise<void> {
  await apiRequest(
    '/auth/logout',
    () => undefined,
    { method: 'POST', ...(token ? { token } : {}) },
  );
}

export async function changerMotDePasseApi(
  ancienMotDePasse: string,
  nouveauMotDePasse: string,
): Promise<void> {
  await apiRequest(
    '/auth/change-password',
    () => undefined,
    {
      method: 'POST',
      body: JSON.stringify({ currentPassword: ancienMotDePasse, newPassword: nouveauMotDePasse }),
    },
  );
}
