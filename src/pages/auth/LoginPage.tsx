import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { isApiConfigured } from '@/api/client';

export const LoginPage: React.FC = () => {
  const { login } = useAppStore();

  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [erreurIdentifiant, setErreurIdentifiant] = useState<string | null>(null);
  const [erreurMotDePasse, setErreurMotDePasse] = useState<string | null>(null);
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null);
  const [tempsBloque, setTempsBloque] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (tempsBloque > 0) {
      timer = setInterval(() => setTempsBloque((p) => Math.max(0, p - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [tempsBloque]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreurIdentifiant(null);
    setErreurMotDePasse(null);
    setErreurGenerale(null);

    let hasError = false;
    if (!identifiant.trim()) {
      setErreurIdentifiant("L'identifiant est obligatoire");
      hasError = true;
    }
    if (!motDePasse) {
      setErreurMotDePasse('Le mot de passe est obligatoire');
      hasError = true;
    }
    if (hasError) return;

    if (tempsBloque > 0) {
      setErreurGenerale(`Trop d'échecs. Patientez ${tempsBloque}s.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(identifiant, motDePasse);
      if (!res.success) {
        setErreurGenerale(res.message || 'Identifiant ou mot de passe incorrect.');
        if (res.message?.includes('bloqué') || res.message?.includes('tentatives')) {
          setTempsBloque(30);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-[#F4F6F8] dark:bg-slate-950">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 animate-float-slow rounded-full bg-[#0071D7]/10 blur-2xl dark:bg-[#0071D7]/20"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 animate-float-reverse rounded-full bg-[#FC5A0F]/10 blur-2xl"
      />

      <div className="relative z-10 flex h-full w-full items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          className="grid w-full max-w-[960px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_40px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[1.05fr_0.95fr]"
        >
          <div className="relative hidden flex-col justify-between bg-[#F8FAFC] p-8 dark:bg-slate-950/50 lg:flex lg:p-10">
            <div>
              <div className="text-[14px] font-semibold text-slate-900 dark:text-white">
                PREUVILEO <span className="text-[#FC5A0F]">MANAGE</span>
              </div>

              <h1 className="mt-10 text-[28px] font-semibold leading-tight text-slate-900 dark:text-white">
                Gestion immobilière
                <br />
                centralisée
              </h1>
              <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-slate-600 dark:text-slate-400">
                Connectez-vous pour accéder aux données de votre espace.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center p-7 sm:p-9 lg:p-10">
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="text-[14px] font-semibold text-slate-900 dark:text-white">
                PREUVILEO <span className="text-[#FC5A0F]">MANAGE</span>
              </div>
            </div>

            <h2 className="text-[24px] font-semibold text-slate-900 dark:text-white">Connexion</h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Accédez à votre espace de gestion locative
            </p>

            {!isApiConfigured() && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                Connexion au service impossible. Contactez l’administrateur.
              </div>
            )}

            {erreurGenerale && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {erreurGenerale}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3.5">
              <Input
                label="Identifiant"
                placeholder="Identifiant"
                value={identifiant}
                onChange={(e) => {
                  setIdentifiant(e.target.value);
                  setErreurIdentifiant(null);
                }}
                prefixIcon={<User className="h-4 w-4" />}
                error={erreurIdentifiant || undefined}
                disabled={!isApiConfigured() || tempsBloque > 0}
                autoComplete="username"
              />

              <Input
                label="Mot de passe"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                value={motDePasse}
                onChange={(e) => {
                  setMotDePasse(e.target.value);
                  setErreurMotDePasse(null);
                }}
                prefixIcon={<Lock className="h-4 w-4" />}
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-slate-400 hover:text-slate-700"
                    tabIndex={-1}
                    aria-label="Afficher le mot de passe"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                error={erreurMotDePasse || undefined}
                disabled={!isApiConfigured() || tempsBloque > 0}
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between text-[13px]">
                <button
                  type="button"
                  className="font-medium text-[#0071D7] hover:underline"
                  onClick={() =>
                    toast.info("Contactez la directrice pour réinitialiser l'accès.")
                  }
                >
                  Mot de passe oublié ?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="mt-1 h-10 w-full"
                disabled={!isApiConfigured() || tempsBloque > 0 || isSubmitting}
              >
                {tempsBloque > 0
                  ? `Compte bloqué (${tempsBloque}s)`
                  : isSubmitting
                    ? 'Connexion…'
                    : 'Se connecter'}
              </Button>

            </form>

            <p className="mt-6 text-center text-[12px] text-slate-500">
              Pas de compte ? Contactez la directrice de l&apos;agence
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
