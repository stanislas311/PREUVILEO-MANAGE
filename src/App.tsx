import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SessionLockScreen } from '@/pages/auth/SessionLockScreen';
import { AppLayout } from '@/components/layout/AppLayout';
import { DesktopShell } from '@/components/layout/DesktopShell';
import { PageTransition } from '@/components/ui/PageTransition';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { OwnerListPage } from '@/pages/owners/OwnerListPage';
import { PropertyDetailPage } from '@/pages/owners/PropertyDetailPage';
import { TenantListPage } from '@/pages/tenants/TenantListPage';
import { TenantDetailPage } from '@/pages/tenants/TenantDetailPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { AdministrationPage } from '@/pages/admin/AdministrationPage';
import { RentsPage } from '@/pages/rents/RentsPage';
import { DisbursementsPage } from '@/pages/disbursements/DisbursementsPage';
import { WorksPage } from '@/pages/works/WorksPage';
import { ArrearsPage } from '@/pages/arrears/ArrearsPage';
import { VacanciesPage } from '@/pages/vacancies/VacanciesPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { DesignSystemPage } from '@/pages/design-system/DesignSystemPage';
import { Toaster } from 'sonner';

const screenTitles: Record<string, string> = {
  dashboard: 'Tableau de bord',
  owners: 'Propriétaires',
  property_detail: 'Détail de la propriété',
  tenants: 'Locataires',
  tenant_detail: 'Dossier locataire',
  rents: 'Loyers',
  disbursements: 'Versements',
  works: 'Travaux',
  arrears: 'Impayés',
  vacancies: 'Vacants et candidats',
  administration: 'Administration',
  settings: 'Paramètres',
  reports: 'Rapports',
  design_system: 'Design System',
};

function ActivePage({ screen }: { screen: string }) {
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
      return <WorksPage />;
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
      return <DesignSystemPage />;
    default:
      return <DashboardPage />;
  }
}

export const App: React.FC = () => {
  const { state } = useAppStore();
  useTheme();

  const isDesignSystemUrl =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('screen') === 'design-system' ||
      window.location.hash === '#design-system');

  const screen = state.activeScreen || 'dashboard';

  let authKey = 'authenticated';
  if (isDesignSystemUrl) authKey = 'design-system';
  else if (!state.currentUser) authKey = 'login';
  else if (state.isLocked) authKey = 'lock';

  return (
    <DesktopShell>
      <Toaster position="top-right" richColors closeButton />
      <AnimatePresence mode="wait">
        {isDesignSystemUrl ? (
          <PageTransition key="design-system" screenKey="design-system" className="h-full">
            <DesignSystemPage />
          </PageTransition>
        ) : !state.currentUser ? (
          <PageTransition key="login" screenKey="login" className="h-full min-h-0">
            <LoginPage />
          </PageTransition>
        ) : state.isLocked ? (
          <PageTransition key="lock" screenKey="lock" className="h-full min-h-0">
            <SessionLockScreen />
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
                  <ActivePage screen={screen} />
                </PageTransition>
              </AnimatePresence>
            </AppLayout>
          </motion.div>
        )}
      </AnimatePresence>
    </DesktopShell>
  );
};
