import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { normalizeTheme } from '@/config/appConfig';
import {
  Search,
  ChevronDown,
  Lock,
  LogOut,
  Menu,
  Moon,
  Sun,
  Bell,
  HelpCircle,
} from 'lucide-react';
import { formatDateFR } from '@/utils/dateUtils';

const iconBtn =
  'rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800';

interface HeaderProps {
  title?: string;
  onOpenMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ title, onOpenMenu }) => {
  const { state, lockSession, logout, updateConfig } = useAppStore();
  const { theme, isDark } = useTheme();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const initials = state.currentUser
    ? `${state.currentUser.prenom[0] || ''}${state.currentUser.nom[0] || ''}`.toUpperCase()
    : 'MG';

  const cycleTheme = () => {
    const next =
      theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
    updateConfig({ theme: normalizeTheme(next) });
  };

  return (
    <header className="z-[var(--z-header)] flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 items-center gap-2">
        <motion.button
          type="button"
          onClick={onOpenMenu}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Ouvrir le menu"
          whileTap={{ scale: 0.9 }}
        >
          <Menu size={18} />
        </motion.button>
        {title && (
          <h1 className="truncate text-[15px] font-semibold tracking-normal text-slate-900 dark:text-white lg:hidden">
            {title}
          </h1>
        )}
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1">
        {searchOpen ? (
          <motion.input
            autoFocus
            type="text"
            placeholder="Rechercher…"
            onBlur={() => setSearchOpen(false)}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 176, opacity: 1 }}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[13px] text-slate-900 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        ) : (
          <motion.button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={iconBtn}
            title="Rechercher"
            aria-label="Rechercher"
            whileTap={{ scale: 0.9 }}
          >
            <Search size={17} strokeWidth={1.75} />
          </motion.button>
        )}

        <motion.button
          type="button"
          onClick={cycleTheme}
          className={iconBtn}
          title={
            theme === 'light'
              ? 'Thème clair (cliquer → sombre)'
              : theme === 'dark'
                ? 'Thème sombre (cliquer → système)'
                : 'Thème système (cliquer → clair)'
          }
          aria-label="Changer le thème"
          whileTap={{ scale: 0.88, rotate: 18 }}
          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
        >
          {isDark ? <Sun size={17} strokeWidth={1.75} /> : <Moon size={17} strokeWidth={1.75} />}
        </motion.button>

        <motion.button
          type="button"
          className={iconBtn}
          title="Notifications"
          aria-label="Notifications"
          whileTap={{ scale: 0.9 }}
        >
          <Bell size={17} strokeWidth={1.75} />
        </motion.button>

        <motion.button
          type="button"
          className={`hidden sm:inline-flex ${iconBtn}`}
          title="Aide"
          aria-label="Aide"
          whileTap={{ scale: 0.9 }}
        >
          <HelpCircle size={17} strokeWidth={1.75} />
        </motion.button>

        <div className="relative ml-1">
          <motion.button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 rounded-lg p-1 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
            whileTap={{ scale: 0.96 }}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0071D7]/10 text-[12px] font-semibold text-[#0071D7] dark:bg-[#0071D7]/25 dark:text-[#7DC4FB]">
              {initials}
            </div>
            <motion.span
              animate={{ rotate: dropdownOpen ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="hidden sm:block"
            >
              <ChevronDown size={14} className="text-slate-400" />
            </motion.span>
          </motion.button>

          <AnimatePresence>
            {dropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 top-11 z-50 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-float dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2 dark:border-slate-800">
                  <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                    {state.currentUser
                      ? `${state.currentUser.prenom} ${state.currentUser.nom}`
                      : 'Clarisse N’Guessan'}
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    {formatDateFR(state.config.dateReferenceSimulation)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    lockSession();
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Lock size={14} className="text-slate-400" />
                  Verrouiller
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2.5 border-t border-slate-100 px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50 dark:border-slate-800 dark:hover:bg-red-950/40"
                >
                  <LogOut size={14} />
                  Se déconnecter
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};
