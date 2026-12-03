import type { AppState } from './appStateTypes';

export interface StoreContext {
  state: AppState;
  notify: () => void;
  logAction: (action: string, entite: string, entiteId: number, details: string) => void;
}
