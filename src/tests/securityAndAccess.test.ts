import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_ROLES, SEED_USERS } from '@/data/seedData';
import {
  estMotDePasseHache,
  genererMotDePasseTemporaire,
  hasherMotDePasse,
  validerNouveauMotDePasse,
  verifierMotDePasse,
} from '@/services/passwordService';
import {
  MODULES_ACCES,
  NIVEAUX_DROIT,
  droitsDepuisRole,
  fusionnerDroitsAvecRole,
  getDroitsEffectifs,
} from '@/config/accessModules';
import { verifierDroit } from '@/utils/permissions';

describe('Authentification, données métier et accès', () => {
  const storeMap = new Map<string, string>();
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  const storage = {
    getItem: (key: string) => storeMap.get(key) ?? null,
    setItem: (key: string, value: string) => storeMap.set(key, value),
    removeItem: (key: string) => { storeMap.delete(key); },
    clear: () => storeMap.clear(),
    key: (index: number) => Array.from(storeMap.keys())[index] ?? null,
    get length() { return storeMap.size; },
  } as Storage;

  beforeEach(() => {
    storeMap.clear();
    vi.stubEnv('VITE_API_URL', '');
    (globalThis as Record<string, unknown>).window = { localStorage: storage };
    (globalThis as Record<string, unknown>).localStorage = storage;
    vi.resetModules();
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).window = originalWindow;
    (globalThis as Record<string, unknown>).localStorage = originalLocalStorage;
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('retire les anciennes données métier locales et démarre avec des collections vides', async () => {
    storeMap.set('preuvileo_state_v4', JSON.stringify({ proprietaires: [{ nom: 'Démo' }] }));
    storeMap.set('preuvileo_preferences_v1', JSON.stringify({ theme: 'dark' }));

    const { getInitialState } = await import('@/store/appState');
    const state = getInitialState();

    expect(storeMap.has('preuvileo_state_v4')).toBe(false);
    expect(storeMap.get('preuvileo_preferences_v1')).toBe('{"theme":"dark"}');
    expect(state.config.theme).toBe('dark');
    expect(state.proprietaires).toEqual([]);
    expect(state.proprietes).toEqual([]);
    expect(state.locataires).toEqual([]);
    expect(state.baux).toEqual([]);
    expect(state.paiements).toEqual([]);
    expect(state.utilisateurs).toEqual([]);
  });

  it('refuse la connexion locale et ne persiste que la préférence de thème', async () => {
    const mod = await import('@/store/useAppStore');
    let storeApi!: ReturnType<typeof mod.useAppStore>;
    function Harness() {
      storeApi = mod.useAppStore();
      return null;
    }
    renderToStaticMarkup(React.createElement(Harness));

    const login = await storeApi.login('direction.demo', 'anything');
    expect(login.success).toBe(false);
    expect(login.message).toContain('Connexion au service impossible');
    expect(storeApi.state.currentUser).toBeNull();
    expect(storeApi.state.proprietaires).toEqual([]);
    expect(storeApi.state.utilisateurs).toEqual([]);

    storeApi.updateConfig({ theme: 'dark', nomAgence: 'Valeur locale ignorée' });
    expect(storeMap.has('preuvileo_state_v4')).toBe(false);
    expect(JSON.parse(storeMap.get('preuvileo_preferences_v1') || '{}')).toEqual({ theme: 'dark' });
    expect(storeApi.state.config.nomAgence).toBe('');
  });

  it('ne fournit aucun compte de démonstration dans l’interface de connexion ou l’état initial', () => {
    const loginSource = fs.readFileSync(
      path.resolve(__dirname, '../pages/auth/LoginPage.tsx'),
      'utf-8'
    );
    const appStateSource = fs.readFileSync(
      path.resolve(__dirname, '../store/appState.ts'),
      'utf-8'
    );
    expect(loginSource).not.toContain('direction.demo');
    expect(loginSource).not.toContain('Mode démonstration');
    expect(appStateSource).not.toContain('seedData');
    expect(appStateSource).not.toContain('SEED_USERS');
  });

  it('conserve les hachages de fixture et les règles de robustesse des mots de passe', async () => {
    for (const user of SEED_USERS) {
      expect(estMotDePasseHache(user.motDePasse)).toBe(true);
    }
    const hash = await hasherMotDePasse('SecretTest2026!', 10_000);
    expect(await verifierMotDePasse('SecretTest2026!', hash)).toBe(true);
    expect(await verifierMotDePasse('AutreSecret2026!', hash)).toBe(false);
    expect(validerNouveauMotDePasse('SolidePass2026', 'TempPass2026')).toBeNull();
    expect(genererMotDePasseTemporaire()).toHaveLength(14);
  });

  it('respecte la matrice des droits par module et niveau', () => {
    expect(MODULES_ACCES.map((module) => module.fonction)).toEqual([
      'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
      'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
      'ADMINISTRATION', 'PARAMETRES',
    ]);
    expect(NIVEAUX_DROIT.map((niveau) => niveau.value)).toEqual(['AUCUN', 'LECTURE', 'MODIFICATION']);

    const gestionnaire = SEED_USERS.find((user) => user.role.nom === 'Gestionnaire')!;
    expect(verifierDroit(gestionnaire, 'VERSEMENTS', 'LECTURE')).toBe(true);
    expect(verifierDroit(gestionnaire, 'VERSEMENTS', 'MODIFICATION')).toBe(false);

    const customUser = {
      ...gestionnaire,
      droitsPersonnalises: fusionnerDroitsAvecRole(gestionnaire.role, [
        ...droitsDepuisRole(gestionnaire.role).filter((item) => item.fonction !== 'VERSEMENTS'),
        { fonction: 'VERSEMENTS', niveau: 'MODIFICATION' as const },
      ]),
    };
    expect(getDroitsEffectifs(customUser).length).toBeGreaterThanOrEqual(12);
    expect(verifierDroit(customUser, 'VERSEMENTS', 'MODIFICATION')).toBe(true);
    expect(SEED_ROLES.length).toBeGreaterThan(0);
  });
});
