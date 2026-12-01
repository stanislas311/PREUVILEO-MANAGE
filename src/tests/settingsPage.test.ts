import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import {
  getSettingsSections,
  type SettingsSectionId,
} from '@/pages/settings/settingsSections';
import { ConfirmationProvider } from '@/components/ui/ConfirmationProvider';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import { SEED_USERS } from '@/data/seedData';
import { verifierDroit } from '@/utils/permissions';

function renderSettingsMarkup(initialSection?: SettingsSectionId | null) {
  return renderToStaticMarkup(
    React.createElement(
      ConfirmationProvider,
      null,
      React.createElement(SettingsPage, { initialSection })
    )
  );
}

describe('Tâche 5 — Page Paramètres (liste des 6 sections & persistance)', () => {
  it('n’affiche que la liste des six sections à l’ouverture avec icône, titre et résumé', () => {
    const html = renderSettingsMarkup();

    const expectedTitles = [
      'Identité de l&#x27;agence',
      'Numérotation des quittances',
      'Règles de gestion locative',
      'Apparence',
      'Poste hôte et sécurité',
      'Sauvegarde et restauration',
    ];

    for (const title of expectedTitles) {
      expect(html).toContain(title);
    }

    // Les 6 boutons de section sont bien présents dans la liste
    expect(html.match(/data-settings-section="/g)).toHaveLength(6);
    expect(html).toContain('aria-label="Catégories de paramètres"');

    // Les résumés des valeurs actuelles sont affichés
    expect(html).toContain('RAMIA GROUP SARLU · Bonoua · +225 07 58 87 46 96');
    expect(html).toContain('Prochain numéro : 0004522');
    expect(html).toContain('Commission 10 % · Limite le 10 · Tolérance 30 j');

    // Aucun formulaire ni bouton d'enregistrement ni retour n'est rendu à l'ouverture
    expect(html).not.toContain('Retour aux paramètres');
    expect(html).not.toContain('Nom de l’agence');
    expect(html).not.toContain('Prochain numéro à attribuer');
    expect(html).not.toContain('Taux de commission agence');
    expect(html).not.toContain('Délai d&#x27;inactivité');
    expect(html).not.toContain('Sauvegarder (JSON)');
    expect(html).not.toContain('>Enregistrer<');
  });

  it('ouvre chaque section seule avec « Retour aux paramètres », fil d’Ariane et ses boutons', () => {
    const cases: {
      id: SettingsSectionId;
      titleHtml: string;
      expectedContent: string[];
      forbiddenContent: string[];
    }[] = [
      {
        id: 'identite',
        titleHtml: 'Identité de l&#x27;agence',
        expectedContent: ['Nom de l’agence', 'RCCM', 'Enregistrer'],
        forbiddenContent: [
          'Taux de commission agence',
          'Sauvegarder (JSON)',
          'Délai d&#x27;inactivité',
        ],
      },
      {
        id: 'numerotation',
        titleHtml: 'Numérotation des quittances',
        expectedContent: ['Prochain numéro à attribuer (7 chiffres)', '0004522', 'Enregistrer'],
        forbiddenContent: ['Nom de l’agence', 'Taux de commission agence', 'Sauvegarder (JSON)'],
      },
      {
        id: 'regles',
        titleHtml: 'Règles de gestion locative',
        expectedContent: [
          'Taux de commission agence (%)',
          'Clôturer le mois',
          'Enregistrer',
        ],
        forbiddenContent: ['Nom de l’agence', 'Prochain numéro à attribuer', 'Sauvegarder (JSON)'],
      },
      {
        id: 'apparence',
        titleHtml: 'Apparence',
        expectedContent: ['Thème d&#x27;affichage', 'Clair', 'Sombre', 'Système', 'Enregistrer'],
        forbiddenContent: ['Nom de l’agence', 'Taux de commission agence', 'Sauvegarder (JSON)'],
      },
      {
        id: 'securite',
        titleHtml: 'Poste hôte et sécurité',
        expectedContent: [
          'Délai d&#x27;inactivité (min)',
          'Verrouiller la session',
          'Enregistrer',
        ],
        forbiddenContent: ['Nom de l’agence', 'Taux de commission agence', 'Sauvegarder (JSON)'],
      },
      {
        id: 'sauvegarde',
        titleHtml: 'Sauvegarde et restauration',
        expectedContent: [
          'Sauvegarder (JSON)',
          'Restaurer',
          'Réinitialiser les données démo',
        ],
        forbiddenContent: [
          'Nom de l’agence',
          'Taux de commission agence',
          'Prochain numéro à attribuer',
        ],
      },
    ];

    for (const item of cases) {
      const html = renderSettingsMarkup(item.id);
      expect(html).toContain('Retour aux paramètres');
      expect(html).toContain('aria-label="Fil d&#x27;Ariane"');
      expect(html).toContain(item.titleHtml);
      expect(html).not.toContain('aria-label="Catégories de paramètres"');

      for (const expected of item.expectedContent) {
        expect(html).toContain(expected);
      }
      for (const forbidden of item.forbiddenContent) {
        expect(html).not.toContain(forbidden);
      }
    }
  });

  describe('Persistance des réglages et résumés', () => {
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

    it('persiste les réglages modifiés après rechargement du store et met à jour les résumés', async () => {
      const mod1 = await import('@/store/useAppStore');
      let capturedUpdateConfig: ((partial: Partial<typeof DEFAULT_CONFIG>) => void) | undefined;

      function Harness() {
        const store = mod1.useAppStore();
        capturedUpdateConfig = store.updateConfig;
        return null;
      }
      renderToStaticMarkup(React.createElement(Harness));

      expect(capturedUpdateConfig).toBeDefined();
      capturedUpdateConfig!({
        nomAgence: 'RAMIA IMMO CI',
        localite: 'Abidjan',
        prochainNumeroQuittance: 5120,
        tauxGestionDefaut: 12,
        toleranceRetardJours: 45,
        penaliteRetardActive: true,
        penaliteTauxPourcent: 5,
        theme: 'dark',
        dureeInactiviteMinutes: 30,
      });

      const persistedRaw = globalThis.localStorage.getItem('preuvileo_state_v4');
      expect(persistedRaw).toBeTruthy();

      // Simule un rechargement complet de l'application
      vi.resetModules();
      const mod2 = await import('@/store/useAppStore');
      let reloadedConfig = DEFAULT_CONFIG;

      function ReloadedHarness() {
        const store = mod2.useAppStore();
        reloadedConfig = store.state.config;
        return null;
      }
      renderToStaticMarkup(React.createElement(ReloadedHarness));

      expect(reloadedConfig.nomAgence).toBe('RAMIA IMMO CI');
      expect(reloadedConfig.localite).toBe('Abidjan');
      expect(reloadedConfig.prochainNumeroQuittance).toBe(5120);
      expect(reloadedConfig.tauxGestionDefaut).toBe(12);
      expect(reloadedConfig.toleranceRetardJours).toBe(45);
      expect(reloadedConfig.penaliteRetardActive).toBe(true);
      expect(reloadedConfig.theme).toBe('dark');
      expect(reloadedConfig.dureeInactiviteMinutes).toBe(30);

      const summaries = getSettingsSections(reloadedConfig);
      expect(summaries.find((s) => s.id === 'identite')?.summary).toContain('RAMIA IMMO CI');
      expect(summaries.find((s) => s.id === 'numerotation')?.summary).toContain('0005120');
      expect(summaries.find((s) => s.id === 'regles')?.summary).toContain('Commission 12 %');
      expect(summaries.find((s) => s.id === 'apparence')?.summary).toBe('Thème : Sombre');
      expect(summaries.find((s) => s.id === 'securite')?.summary).toContain('Inactivité 30 min');
    });
  });

  it('préserve les droits existants d’accès et de modification des paramètres', () => {
    const directrice = SEED_USERS.find((u) => u.role.nom === 'Administrateur')!;
    const gestionnaire = SEED_USERS.find((u) => u.role.nom === 'Gestionnaire')!;
    const agent = SEED_USERS.find((u) => u.role.nom === 'Agent')!;

    expect(verifierDroit(directrice, 'ADMINISTRATION', 'MODIFICATION')).toBe(true);
    expect(verifierDroit(directrice, 'SAUVEGARDES', 'MODIFICATION')).toBe(true);
    expect(verifierDroit(gestionnaire, 'ADMINISTRATION', 'LECTURE')).toBe(false);
    expect(verifierDroit(gestionnaire, 'SAUVEGARDES', 'MODIFICATION')).toBe(false);
    expect(verifierDroit(agent, 'ADMINISTRATION', 'LECTURE')).toBe(false);
  });
});
