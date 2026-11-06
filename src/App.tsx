import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SessionLockScreen } from '@/pages/auth/SessionLockScreen';
import { AppLayout } from '@/components/layout/AppLayout';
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
  const { state, setActiveScreen } = useAppStore();

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('screen') === 'design-system' || window.location.hash === '#design-system') {
        setActiveScreen('design_system');
      }
    }
  }, [setActiveScreen]);

  // 0. Accès direct au Design System (depuis la page de connexion, l'URL ?screen=design-system, ou l'admin)
  const isDesignSystem =
    state.activeScreen === 'design_system' ||
    (typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('screen') === 'design-system' ||
        window.location.hash === '#design-system'));

  if (isDesignSystem) {
    return <DesignSystemPage />;
  }

  // 1. Pas d'utilisateur connecté → Login
  if (!state.currentUser) {
    return <LoginPage />;
  }

  // 2. Session verrouillée → Écran de verrouillage
  if (state.isLocked) {
    return <SessionLockScreen />;
  }

  // 3. Utilisateur authentifié → Layout principal + page active
  const screen = state.activeScreen || 'dashboard';

  return (
    <AppLayout title={screenTitles[screen]}>
      <ActivePage screen={screen} />
    </AppLayout>
  );
};
