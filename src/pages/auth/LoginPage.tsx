import React, { useState, useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
} from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';
import loginResidenceImg from '@/assets/images/login-residence.webp';

export const LoginPage: React.FC = () => {
  const { login } = useAppStore();

  const [identifiant, setIdentifiant] = useState('mme.guei');
  const [motDePasse, setMotDePasse] = useState('direction2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Messages d'erreur et validation
  const [erreurIdentifiant, setErreurIdentifiant] = useState<string | null>(null);
  const [erreurMotDePasse, setErreurMotDePasse] = useState<string | null>(null);
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null);

  // Blocage temporaire
  const [tempsBloque, setTempsBloque] = useState<number>(0);

  // Sélecteur Mode Démo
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
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#004DA0] via-[#0071D7] to-[#002B60] overflow-hidden select-none font-sans">
      {/* Halo d'ambiance discret */}
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-white/5 rounded-full blur-[140px] pointer-events-none" />

      {/* CARTE CENTRALE (92% largeur, 88% hauteur) */}
      <div className="relative w-[92vw] h-[88vh] max-w-[1360px] max-h-[820px] bg-white rounded-[28px] lg:rounded-[32px] shadow-2xl grid grid-cols-1 lg:grid-cols-2 overflow-hidden border border-white/20">
        
        {/* =========================================================================
            PANNEAU GAUCHE : IDENTITÉ VISUELLE, GRANDS CERCLES & PHOTO DÉDIÉE
            ========================================================================= */}
        <div className="relative bg-gradient-to-br from-[#0062C0] via-[#0071D7] to-[#003978] p-8 lg:p-12 text-white flex flex-col justify-between overflow-hidden">
          
          {/* Quart de cercle supérieur gauche */}
          <div className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />

          {/* Grand cercle débordant sur la moitié droite (comme sur la maquette de référence) */}
          <div className="absolute -right-36 top-1/2 -translate-y-1/2 w-[480px] h-[480px] rounded-full bg-gradient-to-tr from-[#004DA0] to-[#0080FF] shadow-2xl opacity-90 pointer-events-none" />

          {/* Grand cercle contenant la photo de résidence sans chevauchement avec le texte */}
          <div className="absolute bottom-6 left-8 w-48 h-48 lg:w-56 lg:h-56 rounded-full overflow-hidden border-4 border-white/30 shadow-xl pointer-events-none">
            <img
              src={loginResidenceImg}
              alt="Résidence Bonoua"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#0071D7]/20 mix-blend-multiply" />
          </div>

          {/* Sphère décorative 3D inférieure droite */}
          <div className="absolute bottom-10 right-10 w-32 h-32 rounded-full bg-gradient-to-br from-[#38A4F8] via-[#0071D7] to-[#002654] shadow-lg border border-white/15 pointer-events-none" />

          {/* CONTENU HAUT & MILIEU (Dégagé de la photo) */}
          <div className="relative z-10 flex flex-col gap-6 max-w-lg">
            {/* Logo officiel RAMIA GROUP */}
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-white p-1.5 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src={ramiaLogo}
                  alt="RAMIA GROUP SARLU"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="leading-tight">
                <div className="text-base font-semibold tracking-normal text-white">
                  PREUVILEO <span className="text-[#FC5A0F]">MANAGE</span>
                </div>
                <div className="text-[13px] text-white/80 font-normal">
                  Système de gestion locative
                </div>
              </div>
            </div>

            {/* Titres & Présentation */}
            <div className="space-y-2 mt-2">
              <h1 className="text-3xl lg:text-4xl font-semibold text-white tracking-normal leading-tight">
                Bienvenue
              </h1>
              <div className="text-sm font-medium text-white/90">
                RAMIA GROUP SARLU · Gestion locative, Bonoua
              </div>
              <p className="text-sm text-white/90 leading-relaxed pt-1">
                Plateforme de gestion locative pour sécuriser les encaissements, éditer les quittances certifiées et suivre vos mandats.
              </p>
            </div>

            {/* 3 Points forts : simples lignes avec icône de coche */}
            <div className="flex flex-col gap-2.5 pt-2">
              <div className="flex items-center gap-3 text-white text-[13px] font-medium">
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-white stroke-[2.5]" />
                </span>
                <span>Suivi des loyers & alertes automatiques d'échéances</span>
              </div>

              <div className="flex items-center gap-3 text-white text-[13px] font-medium">
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-white stroke-[2.5]" />
                </span>
                <span>Quittances certifiées à numérotation séquentielle</span>
              </div>

              <div className="flex items-center gap-3 text-white text-[13px] font-medium">
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-white stroke-[2.5]" />
                </span>
                <span>Relevés propriétaires & versements avant le 15</span>
              </div>
            </div>
          </div>

          {/* Pied du panneau gauche (placé à droite de la photo) */}
          <div className="relative z-10 self-end flex items-center gap-2 text-[13px] text-white/85 pt-4">
            <ShieldCheck className="w-4 h-4 text-white" />
            <span>Application 100% autonome sur réseau local</span>
          </div>
        </div>

        {/* =========================================================================
            PANNEAU DROIT : FORMULAIRE ÉPURÉ STANDARD STRIPE / LINEAR
            ========================================================================= */}
        <div className="relative bg-white p-8 lg:p-14 flex flex-col justify-between overflow-hidden">
          
          {/* Quart de cercle décoratif en bas à droite */}
          <div className="absolute -bottom-12 -right-12 w-48 h-48 rounded-tl-full bg-[#0071D7]/10 pointer-events-none" />

          {/* En-tête formulaire */}
          <div className="space-y-1">
            <h2 className="text-2xl lg:text-3xl font-semibold text-slate-900 tracking-normal">
              Connexion
            </h2>
            <p className="text-sm text-slate-500">
              Accédez à votre espace sécurisé de gestion locative.
            </p>
          </div>

          {/* Message d'erreur générale */}
          {erreurGenerale && (
            <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
              <span>{erreurGenerale}</span>
            </div>
          )}

          {/* Formulaire */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 my-auto py-2">
            {/* Champ Identifiant */}
            <Input
              label="Identifiant"
              placeholder="ex: mme.guei"
              value={identifiant}
              onChange={(e) => {
                setIdentifiant(e.target.value);
                setErreurIdentifiant(null);
              }}
              prefixIcon={<User className="w-4 h-4 text-slate-400" />}
              error={erreurIdentifiant || undefined}
              disabled={tempsBloque > 0}
              autoComplete="username"
            />

            {/* Champ Mot de passe */}
            <Input
              label="Mot de passe"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••••••"
              value={motDePasse}
              onChange={(e) => {
                setMotDePasse(e.target.value);
                setErreurMotDePasse(null);
              }}
              prefixIcon={<Lock className="w-4 h-4 text-slate-400" />}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[13px] font-medium text-slate-500 hover:text-slate-800 transition-colors px-1"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              }
              error={erreurMotDePasse || undefined}
              disabled={tempsBloque > 0}
              autoComplete="current-password"
            />

            {/* Ligne : Se souvenir de moi & Mot de passe oublié */}
            <div className="flex items-center justify-between text-[13px] pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer font-normal text-slate-600 hover:text-slate-900 transition-colors">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                />
                <span>Se souvenir de moi</span>
              </label>

              <button
                type="button"
                onClick={() => alert("Récupération de mot de passe : Veuillez vous adresser à Mme Guei, directrice de l'agence, pour réinitialiser vos accès sécurisés.")}
                className="font-medium text-[#0071D7] hover:underline transition-colors"
              >
                Mot de passe oublié ?
              </button>
            </div>

            {/* Bouton principal de connexion */}
            <Button
              type="submit"
              variant="default"
              size="lg"
              disabled={tempsBloque > 0}
              className="w-full h-11 bg-[#002B60] hover:bg-[#001D40] active:bg-[#001530] text-white shadow-xs font-medium text-sm rounded-lg transition-colors mt-1"
            >
              {tempsBloque > 0 ? `Compte bloqué (${tempsBloque}s)` : 'Se connecter'}
            </Button>

            {/* Séparateur « ou » */}
            <div className="relative my-1 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[13px]">
                <span className="bg-white px-3 text-slate-400 font-normal">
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
                className="w-full h-10 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 bg-white rounded-lg font-medium text-sm shadow-xs transition-colors"
              >
                Mode démonstration (Accès rapide)
              </Button>

              {/* Menu déroulant de sélection des rôles en mode démo */}
              {showDemoSelector && (
                <div className="absolute bottom-full left-0 right-0 mb-2 p-2 bg-white rounded-lg shadow-md border border-slate-200 z-30 flex flex-col gap-1">
                  <div className="text-[12px] font-medium text-slate-400 px-3 py-1">
                    Profils pré-configurés :
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('directrice')}
                    className="flex items-center justify-between p-2.5 rounded-md hover:bg-slate-50 text-left transition-colors text-[13px]"
                  >
                    <div>
                      <div className="font-medium text-slate-900">Mme Guei (Directrice)</div>
                      <div className="text-slate-500 text-[12px]">Accès complet</div>
                    </div>
                    <span className="text-[12px] font-medium text-[#0071D7] bg-blue-50 px-2 py-0.5 rounded">Direction</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('gestionnaire')}
                    className="flex items-center justify-between p-2.5 rounded-md hover:bg-slate-50 text-left transition-colors text-[13px]"
                  >
                    <div>
                      <div className="font-medium text-slate-900">Alain Kouamé (Gestionnaire)</div>
                      <div className="text-slate-500 text-[12px]">5 propriétés assignées</div>
                    </div>
                    <span className="text-[12px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">Gestion</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDemoRole('agent')}
                    className="flex items-center justify-between p-2.5 rounded-md hover:bg-slate-50 text-left transition-colors text-[13px]"
                  >
                    <div>
                      <div className="font-medium text-slate-900">Agent d'accueil</div>
                      <div className="text-slate-500 text-[12px]">Consultation & encaissements</div>
                    </div>
                    <span className="text-[12px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">Accueil</span>
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Pied du panneau droit */}
          <div className="pt-2 text-center text-[13px] text-slate-500">
            <span>Pas de compte ? </span>
            <span className="font-medium text-slate-700">Contactez la directrice de l'agence</span>
          </div>
        </div>

      </div>
    </div>
  );
};
