import React, { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SessionLockScreen } from '@/pages/auth/SessionLockScreen';
import { AppLayout } from '@/components/layout/AppLayout';
import { DesktopShell } from '@/components/layout/DesktopShell';
import { PageTransition } from '@/components/ui/PageTransition';
import { ConfirmationProvider } from '@/components/ui/ConfirmationProvider';
import { verifierDroit } from '@/utils/permissions';
import type { Utilisateur } from '@/types';
import { Toaster } from 'sonner';
import { isApiConfigured } from '@/api/client';

const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const OwnerListPage = lazy(() => import('@/pages/owners/OwnerListPage').then((module) => ({ default: module.OwnerListPage })));
const PropertyDetailPage = lazy(() => import('@/pages/owners/PropertyDetailPage').then((module) => ({ default: module.PropertyDetailPage })));
const TenantListPage = lazy(() => import('@/pages/tenants/TenantListPage').then((module) => ({ default: module.TenantListPage })));
const TenantDetailPage = lazy(() => import('@/pages/tenants/TenantDetailPage').then((module) => ({ default: module.TenantDetailPage })));
const RentsPage = lazy(() => import('@/pages/rents/RentsPage').then((module) => ({ default: module.RentsPage })));
const DisbursementsPage = lazy(() => import('@/pages/disbursements/DisbursementsPage').then((module) => ({ default: module.DisbursementsPage })));
const WorksPage = lazy(() => import('@/pages/works/WorksPage').then((module) => ({ default: module.WorksPage })));
const WorkOrderPage = lazy(() => import('@/pages/works/WorkOrderPage').then((module) => ({ default: module.WorkOrderPage })));
const ArrearsPage = lazy(() => import('@/pages/arrears/ArrearsPage').then((module) => ({ default: module.ArrearsPage })));
const VacanciesPage = lazy(() => import('@/pages/vacancies/VacanciesPage').then((module) => ({ default: module.VacanciesPage })));
const AdministrationPage = lazy(() => import('@/pages/admin/AdministrationPage').then((module) => ({ default: module.AdministrationPage })));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage').then((module) => ({ default: module.ReportsPage })));
const DesignSystemPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/design-system/DesignSystemPage').then((module) => ({ default: module.DesignSystemPage })))
  : null;
const ForcePasswordChangePage = lazy(() => import('@/pages/auth/ForcePasswordChangePage').then((module) => ({ default: module.ForcePasswordChangePage })));

const screenTitles: Record<string, string> = {
  dashboard: 'Tableau de bord',
  owners: 'Propriétaires',
  property_detail: 'Détail de la propriété',
  tenants: 'Locataires',
  tenant_detail: 'Dossier locataire',
  rents: 'Loyers',
  disbursements: 'Versements',
  works: 'Travaux',
  work_order: 'Ordre de travail',
  arrears: 'Impayés',
  vacancies: 'Vacants et candidats',
  administration: 'Administration',
  settings: 'Paramètres',
  reports: 'Rapports',
  design_system: 'Design System',
};

const SCREEN_PERMISSIONS: Record<string, string> = {
  dashboard: 'DASHBOARD',
  owners: 'PROPRIETAIRES',
  property_detail: 'PROPRIETAIRES',
  tenants: 'LOCATAIRES',
  tenant_detail: 'LOCATAIRES',
  rents: 'PAIEMENTS',
  disbursements: 'VERSEMENTS',
  works: 'TRAVAUX',
  work_order: 'TRAVAUX',
  arrears: 'IMPAYES',
  vacancies: 'VACANTS',
  administration: 'ADMINISTRATION',
  settings: 'PARAMETRES',
  reports: 'RAPPORTS',
};

