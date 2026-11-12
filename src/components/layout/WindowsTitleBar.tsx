import React, { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import {
  getWindowControlMode,
  isWebFullscreen,
  nativeClose,
  nativeMinimize,
  nativeToggleMaximize,
  webToggleFullscreen,
} from '@/lib/windowControls';
import { useConfirmation } from '@/components/ui/confirmContext';

interface WindowsTitleBarProps {
  /** Appelé en mode web quand l'utilisateur clique sur Réduire */
  onMinimize?: () => void;
  /** Appelé en mode web après confirmation de fermeture */
  onClose?: () => void;
}

export const WindowsTitleBar: React.FC<WindowsTitleBarProps> = ({
  onMinimize,
  onClose,
}) => {
  const { state } = useAppStore();
  const requestConfirmation = useConfirmation();
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const sync = () => {
      if (getWindowControlMode() === 'native') {
        setIsMaximized(window.preuvileoDesktop?.isMaximized?.() ?? false);
      } else {
        setIsMaximized(isWebFullscreen());
      }
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const handleMinimize = useCallback(() => {
    if (nativeMinimize()) return;
    onMinimize?.();
  }, [onMinimize]);

  const handleMaximize = useCallback(async () => {
    const nativeResult = nativeToggleMaximize();
    if (nativeResult !== null) {
      setIsMaximized(nativeResult);
      return;
    }
    try {
      const maximized = await webToggleFullscreen();
      setIsMaximized(maximized);
    } catch {
      // Fullscreen refusé (iframe, permissions) : bascule visuelle seule
      setIsMaximized((v) => !v);
    }
  }, []);

  const handleClose = useCallback(async () => {
    const confirmed = await requestConfirmation({
      title: 'Fermer PREUVILEO-MANAGE',
      message: 'La session sera terminée.',
      confirmLabel: 'Fermer l’application',
    });
    if (!confirmed) return;

    if (nativeClose()) return;

    onClose?.();
  }, [onClose, requestConfirmation]);

  if (!state.config.showWindowsTitleBar) {
    return null;
  }

  return (
    <div className="z-[var(--z-header)] flex h-8 shrink-0 select-none items-center justify-between border-b border-white/5 bg-[#001D40] px-3 text-[12px] text-slate-400">
      <div className="flex items-center gap-2 font-medium">
        <span className="text-white">PREUVILEO-MANAGE</span>
        <span>/</span>
        <span>RAMIA GROUP SARLU</span>
      </div>

      <div className="flex h-full items-center">
        <button
          type="button"
          title="Réduire"
          aria-label="Réduire la fenêtre"
          onClick={handleMinimize}
          className="flex h-full w-11 items-center justify-center text-slate-300 transition-colors hover:bg-white/10"
        >
          <span className="block h-px w-2.5 bg-current" aria-hidden />
        </button>

        <button
          type="button"
          title={isMaximized ? 'Restaurer' : 'Agrandir'}
          aria-label={isMaximized ? 'Restaurer la fenêtre' : 'Agrandir la fenêtre'}
          onClick={handleMaximize}
          className="flex h-full w-11 items-center justify-center text-slate-300 transition-colors hover:bg-white/10"
        >
          {isMaximized ? (
            <span className="relative h-2.5 w-2.5" aria-hidden>
              <span className="absolute left-0.5 top-0 h-2 w-2 border border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border border-current bg-[#001D40]" />
            </span>
          ) : (
            <span className="h-2.5 w-2.5 border border-current" aria-hidden />
          )}
        </button>

        <button
          type="button"
          title="Fermer"
          aria-label="Fermer l'application"
          onClick={handleClose}
          className="flex h-full w-11 items-center justify-center text-slate-300 transition-colors hover:bg-red-600 hover:text-white"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
            <path
              d="M1 1l8 8M9 1L1 9"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
};
