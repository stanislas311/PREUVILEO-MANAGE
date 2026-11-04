import React from 'react';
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
  Network,
} from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

export const Sidebar: React.FC = () => {
  const { state, setActiveScreen } = useAppStore();

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard size={18} /> },
    { id: 'owners', label: 'Propriétaires', icon: <Building2 size={18} /> },
    { id: 'tenants', label: 'Locataires', icon: <Users size={18} /> },
    { id: 'rents', label: 'Loyers', icon: <Wallet size={18} /> },
    { id: 'disbursements', label: 'Versements', icon: <ArrowLeftRight size={18} /> },
    { id: 'arrears', label: 'Impayés', icon: <AlertTriangle size={18} />, badge: 20 },
    { id: 'works', label: 'Travaux', icon: <Wrench size={18} /> },
    { id: 'vacancies', label: 'Vacants', icon: <Home size={18} /> },
    { id: 'administration', label: 'Administration', icon: <ShieldCheck size={18} /> },
    { id: 'settings', label: 'Paramètres', icon: <Settings size={18} /> },
  ];

  return (
    <aside
      className="app-sidebar"
      style={{
        width: '240px',
        backgroundColor: '#0D204C',
        color: '#8FA4CC',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        userSelect: 'none',
        flexShrink: 0,
      }}
    >
      {/* En-tête de la Sidebar avec Logo */}
      <div
        style={{
          padding: '20px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            backgroundColor: '#FFFFFF',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            color: '#1565C0',
            fontSize: '18px',
            flexShrink: 0,
          }}
        >
          <span style={{ color: '#D32F2F' }}>R</span>
        </div>
        <div>
          <div style={{ color: '#FFFFFF', fontWeight: 800, fontSize: '15px', letterSpacing: '0.04em' }}>
            PREUVILEO
          </div>
          <div style={{ color: '#8FA4CC', fontWeight: 600, fontSize: '10px', letterSpacing: '0.18em' }}>
            MANAGE
          </div>
        </div>
      </div>

      {/* Navigation principale */}
      <nav style={{ flex: 1, padding: '14px 10px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {navItems.map((item) => {
          const isActive =
            state.activeScreen === item.id ||
            (item.id === 'owners' && state.activeScreen === 'property_detail') ||
            (item.id === 'tenants' && state.activeScreen === 'tenant_detail');

          return (
            <button
              key={item.id}
              onClick={() => setActiveScreen(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: isActive ? '#1565C0' : 'transparent',
                color: isActive ? '#FFFFFF' : '#8FA4CC',
                fontWeight: isActive ? 600 : 500,
                fontSize: '13px',
                textAlign: 'left',
                width: '100%',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = '#162D66';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span
                  style={{
                    backgroundColor: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)',
                    color: isActive ? '#1565C0' : '#FFFFFF',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: '9999px',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pied de la Sidebar */}
      <div
        style={{
          padding: '16px',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
          backgroundColor: '#091838',
        }}
      >
        <div style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '12px' }}>
          RAMIA GROUP SARLU
        </div>
        <div style={{ color: '#8FA4CC', fontSize: '11px', marginTop: '2px' }}>
          Gestion immobilière · Bonoua
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            marginTop: '8px',
            color: '#60A5FA',
            fontSize: '11px',
            fontWeight: 500,
          }}
        >
          <Network size={13} />
          <span>Réseau local connecté</span>
        </div>
      </div>
    </aside>
  );
};
