import type { DroitFonction, NiveauDroit, Role } from '@/types';

export interface ModuleAcces {
  fonction: string;
  label: string;
}

export const MODULES_ACCES: ModuleAcces[] = [
  { fonction: 'DASHBOARD', label: 'Tableau de bord' },
  { fonction: 'PROPRIETAIRES', label: 'Propriétaires' },
  { fonction: 'LOGEMENTS', label: 'Propriétés et logements' },
  { fonction: 'LOCATAIRES', label: 'Locataires' },
  { fonction: 'PAIEMENTS', label: 'Loyers et quittances' },
  { fonction: 'VERSEMENTS', label: 'Versements' },
  { fonction: 'TRAVAUX', label: 'Travaux' },
  { fonction: 'IMPAYES', label: 'Impayés' },
  { fonction: 'VACANTS', label: 'Vacants' },
  { fonction: 'RAPPORTS', label: 'Rapports' },
  { fonction: 'ADMINISTRATION', label: 'Administration' },
  { fonction: 'PARAMETRES', label: 'Paramètres' },
];

export const NIVEAUX_DROIT: { value: NiveauDroit; label: string }[] = [
  { value: 'AUCUN', label: 'Aucun' },
  { value: 'LECTURE', label: 'Lecture' },
  { value: 'MODIFICATION', label: 'Modification' },
];

const FONCTIONS_MODULES = new Set(MODULES_ACCES.map((module) => module.fonction));

export function droitsDepuisRole(role: Role): DroitFonction[] {
  return MODULES_ACCES.map((module) => ({
    fonction: module.fonction,
    niveau: role.droits.find((droit) => droit.fonction === module.fonction)?.niveau ?? 'AUCUN',
  }));
}

export function fusionnerDroitsAvecRole(
  role: Role,
  droitsPersonnalises: DroitFonction[]
): DroitFonction[] {
  const droitsHorsMatrice = role.droits.filter(
    (droit) => !FONCTIONS_MODULES.has(droit.fonction)
  );
  return [...droitsHorsMatrice, ...droitsPersonnalises];
}

export function getDroitsEffectifs(user: {
  role: Role;
  droitsPersonnalises?: DroitFonction[];
}): DroitFonction[] {
  if (!user.droitsPersonnalises || user.droitsPersonnalises.length === 0) {
    return user.role.droits;
  }
  return fusionnerDroitsAvecRole(user.role, user.droitsPersonnalises);
}

export function getNiveauDroit(
  user: { role: Role; droitsPersonnalises?: DroitFonction[] },
  fonction: string
): NiveauDroit {
  return getDroitsEffectifs(user).find((droit) => droit.fonction === fonction)?.niveau ?? 'AUCUN';
}
