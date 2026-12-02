import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';
import { toast } from 'sonner';

export const ForcePasswordChangePage: React.FC = () => {
  const { state, changerMotDePasse, logout } = useAppStore();
  const [ancienMotDePasse, setAncienMotDePasse] = useState('');
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showAncien, setShowAncien] = useState(false);
  const [showNouveau, setShowNouveau] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!state.currentUser) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErreur(null);
    if (nouveauMotDePasse !== confirmation) {
      setErreur('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await changerMotDePasse(
        state.currentUser!.id,
        ancienMotDePasse,
        nouveauMotDePasse
      );
      if (!result.success) {
        setErreur(result.message ?? 'Impossible de modifier le mot de passe.');
        return;
      }
      toast.success('Mot de passe modifié. Bienvenue dans votre espace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full items-center justify-center bg-[#F4F6F8] p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_8px_40px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 p-1.5 dark:bg-slate-800">
            <img src={ramiaLogo} alt="" className="h-full w-full object-contain" />
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FC5A0F]/10 text-[#FC5A0F]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-[18px] font-semibold text-slate-900 dark:text-white">
            Changement de mot de passe requis
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {state.currentUser.prenom} {state.currentUser.nom}, remplacez le mot de passe temporaire
            avant de continuer.
          </p>
        </div>

        {erreur && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {erreur}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Mot de passe temporaire"
            type={showAncien ? 'text' : 'password'}
            value={ancienMotDePasse}
            onChange={(event) => setAncienMotDePasse(event.target.value)}
            prefixIcon={<KeyRound className="h-4 w-4" />}
            suffix={
              <button
                type="button"
                onClick={() => setShowAncien((value) => !value)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Afficher le mot de passe temporaire"
              >
                {showAncien ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            autoComplete="current-password"
            autoFocus
          />
          <Input
            label="Nouveau mot de passe"
            type={showNouveau ? 'text' : 'password'}
            value={nouveauMotDePasse}
            onChange={(event) => setNouveauMotDePasse(event.target.value)}
            prefixIcon={<KeyRound className="h-4 w-4" />}
            suffix={
              <button
                type="button"
                onClick={() => setShowNouveau((value) => !value)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Afficher le nouveau mot de passe"
              >
                {showNouveau ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            autoComplete="new-password"
          />
          <Input
            label="Confirmer le nouveau mot de passe"
            type={showNouveau ? 'text' : 'password'}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            prefixIcon={<KeyRound className="h-4 w-4" />}
            autoComplete="new-password"
          />
          <p className="text-[12px] text-slate-500">
            Au moins 8 caractères, avec une lettre et un chiffre.
          </p>
          <Button
            type="submit"
            variant="primary"
            className="h-10 w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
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
