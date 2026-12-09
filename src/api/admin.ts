import type {
  DroitFonction,
  JournalOperation,
  NiveauDroit,
  Role,
  Utilisateur,
} from '@/types';
import { apiRequest } from './client';

export interface UtilisateurInput {
  identifiant: string;
  nom: string;
  prenom: string;
  role: Role;
  proprietesAutorisees?: number[];
  droitsPersonnalises?: DroitFonction[];
}

export interface UtilisateurUpdate {
  identifiant?: string;
  nom?: string;
  prenom?: string;
  role?: Role;
  actif?: boolean;
  proprietesAutorisees?: number[];
  droitsPersonnalises?: DroitFonction[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière invalide : ${name}.`);
  return parsed;
}

function booleen(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`Valeur booléenne invalide : ${name}.`);
  return value;
}

function decodeNiveau(value: unknown): NiveauDroit {
  if (value !== 'AUCUN' && value !== 'LECTURE' && value !== 'MODIFICATION') {
    throw new Error('Niveau de droit inconnu.');
  }
  return value;
}

function decodeDroits(value: unknown): DroitFonction[] {
  if (!Array.isArray(value)) throw new Error('Liste de droits invalide.');
  return value.map((item) => {
    if (!isRecord(item) || typeof item.fonction !== 'string') {
      throw new Error('Droit utilisateur invalide.');
    }
    return { fonction: item.fonction, niveau: decodeNiveau(item.niveau) };
  });
}

function decodeRole(value: unknown): Role {
  if (
    !isRecord(value)
    || typeof value.nom !== 'string'
    || typeof value.protege !== 'boolean'
  ) {
    throw new Error('Rôle utilisateur invalide.');
  }
  return {
    id: integer(value.id, 'id rôle'),
    nom: value.nom,
    protege: value.protege,
    droits: decodeDroits(value.droits),
  };
}

function decodeUtilisateur(value: unknown): Utilisateur {
  if (
    !isRecord(value)
    || typeof value.nom !== 'string'
    || typeof value.prenom !== 'string'
    || typeof value.identifiant !== 'string'
    || !isRecord(value.role)
  ) {
    throw new Error('Utilisateur invalide.');
  }
  return {
    id: integer(value.id, 'id utilisateur'),
    nom: value.nom,
    prenom: value.prenom,
    identifiant: value.identifiant,
    motDePasse: '',
    role: decodeRole(value.role),
    droitsPersonnalises: decodeDroits(value.droitsPersonnalises ?? []),
    doitChangerMotDePasse: value.doitChangerMotDePasse === true,
    actif: booleen(value.actif, 'actif'),
    echecsConnexion: Number(value.echecsConnexion ?? 0),
    bloque: booleen(value.bloque, 'bloque'),
    derniereConnexion: typeof value.derniereConnexion === 'string'
      ? value.derniereConnexion
      : undefined,
    proprietesAutorisees: Array.isArray(value.proprietesAutorisees)
      ? value.proprietesAutorisees.map((item) => integer(item, 'propriété autorisée'))
      : [],
  };
}

function decodeUtilisateurs(payload: unknown): Utilisateur[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Liste des utilisateurs invalide.');
  }
  return payload.data.map(decodeUtilisateur);
}

function decodeRoles(payload: unknown): Role[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Liste des rôles invalide.');
  }
  return payload.data.map(decodeRole);
}

function decodeJournal(payload: unknown): JournalOperation[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Journal d’audit invalide.');
  }
  return payload.data.map((item) => {
    if (
      !isRecord(item)
      || typeof item.user_name !== 'string'
      || typeof item.occurred_at !== 'string'
      || typeof item.action !== 'string'
      || typeof item.entity !== 'string'
    ) {
      throw new Error('Entrée du journal invalide.');
    }
    return {
      id: integer(item.id, 'id journal'),
      utilisateurId: integer(item.user_id, 'utilisateur journal'),
      utilisateurNom: item.user_name,
      dateHeure: item.occurred_at,
      action: item.action,
      entite: item.entity,
      entiteId: integer(item.entity_id, 'entité journal'),
      details: isRecord(item.details) ? JSON.stringify(item.details) : String(item.details ?? ''),
    };
  });
}

function droitsPayload(droits: DroitFonction[] | undefined) {
  return droits?.map((droit) => ({ module: droit.fonction, level: droit.niveau }));
}

export async function chargerUtilisateursApi(): Promise<Utilisateur[]> {
  const result = await apiRequest('/users', decodeUtilisateurs);
  if (!result) throw new Error('Aucune liste d’utilisateurs reçue.');
  return result;
}

export async function chargerRolesApi(): Promise<Role[]> {
  const result = await apiRequest('/roles', decodeRoles);
  if (!result) throw new Error('Aucune liste de rôles reçue.');
  return result;
}

export async function chargerJournalApi(): Promise<JournalOperation[]> {
  const result = await apiRequest('/audit', decodeJournal);
  if (!result) throw new Error('Aucun journal reçu.');
  return result;
}

export async function creerUtilisateurApi(
  input: UtilisateurInput,
  motDePasseDirectrice: string,
): Promise<{ utilisateur: Utilisateur; motDePasseTemporaire: string }> {
  const result = await apiRequest(
    '/users',
    (payload) => {
      if (!isRecord(payload) || typeof payload.motDePasseTemporaire !== 'string') {
        throw new Error('Réponse de création utilisateur invalide.');
      }
      return {
        utilisateur: decodeUtilisateur(payload.data),
        motDePasseTemporaire: payload.motDePasseTemporaire,
      };
    },
    {
      method: 'POST',
      body: JSON.stringify({
        roleId: input.role.id,
        name: input.nom,
        firstName: input.prenom,
        identifier: input.identifiant,
        allowedPropertyIds: input.proprietesAutorisees ?? [],
        droitsPersonnalises: droitsPayload(input.droitsPersonnalises) ?? [],
        administratorPassword: motDePasseDirectrice,
      }),
    },
  );
  if (!result) throw new Error('Aucun utilisateur reçu après création.');
  return result;
}

export async function modifierUtilisateurApi(
  userId: number,
  modifs: UtilisateurUpdate,
): Promise<Utilisateur> {
  const body: Record<string, unknown> = {};
  if (modifs.nom !== undefined) body.name = modifs.nom;
  if (modifs.prenom !== undefined) body.firstName = modifs.prenom;
  if (modifs.identifiant !== undefined) body.identifier = modifs.identifiant;
  if (modifs.role !== undefined) body.roleId = modifs.role.id;
  if (modifs.actif !== undefined) body.active = modifs.actif;
  if (modifs.proprietesAutorisees !== undefined) body.allowedPropertyIds = modifs.proprietesAutorisees;
  if (modifs.droitsPersonnalises !== undefined) {
    body.droitsPersonnalises = droitsPayload(modifs.droitsPersonnalises);
  }
  const result = await apiRequest(
    `/users/${userId}`,
    (payload) => {
      if (!isRecord(payload)) throw new Error('Réponse de modification utilisateur invalide.');
      return decodeUtilisateur(payload.data);
    },
    { method: 'PATCH', body: JSON.stringify(body) },
  );
  if (!result) throw new Error('Aucun utilisateur reçu après modification.');
  return result;
}

export async function supprimerUtilisateurApi(userId: number): Promise<void> {
  await apiRequest(`/users/${userId}`, () => undefined, { method: 'DELETE' });
}

export async function debloquerUtilisateurApi(userId: number): Promise<Utilisateur> {
  const result = await apiRequest(
    `/users/${userId}/unlock`,
    (payload) => {
      if (!isRecord(payload)) throw new Error('Réponse de déblocage invalide.');
      return decodeUtilisateur(payload.data);
    },
    { method: 'POST' },
  );
  if (!result) throw new Error('Aucun utilisateur reçu après déblocage.');
  return result;
}

export async function reinitialiserMotDePasseApi(
  userId: number,
  motDePasseDirectrice: string,
): Promise<string> {
  const result = await apiRequest(
    '/auth/reset-password',
    (payload) => {
      if (!isRecord(payload) || typeof payload.motDePasseTemporaire !== 'string') {
        throw new Error('Réponse de réinitialisation invalide.');
      }
      return payload.motDePasseTemporaire;
    },
    {
      method: 'POST',
      body: JSON.stringify({ userId, administratorPassword: motDePasseDirectrice }),
    },
  );
  if (!result) throw new Error('Aucun mot de passe temporaire reçu.');
  return result;
}