function ActivePage({ screen, user }: { screen: string; user: Utilisateur | null }) {
  const permission = SCREEN_PERMISSIONS[screen];
  if (permission && !verifierDroit(user, permission, 'LECTURE')) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-900 dark:bg-amber-950/30">
        <h2 className="text-[16px] font-semibold">Accès non autorisé</h2>
        <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300">
          Votre rôle ne permet pas d’ouvrir cette fonction.
        </p>
      </div>
    );
  }
  switch (screen) {
    case 'dashboard':
      return <DashboardPage />;
    case 'owners':
      return <OwnerListPage />;
    case 'property_detail':
      return <PropertyDetailPage />;
    case 'tenants':
      return <TenantListPage />;
    case 'tenant_detail':
      return <TenantDetailPage />;
    case 'rents':
      return <RentsPage />;
    case 'disbursements':
      return <DisbursementsPage />;
    case 'works':
      return isApiConfigured() ? <DashboardPage /> : <WorksPage />;
    case 'work_order':
      return isApiConfigured() ? <DashboardPage /> : <WorkOrderPage />;
    case 'arrears':
      return <ArrearsPage />;
    case 'vacancies':
      return <VacanciesPage />;
    case 'administration':
      return <AdministrationPage />;
    case 'settings':
      return <SettingsPage />;
    case 'reports':
      return <ReportsPage />;
    case 'design_system':
      return DesignSystemPage ? <DesignSystemPage /> : <DashboardPage />;
    default:
      return <DashboardPage />;
  }
}

class PageErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('Erreur de rendu de page :', error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="mx-auto mt-10 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/30">
          <h2 className="text-[16px] font-semibold">Impossible d’afficher cette page</h2>
          <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300">
            Une erreur locale a interrompu le rendu. Rechargez la page après avoir vérifié vos données.
          </p>
          <button type="button" className="mt-4 rounded-lg bg-slate-900 px-3 py-2 text-[12px] text-white" onClick={() => window.location.reload()}>
            Recharger la page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const { state, chargerDonnees } = useAppStore();
  useTheme();

  const userId = state.currentUser?.id;
  useEffect(() => {
    if (userId) void chargerDonnees();
  }, [userId, chargerDonnees]);

  const isDesignSystemUrl =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('screen') === 'design-system' ||
      window.location.hash === '#design-system');

  const screen = state.activeScreen || 'dashboard';

  let authKey = 'authenticated';
  if (isDesignSystemUrl) authKey = 'design-system';
  else if (!state.currentUser) authKey = 'login';
  else if (state.isLocked) authKey = 'lock';
  else if (state.currentUser.doitChangerMotDePasse) authKey = 'force-password';

  return (
    <ConfirmationProvider>
      <DesktopShell>
        <Toaster
          position="top-right"
          richColors
          closeButton
          style={{ zIndex: 'var(--z-notification)' }}
        />
        <AnimatePresence mode="wait">
          {isDesignSystemUrl && DesignSystemPage ? (
            <PageTransition key="design-system" screenKey="design-system" className="h-full">
              <Suspense fallback={<PageLoading />}>
                <DesignSystemPage />
              </Suspense>
            </PageTransition>
          ) : !state.currentUser ? (
            <PageTransition key="login" screenKey="login" className="h-full min-h-0">
              <LoginPage />
            </PageTransition>
          ) : state.isLocked ? (
            <PageTransition key="lock" screenKey="lock" className="h-full min-h-0">
              <SessionLockScreen />
            </PageTransition>
          ) : state.currentUser.doitChangerMotDePasse ? (
            <PageTransition key="force-password" screenKey="force-password" className="h-full min-h-0">
              <Suspense fallback={<PageLoading />}>
                <ForcePasswordChangePage />
              </Suspense>
            </PageTransition>
          ) : (
            <motion.div
              key={authKey}
              className="h-full min-h-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              <AppLayout title={screenTitles[screen]}>
                <AnimatePresence mode="wait">
                  <PageTransition screenKey={screen}>
                    <Suspense fallback={<PageLoading />}>
                      <PageErrorBoundary key={screen}>
                        <ActivePage screen={screen} user={state.currentUser} />
                      </PageErrorBoundary>
                    </Suspense>
                  </PageTransition>
                </AnimatePresence>
              </AppLayout>
            </motion.div>
          )}
        </AnimatePresence>
      </DesktopShell>
    </ConfirmationProvider>
  );
};

function PageLoading() {
  return (
    <div role="status" className="flex min-h-[220px] items-center justify-center text-[13px] text-slate-500">
      Chargement de la page…
    </div>
  );
}
