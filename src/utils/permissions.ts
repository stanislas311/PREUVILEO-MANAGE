import { Utilisateur, NiveauDroit } from '@/types';

/**
 * Vérifie si un utilisateur possède un niveau de droit requis sur une fonction
 */
export function verifierDroit(
  utilisateur: Utilisateur | null | undefined,
  fonction: string,
  niveauRequis: NiveauDroit
): boolean {
  if (!utilisateur || !utilisateur.actif || utilisateur.bloque) {
    return false;
  }

  // L'administrateur (Directrice) a tous les droits
  if (utilisateur.role.nom === 'Administrateur' || utilisateur.role.protege) {
    return true;
  }

  const droit = utilisateur.role.droits.find((d) => d.fonction === fonction);
  if (!droit || droit.niveau === 'AUCUN') {
    return false;
  }

  if (niveauRequis === 'LECTURE') {
    return droit.niveau === 'LECTURE' || droit.niveau === 'MODIFICATION';
  }

  if (niveauRequis === 'MODIFICATION') {
    return droit.niveau === 'MODIFICATION';
  }

  return false;
}

/**
 * Vérifie si une propriété est dans le périmètre autorisé de l'utilisateur
 */
export function estProprieteAutorisee(
  utilisateur: Utilisateur | null | undefined,
  proprieteId: number
): boolean {
  if (!utilisateur) return false;
  if (utilisateur.role.nom === 'Administrateur' || utilisateur.role.protege) {
    return true;
  }
  if (!utilisateur.proprietesAutorisees || utilisateur.proprietesAutorisees.length === 0) {
    return true; // Si aucune restriction spécifiée, accès général
  }
  return utilisateur.proprietesAutorisees.includes(proprieteId);
}
