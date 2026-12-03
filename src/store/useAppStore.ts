import { useState, useEffect } from 'react';
import type { JournalOperation, PhotoPropriete } from '@/types';
import { estMotDePasseHache, hasherMotDePasse } from '@/services/passwordService';
import { construireDocumentSauvegarde, restaurerEtatSauvegarde } from '@/services/backupService';
import { obtenirToutesPhotos, restaurerPhotos } from '@/services/photoStorage';
import {
  STORAGE_KEY,
  getInitialState,
  setLegacyPasswords,
  takeLegacyPasswords,
} from './appState';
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
    const stateToPersist = isApiConfigured()
      ? { ...globalState, currentUser: null, isLocked: false, activeScreen: 'login' }
      : globalState;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToPersist));
  } catch (e) {
    console.warn('Impossible de persister dans le localStorage :', e);
  }
  listeners.forEach((listener) => listener(globalState));
}

function logAction(action: string, entite: string, entiteId: number, details: string) {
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

async function migrerMotsDePasseLegacy(): Promise<void> {
  const entrées = [...takeLegacyPasswords().entries()];
  if (entrées.length === 0) return;
  let modifie = false;
  for (const [utilisateurId, motDePasse] of entrées) {
    const utilisateur = globalState.utilisateurs.find((item) => item.id === utilisateurId);
    if (!utilisateur) continue;
    try {
      utilisateur.motDePasse = await hasherMotDePasse(motDePasse);
      modifie = true;
    } catch (e) {
      console.error('Impossible de migrer un mot de passe existant :', e);
    }
  }
  if (modifie) notify();
}

const migrationMotsDePasse = migrerMotsDePasseLegacy();

const authActions = createAuthActions(ctx, migrationMotsDePasse);
const referenceActions = createReferenceActions(ctx);
const propertyActions = createPropertyActions(ctx);
const lifecycleActions = createLifecycleActions(ctx);
const paymentActions = createPaymentActions(ctx);
const accountingActions = createAccountingActions(ctx);
const arrearsActions = createArrearsActions(ctx);
const importActions = createImportActions(ctx);
const vacancyActions = createVacancyActions(ctx);

const creerSauvegarde = async (): Promise<string> => {
  logAction('Sauvegarde manuelle', 'Sauvegarde', 0, 'Export complet de l’état local.');
  const photos = await obtenirToutesPhotos();
  return construireDocumentSauvegarde(globalState, photos);
};

const restaurerSauvegarde = async (
  contents: string
): Promise<{ success: boolean; message?: string }> => {
  const restoredResult = restaurerEtatSauvegarde(
    contents,
    {
      currentUser: globalState.currentUser,
      activeScreen: globalState.activeScreen,
    },
    new Date().toISOString()
  );
  if (!restoredResult.ok) return { success: false, message: restoredResult.error };
  if (typeof window === 'undefined') {
    return { success: false, message: 'La restauration locale est indisponible hors navigateur.' };
  }

  let photosActuelles: PhotoPropriete[] = [];
  try {
    photosActuelles = await obtenirToutesPhotos();
    await restaurerPhotos(restoredResult.photos);
  } catch (error) {
    await restaurerPhotos(photosActuelles).catch(() => undefined);
    return {
      success: false,
      message: error instanceof Error ? `Impossible de restaurer les photos : ${error.message}` : 'Impossible de restaurer les photos.',
    };
  }

  const restored = restoredResult.state;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
  } catch (error) {
    await restaurerPhotos(photosActuelles).catch(() => undefined);
    return {
      success: false,
      message: error instanceof Error ? `Impossible d’enregistrer la restauration : ${error.message}` : 'Impossible d’enregistrer la restauration.',
    };
  }
  globalState = restored;
  const legacy = new Map<number, string>();
  globalState.utilisateurs = globalState.utilisateurs.map((utilisateur) => {
    if (utilisateur.motDePasse && !estMotDePasseHache(utilisateur.motDePasse)) {
      legacy.set(utilisateur.id, utilisateur.motDePasse);
      return { ...utilisateur, motDePasse: '' };
    }
    return utilisateur;
  });
  if (globalState.currentUser) {
    globalState.currentUser =
      globalState.utilisateurs.find(
        (utilisateur) => utilisateur.id === globalState.currentUser!.id
      ) ?? null;
  }
  setLegacyPasswords(legacy);
  if (legacy.size > 0) {
    await migrerMotsDePasseLegacy();
  }
  listeners.forEach((listener) => listener(globalState));
  return { success: true };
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
    creerSauvegarde,
    restaurerSauvegarde,
  };
}
