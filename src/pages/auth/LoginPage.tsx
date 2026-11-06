import React, { useState, useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Building2,
  FileCheck2,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';
import loginResidenceImg from '@/assets/images/login-residence.webp';

export const LoginPage: React.FC = () => {
  const { login, setActiveScreen } = useAppStore();

  const [identifiant, setIdentifiant] = useState('mme.guei');
  const [motDePasse, setMotDePasse] = useState('direction2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Messages d'erreur et états de validation
  const [erreurIdentifiant, setErreurIdentifiant] = useState<string | null>(null);
  const [erreurMotDePasse, setErreurMotDePasse] = useState<string | null>(null);
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null);

  // Blocage temporaire avec compte à rebours
  const [tempsBloque, setTempsBloque] = useState<number>(0);

  // Modal / Sélecteur Mode Démo
  const [showDemoSelector, setShowDemoSelector] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (tempsBloque > 0) {
      timer = setInterval(() => {
        setTempsBloque((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [tempsBloque]);

  const handleSubmit = (e: React.FormEvent) => {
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
      setErreurGenerale(`Trop d'échecs. Veuillez patienter ${tempsBloque}s avant de réessayer.`);
      return;
    }

    const res = login(identifiant, motDePasse);
    if (!res.success) {
      setErreurGenerale(res.message || 'Identifiant ou mot de passe incorrect.');
      // Si compte bloqué ou répétition, déclencher le compte à rebours
      if (res.message?.includes('bloqué') || res.message?.includes('tentatives')) {
        setTempsBloque(30);
      }
    }
  };

  const handleSelectDemoRole = (roleKey: 'directrice' | 'gestionnaire' | 'agent') => {
    if (roleKey === 'directrice') {
      setIdentifiant('mme.guei');
      setMotDePasse('direction2026');
    } else if (roleKey === 'gestionnaire') {
      setIdentifiant('alain.k');
      setMotDePasse('gestion2026');
    } else {
      setIdentifiant('agent.bonoua');
      setMotDePasse('bonoua2026');
    }
    setShowDemoSelector(false);
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 lg:p-8 bg-gradient-to-br from-[#004DA0] via-[#0071D7] to-[#002B60] overflow-hidden select-none font-sans">
      {/* Halo lumineux d'ambiance en arrière-plan */}
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-brand-400/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-accent-500/15 rounded-full blur-[140px] pointer-events-none" />

      {/* GRANDE CARTE CENTRALE (Format 16:9 optimisé, coins 28px, ombre douce) */}
      <div className="relative w-full max-w-[1240px] min-h-[640px] max-h-[760px] bg-white rounded-[28px] lg:rounded-[32px] shadow-2xl shadow-brand-950/40 grid grid-cols-1 lg:grid-cols-2 overflow-hidden border border-white/20">
        
        {/* =========================================================================
            PANNEAU GAUCHE : COULEUR DE MARQUE + FORMES 3D + PHOTO + AVANTAGES
            ========================================================================= */}
        <div className="relative bg-gradient-to-br from-[#0069CC] via-[#0071D7] to-[#003978] p-8 lg:p-12 text-white flex flex-col justify-between overflow-hidden">
          
          {/* Formes sphériques décoratives superposées en dégradé avec effet de volume */}
          
          {/* Quart de cercle dans le coin supérieur gauche */}
          <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-white/10 blur-[1px] pointer-events-none" />

          {/* Grand cercle en arrière-plan débordant sur la moitié droite */}
          <div className="absolute -right-32 top-1/2 -translate-y-1/2 w-[460px] h-[460px] rounded-full bg-gradient-to-tr from-[#0055B3] to-[#0080FF] shadow-2xl shadow-brand-950/30 opacity-90 pointer-events-none transition-transform duration-1000 motion-safe:animate-float-slow" />

          {/* Sphère inférieure gauche avec vraie photo d'immeuble ivoirien recouverte d'un voile bleu */}
          <div className="absolute -bottom-10 left-6 w-44 h-44 rounded-full overflow-hidden shadow-2xl border-4 border-white/25 pointer-events-none motion-safe:animate-float-reverse">
            <img
              src={loginResidenceImg}
              alt="Résidence contemporaine Bonoua"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-brand-600/40 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-900/60 to-transparent" />
          </div>

          {/* Sphère inférieure droite avec dégradé de volume 3D */}
          <div className="absolute bottom-6 right-8 w-32 h-32 rounded-full bg-gradient-to-br from-[#38A4F8] via-[#0071D7] to-[#002654] shadow-xl border border-white/20 pointer-events-none" />

          {/* CONTENU DU PANNEAU GAUCHE */}
          <div className="relative z-10 flex flex-col gap-6">
            {/* Logo officiel RAMIA GROUP */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-lg shadow-black/10 flex items-center justify-center shrink-0">
                <img
                  src={ramiaLogo}
                  alt="RAMIA GROUP SARLU"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="leading-tight">
                <div className="font-extrabold text-lg tracking-wider text-white">
                  PREUVILEO<span className="text-accent-400 font-bold ml-1">MANAGE</span>
                </div>
                <div className="text-[10px] tracking-widest uppercase font-bold text-brand-200">
                  Système de gestion locative
                </div>
              </div>
            </div>

            {/* Titres & Accroche */}
            <div className="mt-4">
              <h1 className="text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Bienvenue
              </h1>
              <div className="text-xs lg:text-sm font-bold tracking-widest text-brand-200 uppercase mt-2">
                RAMIA GROUP SARLU · Gestion locative, Bonoua
              </div>
              <p className="text-sm lg:text-[15px] text-brand-100/90 leading-relaxed mt-3 max-w-md">
                Votre plateforme de gestion locative tout-en-un pour sécuriser les encaissements, éditer les quittances certifiées et suivre vos mandats en toute sérénité.
              </p>
            </div>

            {/* 3 Points forts avec icônes */}
            <div className="grid grid-cols-1 gap-3.5 mt-2 max-w-sm">
              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/15">
                <div className="w-8 h-8 rounded-lg bg-brand-400/25 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white">
                  Suivi des loyers & alertes automatiques d'échéances
                </span>
              </div>

              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/15">
                <div className="w-8 h-8 rounded-lg bg-accent-500/30 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4 text-accent-300" />
                </div>
                <span className="text-xs font-semibold text-white">
                  Quittances certifiées à numérotation séquentielle
                </span>
              </div>

              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/15">
                <div className="w-8 h-8 rounded-lg bg-emerald-400/25 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-emerald-300" />
                </div>
                <span className="text-xs font-semibold text-white">
                  Relevés propriétaires & versements avant le 15
                </span>
              </div>
            </div>
          </div>

          {/* Pied du panneau gauche */}
          <div className="relative z-10 flex items-center gap-2 text-xs text-brand-200/80 pt-4">
            <ShieldCheck className="w-4 h-4 text-accent-400" />
            <span>Application 100% autonome sur réseau local agence</span>
          </div>
        </div>

        {/* =========================================================================
            PANNEAU DROIT : FORMULAIRE DE CONNEXION ÉPURÉ STANDARD STRIPE / LINEAR
            ========================================================================= */}
        <div className="relative bg-white p-8 lg:p-14 flex flex-col justify-between overflow-hidden">
          
          {/* Quart de cercle décoratif dans le coin inférieur droit */}
          <div className="absolute -bottom-16 -right-16 w-52 h-52 rounded-tl-full bg-brand-500/10 pointer-events-none" />

          {/* En-tête formulaire */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
                Connexion
              </h2>
              {/* Raccourci vers la page Design System pour inspection client */}
              <button
                type="button"
                onClick={() => setActiveScreen('design_system')}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-200/60 transition-colors flex items-center gap-1.5"
                title="Consulter le Design System et la palette de marque"
              >
                <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                <span>Design System</span>
              </button>
            </div>
            <p className="text-sm text-slate-500 mt-1.5">
              Accédez à votre espace sécurisé de gestion locative.
            </p>
          </div>

          {/* Message d'erreur générale */}
          {erreurGenerale && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span>{erreurGenerale}</span>
            </div>
          )}

          {/* FORMULAIRE */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-6">
            {/* Champ Identifiant */}
            <Input
              label="Identifiant"
              placeholder="ex: mme.guei"
              value={identifiant}
              onChange={(e) => {
                setIdentifiant(e.target.value);
                setErreurIdentifiant(null);
              }}
              prefixIcon={<User className="w-4 h-4" />}
              error={erreurIdentifiant || undefined}
              disabled={tempsBloque > 0}
              autoComplete="username"
            />

            {/* Champ Mot de passe avec Afficher / Masquer */}
            <Input
              label="Mot de passe"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••••••"
              value={motDePasse}
              onChange={(e) => {
                setMotDePasse(e.target.value);
                setErreurMotDePasse(null);
              }}
              prefixIcon={<Lock className="w-4 h-4" />}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs font-bold text-brand-600 hover:text-brand-800 transition-colors px-1"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 text-slate-500" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-500" />
                  )}
                </button>
              }
              error={erreurMotDePasse || undefined}
              disabled={tempsBloque > 0}
              autoComplete="current-password"
            />

            {/* Ligne : Se souvenir de moi & Mot de passe oublié */}
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-600 hover:text-slate-900 transition-colors">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 rounded"
                />
                <span>Se souvenir de moi</span>
              </label>

              <button
                type="button"
                onClick={() => alert("Récupération de mot de passe : Veuillez vous adresser à Mme Guei, directrice de l'agence, pour réinitialiser vos accès sécurisés.")}
                className="font-semibold text-brand-600 hover:text-brand-800 hover:underline transition-colors"
              >
                Mot de passe oublié ?
              </button>
            </div>

            {/* Gros bouton plein pleine largeur très arrondi couleur foncée */}
            <Button
              type="submit"
              variant="default"
              size="lg"
              disabled={tempsBloque > 0}
              className="w-full bg-[#002B60] hover:bg-[#001D40] active:bg-[#001530] text-white shadow-lg shadow-brand-950/20 font-bold text-base h-12 lg:h-14 rounded-2xl transition-all"
            >
              {tempsBloque > 0 ? `Compte bloqué (${tempsBloque}s)` : 'Se connecter'}
            </Button>

            {/* Séparateur « ou » */}
            <div className="relative my-2 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-3 text-slate-400 font-bold tracking-wider">
                  ou
                </span>
              </div>
            </div>

            {/* Bouton secondaire Mode Démonstration */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowDemoSelector(!showDemoSelector)}
                className="w-full border-2 border-slate-200 hover:border-brand-500 hover:text-brand-600 rounded-xl h-12 font-bold text-slate-700 bg-white transition-all"
              >
                Mode démonstration (Accès rapide)
              </Button>

              {/* Menu déroulant de sélection des rôles en mode démo */}
              {showDemoSelector && (
                <div className="absolute bottom-full left-0 right-0 mb-2 p-2 bg-white rounded-2xl shadow-float border border-slate-200 z-30 flex flex-col gap-1 animate-fade-in">
                  <div className="text-[11px] font-bold text-slate-400 px-3 py-1 uppercase tracking-wider">
                    Sélectionnez un profil pré-configuré :
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('directrice')}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-brand-50 text-left transition-colors text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">Mme Guei (Directrice)</div>
                      <div className="text-slate-500 text-[11px]">Accès total à tous les modules</div>
                    </div>
                    <span className="text-[10px] font-bold text-brand-600 bg-brand-100/60 px-2 py-0.5 rounded-md">Direction</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('gestionnaire')}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-brand-50 text-left transition-colors text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">Alain Kouamé (Gestionnaire)</div>
                      <div className="text-slate-500 text-[11px]">Périmètre : 5 propriétés autorisées</div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">Gestion</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('agent')}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-brand-50 text-left transition-colors text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">Agent d'accueil</div>
                      <div className="text-slate-500 text-[11px]">Consultation & saisie élémentaire</div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">Accueil</span>
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Pied du panneau droit */}
          <div className="pt-4 text-center text-xs text-slate-500">
            <span>Pas de compte ? </span>
            <span className="font-semibold text-slate-700">Contactez la directrice de l'agence</span>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Les accès sont nominatifs et créés par la direction de RAMIA GROUP.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
