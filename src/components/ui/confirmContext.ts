import { createContext, useContext } from 'react';

export interface ConfirmationOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

export type RequestConfirmation = (options: ConfirmationOptions) => Promise<boolean>;

export const ConfirmationContext = createContext<RequestConfirmation | null>(null);

export function useConfirmation() {
  const requestConfirmation = useContext(ConfirmationContext);
  if (!requestConfirmation) {
    throw new Error('useConfirmation doit être utilisé dans ConfirmationProvider.');
  }
  return requestConfirmation;
}
