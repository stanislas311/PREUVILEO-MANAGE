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
    default:
      return <DashboardPage />;
  }
}

export const App: React.FC = () => {
  const { state } = useAppStore();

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
