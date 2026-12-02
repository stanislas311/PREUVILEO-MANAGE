import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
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
import { construireDocumentSauvegarde } from '@/services/backupService';

describe('Tâche 8 — Mots de passe hachés (PBKDF2), réinitialisation & accès par utilisateur', () => {
  describe('(a) Aucun mot de passe en clair stocké', () => {
    it('les comptes de démonstration SEED_USERS utilisent exclusivement des hachages PBKDF2', async () => {
      for (const user of SEED_USERS) {
        expect(estMotDePasseHache(user.motDePasse)).toBe(true);
        expect(user.motDePasse).toMatch(/^pbkdf2_sha256\$120000\$/);
      }
      expect(await verifierMotDePasse('direction2026', SEED_USERS[0].motDePasse)).toBe(true);
      expect(await verifierMotDePasse('gestion2026', SEED_USERS[1].motDePasse)).toBe(true);
      expect(await verifierMotDePasse('bonoua2026', SEED_USERS[2].motDePasse)).toBe(true);
      expect(await verifierMotDePasse('mauvais', SEED_USERS[0].motDePasse)).toBe(false);
    });

    it('le code applicatif (src/) ne stocke aucun mot de passe de démonstration en clair', () => {
      const loginSource = fs.readFileSync(
        path.resolve(__dirname, '../pages/auth/LoginPage.tsx'),
        'utf-8'
      );
      const seedSource = fs.readFileSync(
        path.resolve(__dirname, '../data/seedData.ts'),
        'utf-8'
      );

      for (const plain of ['direction2026', 'gestion2026', 'bonoua2026']) {
        expect(loginSource).not.toContain(plain);
        expect(seedSource).not.toContain(plain);
      }
    });

    it('hasherMotDePasse utilise un sel aléatoire PBKDF2 et valide uniquement le bon secret', async () => {
      const h1 = await hasherMotDePasse('SecretTest2026!', 10_000);
      const h2 = await hasherMotDePasse('SecretTest2026!', 10_000);
      expect(h1).not.toBe(h2);
      expect(estMotDePasseHache(h1)).toBe(true);
      expect(await verifierMotDePasse('SecretTest2026!', h1)).toBe(true);
      expect(await verifierMotDePasse('SecretTest2026!', h2)).toBe(true);
      expect(await verifierMotDePasse('AutreSecret2026!', h1)).toBe(false);
    });
  });

  describe('(b) Mot de passe temporaire : ressaisie directrice, hachage et changement obligatoire', () => {
    const storeMap = new Map<string, string>();
    const originalWindow = globalThis.window;
    const originalLocalStorage = globalThis.localStorage;

    beforeEach(() => {
      storeMap.clear();
      const mockStorage = {
        getItem: (key: string) => storeMap.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storeMap.set(key, value);
        },
        removeItem: (key: string) => {
          storeMap.delete(key);
        },
        clear: () => {
          storeMap.clear();
        },
        key: (index: number) => Array.from(storeMap.keys())[index] ?? null,
        get length() {
          return storeMap.size;
        },
      } as Storage;

      (globalThis as Record<string, unknown>).window = {};
      (globalThis as Record<string, unknown>).localStorage = mockStorage;
      vi.resetModules();
    });

    afterEach(() => {
      (globalThis as Record<string, unknown>).window = originalWindow;
      (globalThis as Record<string, unknown>).localStorage = originalLocalStorage;
      vi.resetModules();
    });

    it('exige la ressaisie du mot de passe directrice pour créer un utilisateur ou réinitialiser un accès, puis force le changement', async () => {
      const mod = await import('@/store/useAppStore');
      let storeApi!: ReturnType<typeof mod.useAppStore>;
      function Harness() {
        storeApi = mod.useAppStore();
        return null;
      }
      renderToStaticMarkup(React.createElement(Harness));

      // Connexion en tant que directrice
      const loginDir = await storeApi.login('direction.demo', 'direction2026');
      expect(loginDir.success).toBe(true);

      // verifierMotDePasseDirectrice refuse un mot de passe vide ou erroné
      expect((await storeApi.verifierMotDePasseDirectrice('')).ok).toBe(false);
      expect((await storeApi.verifierMotDePasseDirectrice('faux')).ok).toBe(false);
      expect((await storeApi.verifierMotDePasseDirectrice('direction2026')).ok).toBe(true);

      const gestRole = SEED_ROLES.find((r) => r.nom === 'Gestionnaire')!;
      const droitsGest = droitsDepuisRole(gestRole);

      // 1. Création refusée sans le bon mot de passe directrice
      const badCreate = await storeApi.addUser(
        {
          identifiant: 'p.koffi',
          nom: 'KOFFI',
          prenom: 'Patrick',
          role: gestRole,
          droitsPersonnalises: droitsGest,
        },
        'mauvais-mdp'
      );
      expect(badCreate.success).toBe(false);

      // 2. Création réussie avec le vrai mot de passe directrice : mot de passe temporaire haché en base
      const goodCreate = await storeApi.addUser(
        {
          identifiant: 'p.koffi',
          nom: 'KOFFI',
          prenom: 'Patrick',
          role: gestRole,
          droitsPersonnalises: droitsGest,
        },
        'direction2026'
      );
      expect(goodCreate.success).toBe(true);
      if (!goodCreate.success) return;

      const tempPwd = goodCreate.motDePasseTemporaire;
      expect(tempPwd.length).toBeGreaterThanOrEqual(12);
      expect(goodCreate.user.doitChangerMotDePasse).toBe(true);
      expect(estMotDePasseHache(goodCreate.user.motDePasse)).toBe(true);
      expect(goodCreate.user.motDePasse).not.toContain(tempPwd);

      // Aucun mot de passe en clair dans localStorage ni dans la sauvegarde JSON
      const rawStorage = globalThis.localStorage.getItem('preuvileo_state_v4') || '';
      expect(rawStorage).not.toContain(tempPwd);
      expect(rawStorage).not.toContain('direction2026');

      const backupJson = construireDocumentSauvegarde(storeApi.state, []);
      expect(backupJson).not.toContain(tempPwd);
      expect(backupJson).not.toContain('direction2026');

      // 3. Réinitialisation exigée par la directrice : refusée sur mauvais mot de passe
      const badReset = await storeApi.reinitialiserMotDePasse(
        goodCreate.user.id,
        'faux-mdp'
      );
      expect(badReset.success).toBe(false);

      const goodReset = await storeApi.reinitialiserMotDePasse(
        goodCreate.user.id,
        'direction2026'
      );
      expect(goodReset.success).toBe(true);
      if (!goodReset.success) return;
      const newTempPwd = goodReset.motDePasseTemporaire;
      expect(newTempPwd).not.toBe(tempPwd);

      // 4. Connexion avec le mot de passe temporaire -> doitChangerMotDePasse === true
      storeApi.logout();
      const loginTemp = await storeApi.login('p.koffi', newTempPwd);
      expect(loginTemp).toEqual({ success: true, doitChangerMotDePasse: true });

      // Un utilisateur non-directrice ne peut pas réinitialiser le mot de passe de quelqu'un
      const forbiddenReset = await storeApi.reinitialiserMotDePasse(1, newTempPwd);
      expect(forbiddenReset.success).toBe(false);

      // 5. L'utilisateur change son mot de passe
      const changeRes = await storeApi.changerMotDePasse(
        goodCreate.user.id,
        newTempPwd,
        'NouveauPass2026'
      );
      expect(changeRes.success).toBe(true);

      // Ancien mot de passe temporaire rejeté, nouveau mot de passe accepté sans changement forcé
      storeApi.logout();
      expect((await storeApi.login('p.koffi', newTempPwd)).success).toBe(false);
      expect(await storeApi.login('p.koffi', 'NouveauPass2026')).toEqual({
        success: true,
        doitChangerMotDePasse: false,
      });
    });

    it('migre automatiquement les anciens mots de passe en clair vers PBKDF2', async () => {
      // Simule un ancien localStorage contenant un mot de passe en clair
      globalThis.localStorage.setItem(
        'preuvileo_state_v4',
        JSON.stringify({
          utilisateurs: SEED_USERS.map((u, idx) =>
            idx === 1 ? { ...u, motDePasse: 'AncienEnClair2025' } : u
          ),
        })
      );

      const mod = await import('@/store/useAppStore');
      let storeApi!: ReturnType<typeof mod.useAppStore>;
      function Harness() {
        storeApi = mod.useAppStore();
        return null;
      }
      renderToStaticMarkup(React.createElement(Harness));

      // Dès le chargement initial, aucun mot de passe en clair n'est laissé dans localStorage
      const afterLoad = globalThis.localStorage.getItem('preuvileo_state_v4') || '';
      expect(afterLoad).not.toContain('AncienEnClair2025');

      // La connexion fonctionne avec l'ancien mot de passe migré en PBKDF2
      const loginRes = await storeApi.login('gestionnaire.demo', 'AncienEnClair2025');
      expect(loginRes.success).toBe(true);
      const migratedUser = storeApi.state.utilisateurs.find((u) => u.id === 2)!;
      expect(estMotDePasseHache(migratedUser.motDePasse)).toBe(true);
    });

    it('connecte le mode démonstration sans stocker de mot de passe en clair et redirige selon les droits', async () => {
      const mod = await import('@/store/useAppStore');
      let storeApi!: ReturnType<typeof mod.useAppStore>;
      function Harness() {
        storeApi = mod.useAppStore();
        return null;
      }
      renderToStaticMarkup(React.createElement(Harness));

      const res = await storeApi.loginDemo('agent');
      expect(res.success).toBe(true);
      expect(storeApi.state.currentUser?.identifiant).toBe('agent.bonoua');
      expect(storeApi.state.activeScreen).toBe('vacancies');
    });

    it('protège le compte de la directrice contre la désactivation, le blocage, la rétrogradation et la restriction', async () => {
      const mod = await import('@/store/useAppStore');
      let storeApi!: ReturnType<typeof mod.useAppStore>;
      function Harness() {
        storeApi = mod.useAppStore();
        return null;
      }
      renderToStaticMarkup(React.createElement(Harness));

      await storeApi.login('direction.demo', 'direction2026');
      const gestRole = SEED_ROLES.find((r) => r.nom === 'Gestionnaire')!;
      const adminRole = SEED_ROLES.find((r) => r.nom === 'Administrateur')!;

      expect(() => storeApi.updateUser(1, { actif: false })).toThrow();
      expect(() => storeApi.updateUser(1, { bloque: true })).toThrow();
      expect(() => storeApi.updateUserPropertiesScope(1, [1])).toThrow();
      expect(() => storeApi.updateUser(2, { role: adminRole })).toThrow();

      // Une tentative de modification de rôle/droits sur le compte directrice est ignorée
      storeApi.updateUser(1, {
        role: gestRole,
        droitsPersonnalises: [{ fonction: 'ADMINISTRATION', niveau: 'AUCUN' }],
      });
      const directrice = storeApi.state.utilisateurs.find((u) => u.id === 1)!;
      expect(directrice.role.protege).toBe(true);
      expect(verifierDroit(directrice, 'ADMINISTRATION', 'MODIFICATION')).toBe(true);
      expect(verifierDroit(directrice, 'PARAMETRES', 'MODIFICATION')).toBe(true);

      // addUser refuse de créer un second Administrateur
      const createAdmin = await storeApi.addUser(
        {
          identifiant: 'admin2',
          nom: 'Admin',
          prenom: 'Test',
          role: adminRole,
        },
        'direction2026'
      );
      expect(createAdmin.success).toBe(false);
    });

    it('valide les règles de robustesse lors du changement de mot de passe', () => {
      expect(validerNouveauMotDePasse('abc12', 'old')).toBeTruthy();
      expect(validerNouveauMotDePasse('abcdefgh', 'old')).toBeTruthy();
      expect(validerNouveauMotDePasse('MemeMot2026', 'MemeMot2026')).toBeTruthy();
      expect(validerNouveauMotDePasse('SolidePass2026', 'TempPass2026')).toBeNull();
      expect(genererMotDePasseTemporaire().length).toBe(14);
    });
  });

  describe('(c) Matrice des accès par utilisateur & protection de la directrice', () => {
    it('couvre les 12 modules et 3 niveaux, et respecte toute modification de droits par utilisateur', () => {
      expect(MODULES_ACCES.map((m) => m.fonction)).toEqual([
        'DASHBOARD',
        'PROPRIETAIRES',
        'LOGEMENTS',
        'LOCATAIRES',
        'PAIEMENTS',
        'VERSEMENTS',
        'TRAVAUX',
        'IMPAYES',
        'VACANTS',
        'RAPPORTS',
        'ADMINISTRATION',
        'PARAMETRES',
      ]);
      expect(NIVEAUX_DROIT.map((n) => n.value)).toEqual(['AUCUN', 'LECTURE', 'MODIFICATION']);

      const gest = SEED_USERS.find((u) => u.role.nom === 'Gestionnaire')!;
      // Par défaut : VERSEMENTS = LECTURE, PARAMETRES = AUCUN
      expect(verifierDroit(gest, 'VERSEMENTS', 'LECTURE')).toBe(true);
      expect(verifierDroit(gest, 'VERSEMENTS', 'MODIFICATION')).toBe(false);
      expect(verifierDroit(gest, 'PARAMETRES', 'LECTURE')).toBe(false);

      // On personnalise l'accès pour cet utilisateur uniquement
      const customUser = {
        ...gest,
        droitsPersonnalises: fusionnerDroitsAvecRole(gest.role, [
          ...droitsDepuisRole(gest.role).filter(
            (d) =>
              d.fonction !== 'DASHBOARD' &&
              d.fonction !== 'VERSEMENTS' &&
              d.fonction !== 'PARAMETRES'
          ),
          { fonction: 'DASHBOARD', niveau: 'AUCUN' as const },
          { fonction: 'VERSEMENTS', niveau: 'MODIFICATION' as const },
          { fonction: 'PARAMETRES', niveau: 'LECTURE' as const },
        ]),
      };

      expect(getDroitsEffectifs(customUser).length).toBeGreaterThanOrEqual(12);
      expect(verifierDroit(customUser, 'DASHBOARD', 'LECTURE')).toBe(false);
      expect(verifierDroit(customUser, 'VERSEMENTS', 'MODIFICATION')).toBe(true);
      expect(verifierDroit(customUser, 'PARAMETRES', 'LECTURE')).toBe(true);
      expect(verifierDroit(customUser, 'PARAMETRES', 'MODIFICATION')).toBe(false);
      // Le rôle de base n'a pas été altéré pour les autres comptes
      expect(verifierDroit(gest, 'DASHBOARD', 'LECTURE')).toBe(true);
    });
  });
});
