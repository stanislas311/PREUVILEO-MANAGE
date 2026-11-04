import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Lock, ArrowRight, LogOut } from 'lucide-react';

/**
 * Écran de verrouillage de session.
 * S'affiche lorsque l'utilisateur verrouille manuellement sa session
 * ou après une période d'inactivité (paramètre config.delaiVerrouillageMinutes).
 */
export const SessionLockScreen: React.FC = () => {
  const { state, unlockSession, logout } = useAppStore();
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  const initials = state.currentUser
    ? `${state.currentUser.prenom[0] || ''}${state.currentUser.nom[0] || ''}`.toUpperCase()
    : '??';

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    const success = unlockSession(motDePasse);
    if (!success) {
      setErreur('Mot de passe incorrect.');
      setMotDePasse('');
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        width: '100vw',
        backgroundColor: '#0D204C',
        position: 'relative',
      }}
    >
      {/* Carte de déverrouillage */}
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: '40px 32px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          textAlign: 'center',
        }}
      >
        {/* Icône de verrouillage */}
        <div
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            backgroundColor: '#EAF0FB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
          }}
        >
          <Lock size={30} color="#1565C0" />
        </div>

        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: '24px',
            fontWeight: 700,
            color: '#0D204C',
            marginBottom: '4px',
          }}
        >
          Session verrouillée
        </h2>

        {/* Identité utilisateur */}
        <div style={{ marginBottom: '24px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '12px',
              padding: '8px 16px',
              backgroundColor: '#F4F6FB',
              borderRadius: '9999px',
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: '#EAF0FB',
                color: '#1565C0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '12px',
              }}
            >
              {initials}
            </div>
            <span style={{ fontWeight: 600, fontSize: '14px', color: '#0D204C' }}>
              {state.currentUser ? `${state.currentUser.prenom} ${state.currentUser.nom}` : 'Utilisateur'}
            </span>
          </div>
        </div>

        {/* Message d'erreur */}
        {erreur && (
          <div
            style={{
              backgroundColor: '#FAECE8',
              border: '1px solid #F1CFC8',
              color: '#B83A2E',
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              marginBottom: '16px',
              fontWeight: 500,
            }}
          >
            {erreur}
          </div>
        )}

        {/* Formulaire de déverrouillage */}
        <form onSubmit={handleUnlock} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Input
            label="Mot de passe"
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            placeholder="••••••••••••"
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            iconRight={<ArrowRight size={18} />}
            style={{ width: '100%' }}
          >
            Déverrouiller
          </Button>
        </form>

        {/* Lien déconnexion */}
        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #DDE3F0' }}>
          <button
            onClick={logout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              color: '#5A6A85',
              fontWeight: 500,
            }}
          >
            <LogOut size={14} />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    </div>
  );
};
