import React from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import {
  LayoutDashboard,
  Building2,
  Users,
  Wallet,
  ArrowLeftRight,
  AlertTriangle,
  Wrench,
  Home,
  ShieldCheck,
  Settings,
  FileText,
  WifiOff,
  X,
} from 'lucide-react';
import ramiaIcon from '@/assets/logo/ramia-icon.png';
import { cn } from '@/lib/utils';
import { estEnRetard } from '@/utils/dateUtils';
import { verifierDroit } from '@/utils/permissions';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

interface SidebarProps {
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onNavigate }) => {
  const { state, setActiveScreen } = useAppStore();

  const dateRef = state.config.dateReferenceSimulation;
  const arrearsCount = state.echeances.filter(
    (e) => e.statut !== 'SOLDEE' && e.resteDu > 0 && estEnRetard(e, dateRef)
  ).length;
  const aVerserCount = state.versements.filter((v) => v.statut === 'A_VERSER').length;

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard size={18} strokeWidth={1.75} /> },
    { id: 'owners', label: 'Propriétaires', icon: <Building2 size={18} strokeWidth={1.75} /> },
    { id: 'tenants', label: 'Locataires', icon: <Users size={18} strokeWidth={1.75} /> },
    { id: 'rents', label: 'Loyers', icon: <Wallet size={18} strokeWidth={1.75} /> },
    {
      id: 'disbursements',
      label: 'Versements',
      icon: <ArrowLeftRight size={18} strokeWidth={1.75} />,
      badge: aVerserCount > 0 ? aVerserCount : undefined,
    },
    {
      id: 'arrears',
      label: 'Impayés',
      icon: <AlertTriangle size={18} strokeWidth={1.75} />,
      badge: arrearsCount > 0 ? arrearsCount : undefined,
    },
    { id: 'works', label: 'Travaux', icon: <Wrench size={18} strokeWidth={1.75} /> },
    { id: 'vacancies', label: 'Vacants', icon: <Home size={18} strokeWidth={1.75} /> },
    { id: 'reports', label: 'Rapports', icon: <FileText size={18} strokeWidth={1.75} /> },
    { id: 'administration', label: 'Administration', icon: <ShieldCheck size={18} strokeWidth={1.75} /> },
    { id: 'settings', label: 'Paramètres', icon: <Settings size={18} strokeWidth={1.75} /> },
  ];

  const navPermissions: Record<string, string> = {
    dashboard: 'DASHBOARD',
    owners: 'PROPRIETAIRES',
    tenants: 'LOCATAIRES',
    rents: 'PAIEMENTS',
    disbursements: 'VERSEMENTS',
    arrears: 'IMPAYES',
    works: 'TRAVAUX',
    vacancies: 'VACANTS',
    reports: 'RAPPORTS',
    administration: 'ADMINISTRATION',
    settings: 'PARAMETRES',
  };
  const permittedNavItems = navItems.filter((item) =>
    verifierDroit(state.currentUser, navPermissions[item.id], 'LECTURE')
  );

  const go = (id: string) => {
    setActiveScreen(id);
    onNavigate?.();
  };

  return (
    <aside
      className={cn(
        'z-[var(--z-header)] flex h-full w-[232px] shrink-0 flex-col border-r border-slate-200/80 bg-white select-none',
        'dark:border-slate-800 dark:bg-slate-900',
        'fixed inset-y-0 left-0 transition-transform duration-200 lg:static lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}
    >
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-100 px-4 dark:border-slate-800">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 p-1 dark:bg-slate-800">
          <img src={ramiaIcon} alt="RAMIA GROUP" className="h-full w-full object-contain" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
            PREUVILEO
          </div>
          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            RAMIA · Bonoua
          </div>
        </div>
        <button
          type="button"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-800"
          onClick={onNavigate}
          aria-label="Fermer"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {permittedNavItems.map((item) => {
          const isActive =
            state.activeScreen === item.id ||
            (item.id === 'owners' && state.activeScreen === 'property_detail') ||
            (item.id === 'tenants' && state.activeScreen === 'tenant_detail') ||
            (item.id === 'works' && state.activeScreen === 'work_order');

          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className={cn(
                'relative flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                isActive
                  ? 'text-[#0071D7] dark:text-[#7DC4FB]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-lg bg-[#0071D7]/10 dark:bg-[#0071D7]/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <div className="relative z-[1] flex items-center gap-2.5">
                <motion.span
                  animate={isActive ? { scale: 1.08 } : { scale: 1 }}
                  className={isActive ? 'text-[#0071D7] dark:text-[#7DC4FB]' : 'text-slate-400'}
                >
                  {item.icon}
                </motion.span>
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'relative z-[1] rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums',
                    isActive
                      ? 'bg-[#0071D7] text-white'
                      : 'bg-[#FC5A0F]/15 text-[#FC5A0F]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
        <div className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-200">
          {state.currentUser
            ? `${state.currentUser.prenom} ${state.currentUser.nom}`
            : 'Direction'}
        </div>
        <div className="text-[12px] text-slate-500 dark:text-slate-400">
          {state.currentUser?.role?.nom || 'Administrateur'}
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
          <WifiOff size={12} className="shrink-0" />
          <span>Poste local</span>
        </div>
      </div>
    </aside>
  );
};
