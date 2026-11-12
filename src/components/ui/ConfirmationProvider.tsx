import React, { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import {
  ConfirmationContext,
  type ConfirmationOptions,
  type RequestConfirmation,
} from './confirmContext';

const ConfirmationModal = lazy(() =>
  import('./Modal').then((module) => ({ default: module.Modal }))
);

interface PendingConfirmation extends ConfirmationOptions {
  resolve: (confirmed: boolean) => void;
}

export const ConfirmationProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [activeConfirmation, setActiveConfirmation] = useState<PendingConfirmation | null>(null);
  const activeRef = useRef<PendingConfirmation | null>(null);
  const queueRef = useRef<PendingConfirmation[]>([]);

  const requestConfirmation = useCallback<RequestConfirmation>((options) => new Promise((resolve) => {
    const request = { ...options, resolve };
    if (activeRef.current) {
      queueRef.current.push(request);
      return;
    }
    activeRef.current = request;
    setActiveConfirmation(request);
  }), []);

  const settleConfirmation = (confirmed: boolean) => {
    const request = activeRef.current;
    if (!request) return;
    request.resolve(confirmed);
    const next = queueRef.current.shift() ?? null;
    activeRef.current = next;
    setActiveConfirmation(next);
  };

  return (
    <ConfirmationContext.Provider value={requestConfirmation}>
      {children}
      {activeConfirmation && (
        <Suspense fallback={null}>
          <ConfirmationModal
            isOpen
            onClose={() => settleConfirmation(false)}
            title={activeConfirmation.title}
            showCloseButton={false}
            confirmOnDirty={false}
            maxWidth="max-w-lg"
            footer={
              <>
                <Button variant="secondary" onClick={() => settleConfirmation(false)}>
                  {activeConfirmation.cancelLabel ?? 'Annuler'}
                </Button>
                <Button variant="destructive" onClick={() => settleConfirmation(true)}>
                  {activeConfirmation.confirmLabel ?? 'Confirmer'}
                </Button>
              </>
            }
          >
            <p className="whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
              {activeConfirmation.message}
            </p>
          </ConfirmationModal>
        </Suspense>
      )}
    </ConfirmationContext.Provider>
  );
};
