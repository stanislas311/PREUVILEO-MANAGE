import { useState, useEffect } from 'react';
import type { JournalOperation } from '@/types';
import { getInitialState, PREFERENCES_KEY } from './appState';
import type { AppState } from './appStateTypes';
import type { StoreContext } from './storeContext';
import { createAuthActions } from './actions/authActions';
import { createReferenceActions } from './actions/referenceActions';
import { createPropertyActions } from './actions/propertyActions';
import { createLifecycleActions } from './actions/lifecycleActions';
import { createPaymentActions } from './actions/paymentActions';
import { createAccountingActions } from './actions/accountingActions';
import { createArrearsActions } from './actions/arrearsActions';
import { createImportActions } from './actions/importActions';
import { createVacancyActions } from './actions/vacancyActions';
import { createSettingsActions } from './actions/settingsActions';
import { isApiConfigured } from '@/api/client';

export type { AppState, MoisCloture } from './appStateTypes';

// Store singleton pour écoute réactive entre composants
let globalState = getInitialState();
if (isApiConfigured()) {
  globalState.currentUser = null;
  globalState.isLocked = false;
  globalState.activeScreen = 'login';
}
const listeners = new Set<(state: AppState) => void>();

function notify() {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify({ theme: globalState.config.theme })
      );
    }
  } catch (e) {
    console.warn('Impossible de persister les préférences locales :', e);
  }
  listeners.forEach((listener) => listener(globalState));
}

function logAction(action: string, entite: string, entiteId: number, details: string) {
  if (isApiConfigured()) return;
  const newEntry: JournalOperation = {
    id: Date.now(),
    utilisateurId: globalState.currentUser?.id || 1,
    utilisateurNom: globalState.currentUser
      ? `${globalState.currentUser.prenom} ${globalState.currentUser.nom}`
      : 'Système',
    dateHeure: new Date().toISOString(),
    action,
    entite,
    entiteId,
    details,
  };
  globalState.journal = [newEntry, ...globalState.journal];
}

const ctx: StoreContext = {
  get state() {
    return globalState;
  },
  set state(next: AppState) {
    globalState = next;
  },
  notify,
  logAction,
};

const authActions = createAuthActions(ctx);
const referenceActions = createReferenceActions(ctx);
const propertyActions = createPropertyActions(ctx);
const lifecycleActions = createLifecycleActions(ctx);
const paymentActions = createPaymentActions(ctx);
const accountingActions = createAccountingActions(ctx);
const arrearsActions = createArrearsActions(ctx);
const importActions = createImportActions(ctx);
const vacancyActions = createVacancyActions(ctx);
const settingsActions = createSettingsActions(ctx);

const chargerDonnees = async (): Promise<void> => {
  if (!isApiConfigured() || !globalState.currentUser) return;
  await Promise.allSettled([
    authActions.chargerConfig(),
    referenceActions.chargerProprietaires(),
    referenceActions.chargerMandats(),
    propertyActions.chargerProprietesEtLogements(),
    referenceActions.chargerLocataires(),
    lifecycleActions.chargerBaux(),
    paymentActions.chargerPaiements(),
    paymentActions.chargerEcheances(),
    arrearsActions.chargerDossiersImpayes(),
    accountingActions.chargerTravaux(),
  ]);
};

export function useAppStore() {
  const [state, setState] = useState<AppState>(globalState);

  useEffect(() => {
    const listener = (newState: AppState) => setState({ ...newState });
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    state,
    ...authActions,
    ...referenceActions,
    ...propertyActions,
    ...lifecycleActions,
    ...paymentActions,
    ...accountingActions,
    ...arrearsActions,
    ...importActions,
    ...vacancyActions,
    ...settingsActions,
    chargerDonnees,
  };
}
