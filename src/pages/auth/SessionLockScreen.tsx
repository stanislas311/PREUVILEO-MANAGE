import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Lock, LogOut } from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';

export const SessionLockScreen: React.FC = () => {
  const { state, unlockSession, logout } = useAppStore();
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initials = state.currentUser
    ? `${state.currentUser.prenom[0] || ''}${state.currentUser.nom[0] || ''}`.toUpperCase()
    : '??';

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setIsSubmitting(true);
    try {
      if (!(await unlockSession(motDePasse))) {
        setErreur('Mot de passe incorrect.');
        setMotDePasse('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full items-center justify-center bg-[#F4F6F8] p-4 dark:bg-slate-950">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_8px_40px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 p-1.5 dark:bg-slate-800">
            <img src={ramiaLogo} alt="" className="h-full w-full object-contain" />
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0071D7]/10 text-[16px] font-semibold text-[#0071D7]">
            {initials}
          </div>
          <h1 className="mt-3 text-[18px] font-semibold text-slate-900 dark:text-white">
            Session verrouillée
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {state.currentUser
              ? `${state.currentUser.prenom} ${state.currentUser.nom}`
              : 'Utilisateur'}
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-3.5">
          <Input
            label="Mot de passe"
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            prefixIcon={<Lock className="h-4 w-4" />}
            error={erreur || undefined}
            autoFocus
          />
          <Button type="submit" variant="primary" className="h-10 w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Déverrouillage…' : 'Déverrouiller'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => logout()}
            iconLeft={<LogOut size={14} />}
          >
            Se déconnecter
          </Button>
        </form>
      </div>
    </div>
  );
};
