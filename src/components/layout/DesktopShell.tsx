import React, { useState } from 'react';
import { WindowsTitleBar } from './WindowsTitleBar';
import { useAppStore } from '@/store/useAppStore';
import ramiaIcon from '@/assets/logo/ramia-icon.png';
import { Button } from '@/components/ui/Button';

interface DesktopShellProps {
  children: React.ReactNode;
  /** Si true, la barre est déjà rendue par AppLayout — ne pas dupliquer */
  skipTitleBar?: boolean;
}

/**
 * Coque bureau : barre de titre + états réduit / fermé (frontend).
 * Prête pour Electron via window.preuvileoDesktop.
 */
export const DesktopShell: React.FC<DesktopShellProps> = ({
  children,
  skipTitleBar = false,
}) => {
  const { state, logout } = useAppStore();
  const [isMinimized, setIsMinimized] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  const showBar = state.config.showWindowsTitleBar && !skipTitleBar;

  const handleClose = () => {
    if (state.currentUser) {
      logout();
    }
    setIsClosed(true);
    setIsMinimized(false);
  };

  if (isClosed) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-[#0B1220] p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white p-2 shadow-float">
          <img src={ramiaIcon} alt="PREUVILEO-MANAGE" className="h-full w-full object-contain" />
        </div>
        <div>
          <h1 className="text-[24px] font-semibold text-white">
            Application fermée
          </h1>
          <p className="mt-1 text-[14px] text-slate-400">
            PREUVILEO-MANAGE · RAMIA GROUP SARLU
          </p>
        </div>
        <Button variant="accent" onClick={() => setIsClosed(false)}>
          Rouvrir l’application
        </Button>
      </div>
    );
  }

  if (isMinimized) {
    return (
      <div className="flex h-screen w-screen items-end justify-start bg-[#0B1220] p-3">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#001D40] px-3 py-2 text-left shadow-float transition-colors hover:bg-[#002B60]"
          title="Restaurer PREUVILEO-MANAGE"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white p-1">
            <img src={ramiaIcon} alt="" className="h-full w-full object-contain" />
          </div>
          <div className="pr-2">
            <div className="text-[13px] font-medium text-white">PREUVILEO-MANAGE</div>
            <div className="text-[12px] text-slate-400">Cliquer pour restaurer</div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      {showBar && (
        <WindowsTitleBar
          onMinimize={() => setIsMinimized(true)}
          onClose={handleClose}
        />
      )}
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
};
