import React from 'react';
import { useAppStore } from '@/store/useAppStore';

export const WindowsTitleBar: React.FC = () => {
  const { state } = useAppStore();

  // Contrôlé par la configuration unique pour compatibilité Electron immédiate
  if (!state.config.showWindowsTitleBar) {
    return null;
  }

  return (
    <div
      style={{
        height: '32px',
        backgroundColor: '#0D204C',
        color: '#8FA4CC',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 12px',
        fontSize: '11px',
        userSelect: 'none',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        zIndex: 50,
      }}
      className="windows-titlebar"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 500, letterSpacing: '0.02em' }}>
        <span style={{ color: '#FFFFFF', fontWeight: 600 }}>PREUVILEO-MANAGE</span>
        <span>/</span>
        <span>RAMIA GROUP SARLU</span>
      </div>

      {/* Contrôles de fenêtre Windows simulés */}
      <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
        <button
          title="Réduire"
          style={{
            height: '100%',
            width: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#8FA4CC',
          }}
        >
          —
        </button>
        <button
          title="Agrandir"
          style={{
            height: '100%',
            width: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#8FA4CC',
            fontSize: '12px',
          }}
        >
          ▢
        </button>
        <button
          title="Fermer"
          style={{
            height: '100%',
            width: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#8FA4CC',
            fontSize: '13px',
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
};
