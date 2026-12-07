import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { formatDateFR } from '@/utils/dateUtils';

export const StatusBar: React.FC = () => {
  const { state } = useAppStore();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <footer className="flex h-7 shrink-0 select-none items-center justify-between border-t border-slate-200/80 bg-white px-5 text-[12px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div>
        <span>Session du {formatDateFR(today)}</span>
      </div>

      <div className="flex items-center gap-3">
        {state.currentUser && <span>{state.currentUser.prenom} {state.currentUser.nom}</span>}
      </div>
    </footer>
  );
};
