import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { formatDateFR } from '@/utils/dateUtils';

export const StatusBar: React.FC = () => {
  const { state } = useAppStore();

  return (
    <footer
      className="app-statusbar"
      style={{
        height: '28px',
        backgroundColor: '#FFFFFF',
        borderTop: '1px solid #DDE3F0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        fontSize: '11px',
        color: '#5A6A85',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      <div>
        <span>Données simulées · {formatDateFR(state.config.dateReferenceSimulation)}</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <span>Poste direction</span>
        <span>·</span>
        <span>2 postes connectés</span>
        <span>·</span>
        <span style={{ color: '#1A6B3E', fontWeight: 600 }}>Hors internet (autonome)</span>
      </div>
    </footer>
  );
};
