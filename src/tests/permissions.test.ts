import { describe, expect, it } from 'vitest';
import { SEED_USERS } from '@/data/seedData';
import { droitsDepuisRole } from '@/config/accessModules';
import { verifierDroit } from '@/utils/permissions';

describe('Droits du rôle Agent', () => {
  it('autorise les modifications Vacants et refuse toutes les autres fonctions métier', () => {
    const agent = SEED_USERS.find((user) => user.role.nom === 'Agent')!;
    const businessFunctions = [
      'PROPRIETAIRES',
      'LOGEMENTS',
      'LOCATAIRES',
      'PAIEMENTS',
      'VERSEMENTS',
      'TRAVAUX',
      'IMPAYES',
      'ADMINISTRATION',
      'RAPPORTS',
      'JOURNAL',
      'SAUVEGARDES',
    ];

    expect(verifierDroit(agent, 'VACANTS', 'LECTURE')).toBe(true);
    expect(verifierDroit(agent, 'VACANTS', 'MODIFICATION')).toBe(true);
    for (const functionName of businessFunctions) {
      expect(verifierDroit(agent, functionName, 'LECTURE'), functionName).toBe(false);
      expect(verifierDroit(agent, functionName, 'MODIFICATION'), functionName).toBe(false);
    }
  });

  it('refuse les actions d’un compte Agent désactivé ou bloqué', () => {
    const agent = SEED_USERS.find((user) => user.role.nom === 'Agent')!;
    expect(verifierDroit({ ...agent, actif: false }, 'VACANTS', 'LECTURE')).toBe(false);
    expect(verifierDroit({ ...agent, bloque: true }, 'VACANTS', 'MODIFICATION')).toBe(false);
  });

  it('réserve Administration à la directrice même avec un droit personnalisé', () => {
    const gestionnaire = SEED_USERS.find((user) => user.role.nom === 'Gestionnaire')!;
    const directrice = SEED_USERS.find((user) => user.role.protege)!;
    const avecAdministration = {
      ...gestionnaire,
      droitsPersonnalises: [
        ...droitsDepuisRole(gestionnaire.role).filter((droit) => droit.fonction !== 'ADMINISTRATION'),
        { fonction: 'ADMINISTRATION', niveau: 'MODIFICATION' as const },
      ],
    };

    expect(verifierDroit(avecAdministration, 'ADMINISTRATION', 'LECTURE')).toBe(false);
    expect(verifierDroit(avecAdministration, 'ADMINISTRATION', 'MODIFICATION')).toBe(false);
    expect(verifierDroit(directrice, 'ADMINISTRATION', 'MODIFICATION')).toBe(true);
  });
});
