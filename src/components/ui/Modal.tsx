import React, { useEffect, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { surfaceOverlayZIndex, useSurfaceLayer } from '@/lib/surfaceLayers';
import { useConfirmation } from './confirmContext';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  header?: React.ReactNode;
  maxWidth?: string;
  bodyClassName?: string;
  contentClassName?: string;
  showCloseButton?: boolean;
  confirmOnDirty?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  header,
  maxWidth = 'max-w-2xl',
  bodyClassName,
  contentClassName,
  showCloseButton = true,
  confirmOnDirty = true,
}) => {
  const maxWidthClass = maxWidth.startsWith('max-w-') ? maxWidth : undefined;
  const maxWidthStyle = maxWidthClass ? undefined : maxWidth;
  const contentRef = useRef<HTMLDivElement>(null);
  const initialValuesRef = useRef<string[]>([]);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const requestConfirmation = useConfirmation();
  const surfaceLayer = useSurfaceLayer(isOpen);

  const currentValues = () =>
    Array.from(
      contentRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        'input, textarea, select'
      ) ?? []
    ).map((field) =>
      field instanceof HTMLInputElement && ['checkbox', 'radio'].includes(field.type)
        ? `${field.type}:${field.checked}:${field.value}`
        : `${field.tagName}:${field.value}`
    );

  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => {
      initialValuesRef.current = currentValues();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const requestClose = async () => {
    const values = currentValues();
    const dirty =
      confirmOnDirty &&
      initialValuesRef.current.length === values.length &&
      values.some((value, index) => value !== initialValuesRef.current[index]);
    if (dirty) {
      const confirmed = await requestConfirmation({
        title: 'Modifications non enregistrées',
        message: 'Des modifications ne sont pas enregistrées. Voulez-vous fermer sans les enregistrer ?',
        cancelLabel: 'Continuer la modification',
        confirmLabel: 'Fermer sans enregistrer',
      });
      if (!confirmed) return;
    }
    onClose();
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (open) return;
        void requestClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          data-modal-overlay
          style={{ zIndex: surfaceOverlayZIndex(surfaceLayer) }}
          className="fixed inset-0 flex items-center justify-center bg-slate-950/50 p-4 font-sans backdrop-blur-[2px] print:static print:bg-transparent print:p-0 print:backdrop-blur-none"
        >
          <Dialog.Content
            data-ui-modal
            data-dialog-content
            ref={contentRef}
            onOpenAutoFocus={() => {
              returnFocusRef.current =
                document.activeElement instanceof HTMLElement ? document.activeElement : null;
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (returnFocusRef.current?.isConnected) {
                returnFocusRef.current.focus({ preventScroll: true });
              }
            }}
            onClickCapture={(event) => {
              const button = (event.target as HTMLElement).closest('button');
              if (!button || button.type === 'submit') return;
              const label = `${button.getAttribute('aria-label') ?? ''} ${button.textContent ?? ''}`;
              if (!/(annuler|fermer|retour|close)/i.test(label)) return;
              const values = currentValues();
              const dirty =
                confirmOnDirty &&
                initialValuesRef.current.length === values.length &&
                values.some((value, index) => value !== initialValuesRef.current[index]);
              if (!dirty) return;
              event.preventDefault();
              event.stopPropagation();
              void requestClose();
            }}
            className={cn(
              'relative flex max-h-[calc(100dvh-32px)] min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_40px_rgba(15,23,42,0.12)] outline-none dark:border-slate-700 dark:bg-slate-900 print:static print:max-h-none print:w-full print:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:shadow-none',
              maxWidthClass,
              contentClassName
            )}
            style={{ maxWidth: maxWidthStyle ? `min(${maxWidthStyle}, calc(100vw - 32px))` : undefined }}
          >
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            {subtitle && (
              <Dialog.Description className="sr-only">
                {subtitle}
              </Dialog.Description>
            )}
            {header ?? (
              <div data-modal-header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 print:hidden">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold tracking-normal text-slate-900 dark:text-white">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                      {subtitle}
                    </p>
                  )}
                </div>
                {showCloseButton && (
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fermer"
                      className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071D7]/40 dark:hover:bg-slate-800"
                    >
                      <X size={18} />
                    </button>
                  </Dialog.Close>
                )}
              </div>
            )}

            <div
              data-modal-body
              className={cn('min-h-0 flex-1 overflow-y-auto p-5', bodyClassName)}
            >
              {children}
            </div>

            {footer && (
              <div data-modal-footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/40 print:hidden">
                {footer}
              </div>
            )}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
