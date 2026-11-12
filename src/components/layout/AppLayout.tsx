import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { StatusBar } from './StatusBar';

interface AppLayoutProps {
  title?: string;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ title, children }) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F4F6F8] dark:bg-slate-950">
      <div className="relative flex flex-1 overflow-hidden">
        {mobileNavOpen && (
          <button
            type="button"
            aria-label="Fermer le menu"
            className="absolute inset-0 z-[var(--z-overlay)] bg-slate-900/30 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        <Sidebar
          mobileOpen={mobileNavOpen}
          onNavigate={() => setMobileNavOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header title={title} onOpenMenu={() => setMobileNavOpen(true)} />

          <main className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6 text-slate-900 dark:text-slate-100">
            {children}
          </main>

          <StatusBar />
        </div>
      </div>
    </div>
  );
};
