import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { verifierDroit } from '@/utils/permissions';
import { SEED_USERS } from '@/data/seedData';

describe('Paramètres API', () => {
  it('n’affiche pas de paramètres locaux ou de démonstration non chargés depuis l’API', () => {
    const markup = renderToStaticMarkup(React.createElement(SettingsPage));
    expect(markup).toContain('Paramètres indisponibles');
    expect(markup).toContain('ne sont pas encore disponibles');
    expect(markup).not.toContain('RAMIA GROUP');
    expect(markup).not.toContain('0004522');
    expect(markup).not.toContain('Réinitialiser les données démo');
  });

  it('conserve les contrôles de droits existants sur les paramètres', () => {
    const directrice = SEED_USERS.find((user) => user.role.nom === 'Administrateur')!;
    const gestionnaire = SEED_USERS.find((user) => user.role.nom === 'Gestionnaire')!;
    const agent = SEED_USERS.find((user) => user.role.nom === 'Agent')!;

    expect(verifierDroit(directrice, 'PARAMETRES', 'MODIFICATION')).toBe(true);
    expect(verifierDroit(gestionnaire, 'PARAMETRES', 'LECTURE')).toBe(true);
    expect(verifierDroit(gestionnaire, 'PARAMETRES', 'MODIFICATION')).toBe(false);
    expect(verifierDroit(agent, 'PARAMETRES', 'LECTURE')).toBe(false);
  });
});
