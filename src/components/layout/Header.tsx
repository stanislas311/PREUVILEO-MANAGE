import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Search, ChevronDown, Lock, LogOut } from 'lucide-react';
import { formatDateFR } from '@/utils/dateUtils';

interface HeaderProps {
  title?: string;
}

export const Header: React.FC<HeaderProps> = ({ title }) => {
  const { state, lockSession, logout } = useAppStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const initials = state.currentUser
    ? `${state.currentUser.prenom[0] || ''}${state.currentUser.nom[0] || ''}`.toUpperCase()
    : 'MG';

  return (
    <header
      className="app-header"
      style={{
        height: '64px',
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #DDE3F0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        flexShrink: 0,
        zIndex: 40,
      }}
    >
      {/* Titre de l'écran ou vide si géré par la page */}
      <div>
        {title && (
          <h1
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: '22px',
              fontWeight: 600,
              color: '#0D204C',
            }}
          >
            {title}
          </h1>
        )}
      </div>

      {/* Barre de recherche centrale et profil */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        {/* Champ de recherche globale instantanée */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#F2F5FA',
            border: '1px solid #DDE3F0',
            borderRadius: '9999px',
            padding: '7px 16px',
            width: '280px',
          }}
        >
          <Search size={15} color="#8FA4CC" />
          <input
            type="text"
            placeholder="Rechercher dans l'agence..."
            style={{
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '13px',
              color: '#1E293B',
              width: '100%',
            }}
          />
        </div>

        {/* Bloc profil utilisateur */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '4px 8px',
              borderRadius: '8px',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: '#EAF0FB',
                color: '#1565C0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '13px',
              }}
            >
              {initials}
            </div>
            <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
              <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>
                {state.currentUser ? `${state.currentUser.prenom} ${state.currentUser.nom}, ${state.currentUser.role.nom}` : 'Mme Guei, Directrice'}
              </div>
              <div style={{ fontSize: '11px', color: '#8FA4CC' }}>
                {formatDateFR(state.config.dateReferenceSimulation)}
              </div>
            </div>
            <ChevronDown size={14} color="#8FA4CC" />
          </button>

          {/* Menu déroulant profil */}
          {dropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '48px',
                right: '0',
                width: '200px',
                backgroundColor: '#FFFFFF',
                borderRadius: '10px',
                boxShadow: '0 8px 24px rgba(13, 32, 76, 0.12)',
                border: '1px solid #DDE3F0',
                overflow: 'hidden',
                zIndex: 60,
              }}
            >
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  lockSession();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '13px',
                  color: '#1E293B',
                  borderBottom: '1px solid #F1F5F9',
                }}
              >
                <Lock size={15} color="#5A6A85" />
                <span>Verrouiller la session</span>
              </button>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '13px',
                  color: '#B83A2E',
                }}
              >
                <LogOut size={15} color="#B83A2E" />
                <span>Se déconnecter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
