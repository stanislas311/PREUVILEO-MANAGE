import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { formatDateFR } from '@/utils/dateUtils';

export const StatusBar: React.FC = () => {
  const { state } = useAppStore();

  return (
    <footer className="flex h-7 shrink-0 select-none items-center justify-between border-t border-slate-200/80 bg-white px-5 text-[12px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div>
        <span>Données simulées · {formatDateFR(state.config.dateReferenceSimulation)}</span>
      </div>

      <div className="flex items-center gap-3">
        <span>Poste direction</span>
        <span>·</span>
        <span>2 postes connectés</span>
        <span>·</span>
        <span className="text-emerald-600 font-medium">Hors internet (autonome)</span>
      </div>
    </footer>
  );
};
