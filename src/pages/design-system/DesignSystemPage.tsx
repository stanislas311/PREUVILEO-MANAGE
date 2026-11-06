import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Search,
  Mail,
  Sparkles,
  Sliders,
  DollarSign,
  Info,
  PanelRightOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import ramiaIcon from '@/assets/logo/ramia-icon.png';

export const DesignSystemPage: React.FC = () => {
  const { state, setActiveScreen } = useAppStore();
  const [testInputNormal, setTestInputNormal] = useState('Abidjan - Résidence Les Palmiers');
  const [testInputError, setTestInputError] = useState('contact@invalide');
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // Données de démonstration Recharts pour les graphiques financiers
  const collectionData = [
    { name: 'Loyers encaissés', value: 4850000, color: '#10B981' }, // Emerald
    { name: 'Soldes partiels', value: 650000, color: '#F59E0B' },  // Amber
    { name: 'Retards / Impayés', value: 380000, color: '#EF4444' }, // Red
  ];

  const cashflowData = [
    { mois: 'Nov 25', encaisse: 4200000, reverse: 3780000 },
    { mois: 'Déc 25', encaisse: 5100000, reverse: 4590000 },
    { mois: 'Jan 26', encaisse: 4800000, reverse: 4320000 },
    { mois: 'Fév 26', encaisse: 5250000, reverse: 4725000 },
    { mois: 'Mar 26', encaisse: 5600000, reverse: 5040000 },
    { mois: 'Avr 26', encaisse: 5880000, reverse: 5292000 },
  ];

  const barData = [
    { mois: 'Nov', attendu: 4500000, percu: 4200000 },
    { mois: 'Déc', attendu: 5200000, percu: 5100000 },
    { mois: 'Jan', attendu: 5000000, percu: 4800000 },
    { mois: 'Fév', attendu: 5300000, percu: 5250000 },
    { mois: 'Mar', attendu: 5700000, percu: 5600000 },
    { mois: 'Avr', attendu: 6000000, percu: 5880000 },
  ];

  const handleBack = () => {
    if (state.currentUser) {
      setActiveScreen('dashboard');
    } else {
      setActiveScreen('login');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 font-sans selection:bg-brand-500 selection:text-white">
      {/* =========================================================================
          BARRE D'EN-TÊTE FIXE DU DESIGN SYSTEM
          ========================================================================= */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBack}
              className="flex items-center gap-2 font-semibold text-slate-700 hover:text-slate-900 border-slate-300"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{state.currentUser ? 'Retour au tableau de bord' : 'Retour à la connexion'}</span>
            </Button>
            <div className="h-6 w-px bg-slate-200" />
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white p-1 border border-slate-200 shadow-xs flex items-center justify-center">
                <img src={ramiaIcon} alt="RAMIA" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2 leading-none">
                  PREUVILEO Design System
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full">
                    v2.0 Pro
                  </span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Norme visuelle & composants de gestion locative · RAMIA GROUP SARLU
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="actif" withDot>
              Production Ready (100% Hors-ligne)
            </Badge>
          </div>
        </div>
      </header>

      {/* CONTENU PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-6 pt-8 space-y-12">
        {/* =========================================================================
            SECTION 1 : IDENTITÉ & PALETTE DE MARQUE
            ========================================================================= */}
        <section className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-sm font-black">
                1
              </span>
              Identité visuelle & Palette de marque extraite du logo
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Les couleurs proviennent directement de l'analyse spectrale du fichier officiel{' '}
              <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-mono">
                ramia_group-removebg-preview.png
              </code>
              .
            </p>
          </div>

          {/* Cartes d'explication de la palette */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Bleu Royal Principal */}
            <Card className="border-brand-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
              <div className="h-28 bg-[#0071D7] flex items-end justify-between p-4 text-white">
                <span className="text-sm font-mono font-bold tracking-wider">#0071D7</span>
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded backdrop-blur-sm font-semibold">
                  Principal
                </span>
              </div>
              <CardContent className="pt-4 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Bleu Royal RAMIA</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Raisonnement :</strong> Couleur dominante du logo. Inspire la confiance institutionnelle, la rigueur comptable et la stabilité financière indispensables à une agence de gestion de mandats.
                </p>
              </CardContent>
            </Card>

            {/* Orange Flamme Accent */}
            <Card className="border-accent-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
              <div className="h-28 bg-[#FC5A0F] flex items-end justify-between p-4 text-white">
                <span className="text-sm font-mono font-bold tracking-wider">#FC5A0F</span>
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded backdrop-blur-sm font-semibold">
                  Accent
                </span>
              </div>
              <CardContent className="pt-4 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Flamme Solaire (Accent)</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Raisonnement :</strong> Deuxième teinte clé du logo. Réservée aux actions de premier plan (CTA encaisser, valider quittance, exporter relevé) pour guider l'œil sans surcharger.
                </p>
              </CardContent>
            </Card>

            {/* Bleu Nuit Profond */}
            <Card className="border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
              <div className="h-28 bg-[#002B60] flex items-end justify-between p-4 text-white">
                <span className="text-sm font-mono font-bold tracking-wider">#002B60</span>
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded backdrop-blur-sm font-semibold">
                  Surfaces Sombres
                </span>
              </div>
              <CardContent className="pt-4 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Bleu Nuit Foncé</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Raisonnement :</strong> Couleur de contraste pour le menu latéral de bureau, les gros boutons de connexion et les barres de titre pour un look de progiciel bancaire.
                </p>
              </CardContent>
            </Card>

            {/* Neutres Slate */}
            <Card className="border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
              <div className="h-28 bg-slate-900 flex items-end justify-between p-4 text-white">
                <span className="text-sm font-mono font-bold tracking-wider">Slate 50–950</span>
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded backdrop-blur-sm font-semibold">
                  Neutres
                </span>
              </div>
              <CardContent className="pt-4 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Gris Ardoise Froid</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Raisonnement :</strong> Léger reflet bleuté réduisant la fatigue visuelle comparé à un blanc aveuglant ou un gris neutre terne lors de longues sessions de saisie.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Couleurs de statut métier */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-brand-600" />
              Sémantique des statuts de gestion locative (Conforme CDC)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>SOLDE</span>
                </div>
                <span className="text-[11px] text-emerald-700">Loyer intégralement payé</span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span>PARTIEL</span>
                </div>
                <span className="text-[11px] text-amber-700">Acompte versé, solde dû</span>
              </div>

              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span>EN RETARD</span>
                </div>
                <span className="text-[11px] text-rose-700">Échéance passée non soldée</span>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <span>A_ECHOIR</span>
                </div>
                <span className="text-[11px] text-blue-700">Échéance future régulière</span>
              </div>

              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <span>À VERSER</span>
                </div>
                <span className="text-[11px] text-orange-700">Attente versement proprio</span>
              </div>

              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200/80 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                  <span>VERSÉ</span>
                </div>
                <span className="text-[11px] text-teal-700">Propriétaire réglé (avant le 15)</span>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2 : ÉCHELLE TYPOGRAPHIQUE & CHIFFRES COMPTABLES
            ========================================================================= */}
        <section className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-sm font-black">
                2
              </span>
              Typographie & Alignement des chiffres comptables
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Police unique sans-serif géométrique : <strong>Plus Jakarta Sans</strong>, embarquée localement à 100% hors-ligne.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Échelle de tailles */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Échelle des titres et textes</CardTitle>
                <CardDescription>
                  Hiérarchie claire garantissant la lisibilité sur résolutions de bureau (1366x768 à 1920x1080).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs text-slate-400 font-mono">Display · 36px / Extrabold</span>
                  <span className="text-3xl font-extrabold text-slate-900">PREUVILEO-MANAGE</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs text-slate-400 font-mono">H1 Page · 28px / Bold</span>
                  <span className="text-2xl font-bold text-slate-900">Tableau de bord</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs text-slate-400 font-mono">H2 Section · 20px / Bold</span>
                  <span className="text-xl font-bold text-slate-800">Derniers encaissements</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs text-slate-400 font-mono">H3 Card · 16px / Semibold</span>
                  <span className="text-base font-semibold text-slate-800">Résidence Les Cocotiers</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs text-slate-400 font-mono">Body · 14px / Regular</span>
                  <span className="text-sm text-slate-600">Bail signé le 01/02/2026 pour 2 ans</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400 font-mono">Caption · 12px / Medium</span>
                  <span className="text-xs font-medium text-slate-500">Mise à jour il y a 5 min</span>
                </div>
              </CardContent>
            </Card>

            {/* Règle d'or : Chiffres tabulaires */}
            <Card className="border-brand-200 bg-brand-50/30">
              <CardHeader>
                <CardTitle className="text-base text-brand-900 flex items-center gap-2">
                  <Info className="w-4 h-4 text-brand-600" />
                  Règle impérative : Chiffres tabulaires (<code className="text-xs font-mono">tabular-nums</code>)
                </CardTitle>
                <CardDescription>
                  Tous les montants financiers (loyers, cautions, frais, commissions) utilisent des chiffres à largeur fixe pour un alignement vertical parfait.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-white rounded-xl border border-brand-200/60 font-mono space-y-2">
                  <div className="flex justify-between items-center text-xs text-slate-500 border-b pb-1 font-sans">
                    <span>Libellé échéance</span>
                    <span className="text-right">Montant FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-sans text-slate-700">Loyer Mars 2026 - Apt A12</span>
                    <span className="font-bold tabular-nums text-slate-900">180 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-sans text-slate-700">Loyer Mars 2026 - Villa B4</span>
                    <span className="font-bold tabular-nums text-slate-900">450 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-sans text-slate-700">Commission agence (10%)</span>
                    <span className="font-bold tabular-nums text-accent-600">63 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-sm border-t pt-1.5">
                    <span className="font-sans font-bold text-slate-900">Total net reversé</span>
                    <span className="font-extrabold tabular-nums text-emerald-600">567 000 FCFA</span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Alignement à droite obligatoire pour toute colonne monétaire.</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* =========================================================================
            SECTION 3 : COMPOSANTS INTERACTIFS DANS TOUS LEURS ÉTATS
            ========================================================================= */}
        <section className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-sm font-black">
                3
              </span>
              Composants d'interface (Tous états testables)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Boutons, champs de saisie, badges, tiroir latéral (Sheet) et notifications sonner.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* BOUTONS */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Boutons & Variantes d'action</CardTitle>
                <CardDescription>
                  Texte en gras, hauteur minimale 40px pour l'ergonomie tactile et souris.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="default">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Bouton Principal
                  </Button>
                  <Button variant="accent">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Action Accent
                  </Button>
                  <Button variant="secondary">Secondaire</Button>
                  <Button variant="outline">Contour</Button>
                  <Button variant="destructive">
                    <XCircle className="w-4 h-4 mr-2" />
                    Supprimer
                  </Button>
                  <Button variant="ghost">Fantôme</Button>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-400 font-bold uppercase w-full">Tailles & États :</span>
                  <Button size="sm">Petit (sm)</Button>
                  <Button size="default">Standard (md)</Button>
                  <Button size="lg">Grand (lg)</Button>
                  <Button disabled>Désactivé</Button>
                  <Button isLoading>En cours...</Button>
                </div>
              </CardContent>
            </Card>

            {/* CHAMPS DE SAISIE */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Champs de formulaire (Inputs)</CardTitle>
                <CardDescription>
                  Coins arrondis 12px, préfixes d'icône, suffixes, messages d'aide et d'erreur.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Propriété ou Logement"
                  value={testInputNormal}
                  onChange={(e) => setTestInputNormal(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4" />}
                  helperText="Saisir le nom ou l'adresse du bien"
                />

                <Input
                  label="Email de notification"
                  value={testInputError}
                  onChange={(e) => setTestInputError(e.target.value)}
                  prefixIcon={<Mail className="w-4 h-4" />}
                  error="Format d'adresse e-mail invalide"
                />

                <Input
                  label="Loyer mensuel prévu"
                  defaultValue="250 000"
                  prefixIcon={<DollarSign className="w-4 h-4" />}
                  suffix={<span className="text-xs font-bold text-slate-500">FCFA</span>}
                />
              </CardContent>
            </Card>

            {/* BADGES */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Badges de statut métier</CardTitle>
                <CardDescription>
                  Indicateurs visuels avec puce pulsée ou fixe pour le suivi des baux et échéances.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="solde">Soldé (180 000 F)</Badge>
                  <Badge variant="partiel">Partiel (Reste 45 000 F)</Badge>
                  <Badge variant="retard">En retard (12 jours)</Badge>
                  <Badge variant="a_echoir">À échoir (10/04)</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <Badge variant="actif">Bail Actif</Badge>
                  <Badge variant="a_verser">À verser propriétaire</Badge>
                  <Badge variant="verse">Versé au propriétaire</Badge>
                  <Badge variant="neutre">Clôturé / Archivé</Badge>
                </div>
              </CardContent>
            </Card>

            {/* TIROIR LATÉRAL & NOTIFICATIONS */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tiroir latéral (Sheet) & Toasts</CardTitle>
                <CardDescription>
                  Composants contextuels pour inspecter un dossier sans quitter l'écran actif.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                    <SheetTrigger asChild>
                      <Button variant="outline" className="flex items-center gap-2">
                        <PanelRightOpen className="w-4 h-4" />
                        Ouvrir le tiroir latéral
                      </Button>
                    </SheetTrigger>
                    <SheetContent>
                      <SheetHeader>
                        <SheetTitle>Fiche détaillée : Locataire Kouassi</SheetTitle>
                        <SheetDescription>
                          Aperçu instantané des coordonnées et du solde actuel du locataire.
                        </SheetDescription>
                      </SheetHeader>
                      <div className="space-y-4 py-4 text-sm">
                        <div className="p-3 rounded-xl bg-slate-50 border space-y-1">
                          <span className="text-xs text-slate-400 font-bold uppercase">Logement occupé</span>
                          <div className="font-bold text-slate-800">Résidence Les Cocotiers - Apt B2</div>
                          <div className="text-xs text-slate-600">Loyer mensuel : 150 000 FCFA</div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                          <span className="text-xs text-emerald-700 font-bold uppercase">Statut des paiements</span>
                          <div className="font-bold text-emerald-800">À jour (Zéro impayé)</div>
                        </div>
                      </div>
                      <SheetFooter>
                        <SheetClose asChild>
                          <Button variant="default">Fermer la fiche</Button>
                        </SheetClose>
                      </SheetFooter>
                    </SheetContent>
                  </Sheet>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                  <span className="text-xs text-slate-400 font-bold uppercase w-full">Déclencher des alertes toast :</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toast.success('Paiement de 180 000 FCFA enregistré avec succès !')}
                  >
                    Toast Succès
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toast.warning('Échéance dépassée de 15 jours pour M. Traoré')}
                  >
                    Toast Alerte
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toast.error('Erreur lors de la génération de la quittance')}
                  >
                    Toast Erreur
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* =========================================================================
            SECTION 4 : VISUALISATIONS DE DONNÉES FINANCIÈRES (RECHARTS)
            ========================================================================= */}
        <section className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-sm font-black">
                4
              </span>
              Visualisations de données financières (Recharts interactif)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Tableaux de bord prévus pour la directrice Mme Guei : taux de recouvrement, flux d'encaissements et prévisions.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* CAMEMBERT / DONUT : TAUX DE RECOUVREMENT */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  <span>Recouvrement du mois</span>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    82.5%
                  </span>
                </CardTitle>
                <CardDescription>Répartition des 5 880 000 FCFA attendus</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={collectionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                      isAnimationActive={false}
                    >
                      {collectionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: any) => [`${Number(val || 0).toLocaleString('fr-FR')} FCFA`, 'Montant']}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex items-center justify-center gap-4 text-xs mt-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Encaissé</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>Partiel</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <span>Impayé</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* AIRE : ÉVOLUTION DE TRÉSORERIE SUR 6 MOIS */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  <span>Courbe d'encaissements & reversements</span>
                  <span className="text-xs text-slate-500 font-mono">6 derniers mois</span>
                </CardTitle>
                <CardDescription>Flux financiers globaux de l'agence (FCFA)</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashflowData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorEncaisse" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0071D7" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#0071D7" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="colorReverse" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="mois" stroke="#64748B" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#64748B"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`}
                    />
                    <RechartsTooltip
                      formatter={(val: any) => [`${Number(val || 0).toLocaleString('fr-FR')} FCFA`, '']}
                    />
                    <Area
                      type="monotone"
                      dataKey="encaisse"
                      name="Loyers encaissés"
                      stroke="#0071D7"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#colorEncaisse)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="reverse"
                      name="Reversé propriétaires"
                      stroke="#10B981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorReverse)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* BARRES : COMPARAISON ATTENDU VS PERÇU */}
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  <span>Comparatif Loyers Attendus vs Encaissés Réels</span>
                  <span className="text-xs text-slate-500 font-mono">Semestre en cours</span>
                </CardTitle>
                <CardDescription>Contrôle de performance comptable mensuelle (FCFA)</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="mois" stroke="#64748B" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#64748B"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`}
                    />
                    <RechartsTooltip
                      formatter={(val: any) => [`${Number(val || 0).toLocaleString('fr-FR')} FCFA`, '']}
                    />
                    <Legend />
                    <Bar dataKey="attendu" name="Loyer attendu" fill="#94A3B8" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="percu" name="Loyer perçu" fill="#0071D7" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* =========================================================================
            PIED DE PAGE DE SYNTHÈSE
            ========================================================================= */}
        <footer className="pt-8 border-t border-slate-200 text-center text-xs text-slate-500 space-y-1">
          <div className="font-semibold text-slate-700">
            PREUVILEO-MANAGE · RAMIA GROUP SARLU · Agence Immobilière de Bonoua
          </div>
          <div>
            Design System standard Pro · Rigueur comptable · 100% Hors-ligne · Conforme CDC & Loi 2013-450
          </div>
        </footer>
      </main>
    </div>
  );
};
