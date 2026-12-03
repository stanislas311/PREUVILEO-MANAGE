import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { User, Lock, Eye, EyeOff, Check } from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';
import { media } from '@/data/media';
import { toast } from 'sonner';
import { isApiConfigured } from '@/api/client';

export const LoginPage: React.FC = () => {
  const { login, loginDemo } = useAppStore();

  const [identifiant, setIdentifiant] = useState(isApiConfigured() ? '' : 'direction.demo');
  const [motDePasse, setMotDePasse] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [erreurIdentifiant, setErreurIdentifiant] = useState<string | null>(null);
  const [erreurMotDePasse, setErreurMotDePasse] = useState<string | null>(null);
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null);
  const [tempsBloque, setTempsBloque] = useState(0);
  const [showDemoSelector, setShowDemoSelector] = useState(false);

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

  const handleSelectDemoRole = async (roleKey: 'directrice' | 'gestionnaire' | 'agent') => {
    setShowDemoSelector(false);
    setErreurGenerale(null);
    setIsSubmitting(true);
    try {
      const res = await loginDemo(roleKey);
      if (!res.success) {
        setErreurGenerale(res.message || 'Impossible d’ouvrir la session de démonstration.');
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
          {/* Panneau gauche — identité douce */}
          <div className="relative hidden flex-col justify-between bg-[#F8FAFC] p-8 dark:bg-slate-950/50 lg:flex lg:p-10">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm dark:bg-slate-800">
                  <img src={ramiaLogo} alt="RAMIA" className="h-full w-full object-contain" />
                </div>
                <div>
                  <div className="text-[14px] font-semibold text-slate-900 dark:text-white">
                    PREUVILEO <span className="text-[#FC5A0F]">MANAGE</span>
                  </div>
                  <div className="text-[12px] text-slate-500">RAMIA GROUP · Bonoua</div>
                </div>
              </div>

              <h1 className="mt-10 text-[28px] font-semibold leading-tight text-slate-900 dark:text-white">
                Gérez vos biens
                <br />
                en toute sérénité
              </h1>
              <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-slate-600 dark:text-slate-400">
                Loyers, quittances, mandats et suivi locatif — votre agence dans un outil clair et
                local.
              </p>

              <ul className="mt-6 space-y-2.5">
                {[
                  'Suivi des loyers et alertes',
                  'Quittances séquentielles',
                  'Relevés avant le 15',
                ].map((t) => (
                  <li
                    key={t}
                    className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-slate-300"
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-2">
              {[media.loginHero, media.interiorSalon, media.loginAlt].map((src) => (
                <div
                  key={src}
                  className="aspect-square overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700"
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Formulaire */}
          <div className="flex flex-col justify-center p-7 sm:p-9 lg:p-10">
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 p-1 dark:bg-slate-800">
                <img src={ramiaLogo} alt="RAMIA" className="h-full w-full object-contain" />
              </div>
              <div className="text-[14px] font-semibold text-slate-900 dark:text-white">
                PREUVILEO <span className="text-[#FC5A0F]">MANAGE</span>
              </div>
            </div>

            <h2 className="text-[24px] font-semibold text-slate-900 dark:text-white">Connexion</h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Accédez à votre espace de gestion locative
            </p>

            {erreurGenerale && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {erreurGenerale}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3.5">
              <Input
                label="Identifiant"
                placeholder="ex · direction.demo"
                value={identifiant}
                onChange={(e) => {
                  setIdentifiant(e.target.value);
                  setErreurIdentifiant(null);
                }}
                prefixIcon={<User className="h-4 w-4" />}
                error={erreurIdentifiant || undefined}
                disabled={tempsBloque > 0}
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
                disabled={tempsBloque > 0}
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between text-[13px]">
                <label className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                  />
                  Se souvenir de moi
                </label>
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
                disabled={tempsBloque > 0 || isSubmitting}
              >
                {tempsBloque > 0
                  ? `Compte bloqué (${tempsBloque}s)`
                  : isSubmitting
                    ? 'Connexion…'
                    : 'Se connecter'}
              </Button>

              {!isApiConfigured() && (
                <>
                  <div className="relative my-1 text-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200 dark:border-slate-700" />
                    </div>
                    <span className="relative bg-white px-2 text-[12px] text-slate-400 dark:bg-slate-900">
                      ou
                    </span>
                  </div>

                  <div className="relative">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => setShowDemoSelector(!showDemoSelector)}
                    >
                      Mode démonstration
                    </Button>
                    {showDemoSelector && (
                      <div className="absolute bottom-full left-0 right-0 z-20 mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-float dark:border-slate-700 dark:bg-slate-900">
                        {(
                          [
                            ['directrice', 'Clarisse N’Guessan', 'Directrice'],
                            ['gestionnaire', 'Armand Yapi', 'Gestionnaire'],
                            ['agent', 'Aya Kouassi', 'Agent'],
                          ] as const
                        ).map(([key, name, role]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleSelectDemoRole(key)}
                            className="flex w-full flex-col px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <span className="text-[13px] font-medium text-slate-900 dark:text-white">
                              {name}
                            </span>
                            <span className="text-[12px] text-slate-500">{role}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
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
