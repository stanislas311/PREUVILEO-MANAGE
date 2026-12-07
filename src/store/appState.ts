import { DEFAULT_CONFIG, normalizeTheme } from '../config/appConfig';
import type { AppState } from './appStateTypes';

export const STORAGE_KEY = 'preuvileo_state_v4';
export const PREFERENCES_KEY = 'preuvileo_preferences_v1';

function readThemePreference(): AppState['config']['theme'] {
  if (typeof window === 'undefined') return 'system';

  try {
    const stored = window.localStorage.getItem(PREFERENCES_KEY);
    if (!stored) return 'system';
    const preferences = JSON.parse(stored) as { theme?: unknown };
    return normalizeTheme(typeof preferences.theme === 'string' ? preferences.theme : undefined);
  } catch (error) {
    console.error('Impossible de lire les préférences locales.', error);
    return 'system';
  }
}

export function getInitialState(): AppState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Impossible de supprimer les anciennes données métier locales.', error);
    }
  }

  return createDefaultState(readThemePreference());
}

export function createDefaultState(theme = 'system' as AppState['config']['theme']): AppState {
  return {
    config: { ...DEFAULT_CONFIG, theme },
    currentUser: null,
    isLocked: false,
    activeScreen: 'dashboard',
    proprietaires: [],
    mandats: [],
    proprietes: [],
    logements: [],
    locataires: [],
    baux: [],
    echeances: [],
    paiements: [],
    quittances: [],
    affectations: [],
    avances: [],
    cautions: [],
    fraisEntrees: [],
    versements: [],
    travaux: [],
    moisClotures: [],
    utilisateurs: [],
    roles: [],
    journal: [],
    dossiersImpayes: [],
    etapesImpayes: [],
    importBatches: [],
    candidats: [],
    encaissementsVisites: [],
  };
}
