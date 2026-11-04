import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ShieldCheck, Network, ArrowRight } from 'lucide-react';
import { PasswordRecoveryModal } from '@/components/modals/PasswordRecoveryModal';

export const LoginPage: React.FC = () => {
  const { login } = useAppStore();
  const [identifiant, setIdentifiant] = useState('mme.guei');
  const [motDePasse, setMotDePasse] = useState('direction2026');
  const [erreur, setErreur] = useState<string | null>(null);
  const [showRecovery, setShowRecovery] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    const res = login(identifiant, motDePasse);
    if (!res.success) {
      setErreur(res.message || 'Identifiant ou mot de passe incorrect.');
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#0D204C',
      }}
    >
      {/* 1. Zone Visuelle Gauche (Hero & Identité) */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          padding: '48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          zIndex: 10,
          background: 'linear-gradient(135deg, rgba(13, 32, 76, 0.95) 0%, rgba(15, 36, 86, 0.8) 100%)',
        }}
      >
        {/* Logo et agence */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              backgroundColor: '#FFFFFF',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              color: '#1565C0',
              fontSize: '20px',
            }}
          >
            <span style={{ color: '#D32F2F' }}>R</span>
          </div>
          <div>
            <div style={{ color: '#FFFFFF', fontWeight: 800, fontSize: '18px', letterSpacing: '0.04em' }}>
              PREUVILEO-MANAGE
            </div>
            <div style={{ color: '#8FA4CC', fontWeight: 600, fontSize: '11px', letterSpacing: '0.12em' }}>
              RAMIA GROUP SARLU · BONOUA
            </div>
          </div>
        </div>

        {/* Accroche centrale */}
        <div style={{ maxWidth: '480px' }}>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#60A5FA',
              letterSpacing: '0.1em',
              marginBottom: '14px',
              textTransform: 'uppercase',
            }}
          >
            Votre patrimoine, en confiance
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: '44px',
              fontWeight: 700,
              lineHeight: 1.15,
              color: '#FFFFFF',
              marginBottom: '20px',
            }}
          >
            Gérer sereinement.<br />Avancer ensemble.
          </h1>
          <p style={{ color: '#B8CBE8', fontSize: '15px', lineHeight: 1.6, marginBottom: '32px' }}>
            Propriétaires, logements et loyers réunis dans un espace simple. L'essentiel à portée de main, chaque jour.
          </p>

          <div style={{ display: 'flex', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#FFFFFF', fontSize: '13px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(255, 255, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={16} color="#60A5FA" />
              </div>
              <span>Vos données protégées</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#FFFFFF', fontSize: '13px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'rgba(255, 255, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Network size={16} color="#60A5FA" />
              </div>
              <span>Votre équipe connectée</span>
            </div>
          </div>
        </div>

        <div style={{ color: '#6A82AA', fontSize: '12px' }}>
          Un outil de proximité, au service de votre patrimoine.
        </div>
      </div>

      {/* 2. Zone Formulaire Droite (Carte Flottante) */}
      <div
        style={{
          width: '560px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px',
          zIndex: 20,
          background: 'linear-gradient(180deg, #091738 0%, #0D204C 100%)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '440px',
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '36px 32px',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#1565C0',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              marginBottom: '8px',
            }}
          >
            Votre espace de gestion
          </div>

          <h2
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: '28px',
              fontWeight: 700,
              color: '#0D204C',
              marginBottom: '6px',
            }}
          >
            Heureux de vous revoir.
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6A85', marginBottom: '24px' }}>
            Connectez-vous avec votre compte agence.
          </p>

          {erreur && (
            <div
              style={{
                backgroundColor: '#FAECE8',
                border: '1px solid #F1CFC8',
                color: '#B83A2E',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                marginBottom: '18px',
                fontWeight: 500,
              }}
            >
              {erreur}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Input
              label="Identifiant"
              value={identifiant}
              onChange={(e) => setIdentifiant(e.target.value)}
              placeholder="ex: mme.guei"
              required
            />

            <Input
              label="Mot de passe"
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              placeholder="••••••••••••"
              required
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '12px',
                marginTop: '4px',
              }}
            >
              <span style={{ color: '#5A6A85' }}>Compte créé par la directrice</span>
              <button
                type="button"
                onClick={() => setShowRecovery(true)}
                style={{ color: '#1565C0', fontWeight: 600, textDecoration: 'none' }}
              >
                Besoin d’aide ?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              iconRight={<ArrowRight size={18} />}
              style={{ width: '100%', marginTop: '12px' }}
            >
              Se connecter
            </Button>
          </form>

          <div
            style={{
              marginTop: '24px',
              paddingTop: '18px',
              borderTop: '1px solid #DDE3F0',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '11px',
              color: '#5A6A85',
              lineHeight: 1.4,
            }}
          >
            <Network size={16} color="#1565C0" style={{ flexShrink: 0 }} />
            <span>
              Fonctionne sur le réseau local de l'agence, même sans connexion internet.
            </span>
          </div>
        </div>
      </div>

      {showRecovery && <PasswordRecoveryModal onClose={() => setShowRecovery(false)} />}
    </div>
  );
};
