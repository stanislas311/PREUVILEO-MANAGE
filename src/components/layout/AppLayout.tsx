import React from 'react';
import { WindowsTitleBar } from './WindowsTitleBar';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { StatusBar } from './StatusBar';

interface AppLayoutProps {
  title?: string;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ title, children }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        backgroundColor: '#F4F6FB',
      }}
    >
      {/* 1. Cadre de fenêtre Windows (désactivable via SHOW_WINDOWS_TITLEBAR) */}
      <WindowsTitleBar />

      {/* 2. Corps applicatif : Sidebar + Zone Principale */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            overflow: 'hidden',
            backgroundColor: '#F4F6FB',
          }}
        >
          <Header title={title} />

          {/* Contenu de la page avec défilement propre */}
          <main
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '24px 32px',
            }}
          >
            {children}
          </main>

          <StatusBar />
        </div>
      </div>
    </div>
  );
};
