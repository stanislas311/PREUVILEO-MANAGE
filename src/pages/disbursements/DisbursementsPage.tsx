import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ReleveProprietairePreview } from '@/components/disbursements/ReleveProprietairePreview';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Lock,
  RotateCcw,
  Wallet,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { ModePaiement } from '@/types';
import { getVersementReminder } from '@/services/lot3AccountingService';
import { computeMonthlyDisbursementSummary } from '@/services/disbursementService';

export const DisbursementsPage: React.FC = () => {
  const {
    state,
    genererVersementsMois,
    validerVersement,
    cloturerMois,
    corrigerMoisCloture,
  } = useAppStore();
  const { isDark } = useTheme();

  const dateRef = state.config.dateReferenceSimulation;
  const [y, m] = dateRef.split('-').map(Number);
  const [mois, setMois] = useState(m);
  const [annee, setAnnee] = useState(y);
  const [validateId, setValidateId] = useState<number | null>(null);
  const [mode, setMode] = useState<ModePaiement | 'VIREMENT'>('MOBILE_MONEY');
  const [reference, setReference] = useState('');
  const [dateVersement, setDateVersement] = useState(dateRef);
  const [relevePropId, setRelevePropId] = useState<number | null>(null);
  const [isClotureModalOpen, setIsClotureModalOpen] = useState(false);
  const [correctMotif, setCorrectMotif] = useState('');
  const [correctAttendu, setCorrectAttendu] = useState('');
  const [correctEncaisse, setCorrectEncaisse] = useState('');
  const [correctReste, setCorrectReste] = useState('');

  useEffect(() => {
    genererVersementsMois(mois, annee);
  }, [mois, annee]);

  const versements = state.versements.filter(
    (v) => v.moisConcerne === mois && v.anneeConcernee === annee
  );
  const aVerser = versements.filter((v) => v.statut === 'A_VERSER');
  const verses = versements.filter((v) => v.statut === 'VERSE');
  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';
  const cloture = state.moisClotures.find((c) => c.mois === mois && c.annee === annee);
  const reminder = aVerser.length
    ? getVersementReminder(
        aVerser[0].statut,
        aVerser[0].datePrevisionnelle,
        dateRef
      )
    : null;

  // Synthèse financière dynamique calculée à partir des données réelles du mois
  const summary = useMemo(
    () =>
      computeMonthlyDisbursementSummary({
        mois,
        annee,
        proprietaires: state.proprietaires,
        proprietes: state.proprietes,
        logements: state.logements,
        baux: state.baux,
        echeances: state.echeances,
        travaux: state.travaux,
        mandats: state.mandats,
        dateRef,
      }),
    [
      mois,
      annee,
      state.proprietaires,
      state.proprietes,
      state.logements,
      state.baux,
      state.echeances,
      state.travaux,
      state.mandats,
      dateRef,
    ]
  );

  const totalRestantAVerser = useMemo(
    () => aVerser.reduce((s, v) => s + v.montantAVerser, 0),
    [aVerser]
  );

  const totalDejaVerse = useMemo(
    () => verses.reduce((s, v) => s + v.montantAVerser, 0),
    [verses]
  );

  const chartByOwner = useMemo(() => {
    const map = new Map<number, { name: string; aVerser: number; verse: number; total: number }>();
    for (const v of versements) {
      const owner = state.proprietaires.find((p) => p.id === v.proprietaireId);
      const name = owner
        ? `${owner.prenom ? owner.prenom.charAt(0) + '. ' : ''}${owner.nom}`.trim()
        : `Prop #${v.proprietaireId}`;
      const cur = map.get(v.proprietaireId) || { name, aVerser: 0, verse: 0, total: 0 };
      if (v.statut === 'A_VERSER') cur.aVerser += v.montantAVerser;
      else cur.verse += v.montantAVerser;
      cur.total += v.montantAVerser;
      map.set(v.proprietaireId, cur);
    }
    return Array.from(map.values());
  }, [versements, state.proprietaires]);

  const handleValidate = () => {
    if (validateId == null) return;
    const res = validerVersement(validateId, {
      dateVersement,
      mode,
      reference: reference || undefined,
    });
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success('Versement marqué comme versé');
    setValidateId(null);
  };

  const releveOwner = relevePropId
    ? state.proprietaires.find((p) => p.id === relevePropId)
    : null;
  const releveProps = releveOwner
    ? state.proprietes.filter((p) => p.proprietaireId === releveOwner.id && !p.archive)
    : [];

  return (
    <div className="rentila-page space-y-6">
      {/* 1. En-tête de la page avec sélecteur de mois moderne et actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Versements propriétaires
          </h1>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
            Calcul net à verser, validation comptable direction et relevés mensuels
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sélecteur de mois & année */}
          <div className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
              onClick={() => {
                let mo = mois - 1;
                let ye = annee;
                if (mo < 1) {
                  mo = 12;
                  ye -= 1;
                }
                setMois(mo);
                setAnnee(ye);
              }}
              aria-label="Mois précédent"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="min-w-[130px] text-center text-[13px] font-semibold text-slate-900 dark:text-white">
              {formatMoisAnnee(mois, annee)}
            </div>
            <button
              type="button"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
              onClick={() => {
                let mo = mois + 1;
                let ye = annee;
                if (mo > 12) {
                  mo = 1;
                  ye += 1;
                }
                setMois(mo);
                setAnnee(ye);
              }}
              aria-label="Mois suivant"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            iconLeft={<Lock size={14} className={cloture ? 'text-emerald-500' : ''} />}
            onClick={() => setIsClotureModalOpen(true)}
            disabled={Boolean(cloture) || !isDirectrice}
            title={!isDirectrice ? 'Réservé à la directrice' : undefined}
          >
            {cloture ? 'Mois clôturé' : 'Clôturer le mois'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            iconLeft={<RotateCcw size={14} />}
            onClick={() => {
              genererVersementsMois(mois, annee);
              toast.success('Données des versements actualisées');
            }}
          >
            Actualiser
          </Button>
        </div>
      </div>

      {/* 2. Bandeau d'information sur les versements & échéance */}
      {aVerser.length > 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-orange-200/90 bg-gradient-to-r from-orange-50/90 via-orange-50/50 to-transparent p-4 dark:border-orange-900/60 dark:from-orange-950/40 dark:via-orange-950/20">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FC5A0F]/15 text-[#FC5A0F]">
              <CalendarClock size={20} />
            </div>
            <div>
              <div className="text-[14px] font-semibold text-orange-950 dark:text-orange-200">
                {reminder?.label ?? 'Versements à effectuer avant le 15'}
              </div>
              <p className="mt-0.5 text-[12px] text-orange-800/90 dark:text-orange-300">
                <span className="font-semibold">{aVerser.length} versement(s)</span> restant(s) pour un total de{' '}
                <span className="tabular-nums font-bold">{formatFCFA(totalRestantAVerser)}</span>. Échéance légale :{' '}
                <span className="font-semibold">{aVerser[0]?.datePrevisionnelle.split('-').reverse().join('/')}</span>.
              </p>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-right shrink-0">
            Patrimoine direct RAMIA : 0 % de frais, aucun versement
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-[14px] font-semibold text-emerald-900 dark:text-emerald-200">
              Tous les versements du mois ont été validés
            </div>
            <p className="text-[12px] text-emerald-700 dark:text-emerald-300">
              {verses.length > 0
                ? `${verses.length} versement(s) réglé(s) pour un total net de ${formatFCFA(totalDejaVerse)}.`
                : 'Aucun versement n’est requis pour cette période.'}
            </p>
          </div>
        </div>
      )}

      {/* 3. Grille des 4 KPI financiers dynamiques du mois */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1 : Loyers encaissés */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Loyers encaissés
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Wallet size={16} />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatFCFA(summary.totalLoyersEncaisses)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Collecte brute propriétaires tiers
          </p>
        </div>

        {/* KPI 2 : Frais d'agence */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Frais d'agence
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-[#0071D7] dark:text-[#7DC4FB]">
              <Building2 size={16} />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold tabular-nums text-slate-700 dark:text-slate-300">
            − {formatFCFA(summary.totalFraisAgence)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Commissions selon mandats actifs
          </p>
        </div>

        {/* KPI 3 : Travaux déduits */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Travaux déduits
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Wrench size={16} />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold tabular-nums text-slate-700 dark:text-slate-300">
            {summary.totalTravaux > 0 ? `− ${formatFCFA(summary.totalTravaux)}` : '0 FCFA'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.totalTravaux > 0 ? 'Imputés sur les loyers du mois' : 'Aucun travail déductible ce mois'}
          </p>
        </div>

        {/* KPI 4 : Net total à verser */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#FC5A0F]/30 bg-gradient-to-br from-orange-50/50 via-white to-transparent p-4 shadow-sm dark:border-[#FC5A0F]/40 dark:from-orange-950/20 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FC5A0F]">
              Net total à verser
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FC5A0F]/15 text-[#FC5A0F]">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <div className="mt-2 text-xl font-extrabold tabular-nums text-[#FC5A0F]">
            {formatFCFA(summary.totalNetAVerser)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">{summary.nbVersements} versement(s)</span>
            <span className={cn(
              "font-semibold",
              aVerser.length > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
            )}>
              {aVerser.length > 0 ? `${aVerser.length} en attente` : 'Tout versé'}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Graphique professionnel de répartition par propriétaire */}
      <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-2xl">
        <CardHeader className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Répartition des versements par propriétaire
              </CardTitle>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                Comparatif des montants nets dus et des montants déjà réglés pour {formatMoisAnnee(mois, annee)}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px]">
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-md bg-[#FC5A0F]" />
                <span className="tabular-nums text-slate-600 dark:text-slate-300">À verser ({formatFCFA(totalRestantAVerser)})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-md bg-[#0071D7]" />
                <span className="tabular-nums text-slate-600 dark:text-slate-300">Versé ({formatFCFA(totalDejaVerse)})</span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="h-[260px] p-4 sm:p-5">
          {chartByOwner.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
              <CalendarClock size={32} className="opacity-40" />
              <p className="text-[13px]">Aucun versement n’est éligible pour ce mois.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartByOwner} barGap={6} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#F1F5F9'} vertical={false} />
                <XAxis
                  dataKey="name"
                  fontSize={11}
                  tickLine={false}
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B' }}
                />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  width={55}
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B' }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <ChartTooltip
                  formatter={(val, name) => [
                    `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                    name === 'aVerser' ? 'À verser' : 'Déjà versé',
                  ]}
                />
                <Bar
                  dataKey="aVerser"
                  name="aVerser"
                  fill="#FC5A0F"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="verse"
                  name="verse"
                  fill="#0071D7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* 5. Tableau moderne des versements propriétaires */}
      <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Détail des versements ({formatMoisAnnee(mois, annee)})
            </CardTitle>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Net à verser = Loyers encaissés − Frais d'agence − Travaux déductibles
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {versements.length} bénéficiaire(s)
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {versements.length === 0 ? (
            <div className="px-4 py-16 text-center text-[13px] text-slate-400 dark:text-slate-500">
              Aucun versement calculé pour cette période. Cliquez sur « Actualiser » ou vérifiez les baux actifs.
            </div>
          ) : (
            <table className="w-full min-w-[850px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-5 py-3.5">Bénéficiaire / Propriété</th>
                  <th className="px-4 py-3.5 text-right">Loyers encaissés</th>
                  <th className="px-4 py-3.5 text-right">Frais d'agence</th>
                  <th className="px-4 py-3.5 text-right">Travaux</th>
                  <th className="px-4 py-3.5 text-right font-bold text-[#FC5A0F]">Net à verser</th>
                  <th className="px-4 py-3.5">Échéance</th>
                  <th className="px-4 py-3.5">Statut</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {versements.map((v) => {
                  const owner = state.proprietaires.find((p) => p.id === v.proprietaireId);
                  const prop = state.proprietes.find((p) => p.id === v.proprieteId);
                  const initial = owner?.nom ? owner.nom.charAt(0).toUpperCase() : 'P';

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold dark:bg-slate-800 dark:text-slate-200">
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {owner ? `${owner.prenom || ''} ${owner.nom}`.trim() : '—'}
                            </div>
                            <div className="text-[12px] text-slate-500 dark:text-slate-400">
                              {prop?.nom || 'Propriété rattachée'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-800 dark:text-slate-200">
                        {formatFCFA(v.loyersEncaisses)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                        <span>{formatFCFA(v.fraisAgence)}</span>
                        <span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500">
                          ({v.tauxApplique} %)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                        {v.montantTravaux > 0 ? (
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            − {formatFCFA(v.montantTravaux)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-[#FC5A0F]">
                        {formatFCFA(v.montantAVerser)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-400">
                        {v.datePrevisionnelle.split('-').reverse().join('/')}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={v.statut === 'A_VERSER' ? 'a_verser' : 'verse'}>
                          {v.statut === 'A_VERSER' ? 'À verser' : 'Versé'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft={<FileText size={13} />}
                            onClick={() => setRelevePropId(v.proprietaireId)}
                          >
                            Relevé
                          </Button>
                          {v.statut === 'A_VERSER' && (
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft={<CheckCircle2 size={13} className="text-emerald-500" />}
                              disabled={!isDirectrice}
                              onClick={() => {
                                setValidateId(v.id);
                                setDateVersement(dateRef);
                                setReference('');
                              }}
                            >
                              Verser
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* 6. Bloc de correction post-clôture */}
      {cloture && isDirectrice && (
        <Card className="border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/60 rounded-2xl">
          <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
            <div className="flex-1 min-w-[260px] text-[13px] text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock size={14} className="text-emerald-500" />
                Mois clôturé le {cloture.dateCloture.split('-').reverse().join('/')} · Chiffres figés
              </div>
              <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
                Totaux figés : Attendu {formatFCFA(cloture.totauxFiges.attendu)} / Encaissé{' '}
                {formatFCFA(cloture.totauxFiges.encaisse)}. Une correction ultérieure reste possible mais sera obligatoirement justifiée.
              </p>
            </div>
            <Input
              className="max-w-xs"
              placeholder="Motif de correction obligatoire"
              value={correctMotif}
              onChange={(e) => setCorrectMotif(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Total attendu corrigé"
              placeholder="Attendu"
              className="max-w-[120px]"
              value={correctAttendu || String(cloture.totauxFiges.attendu)}
              onChange={(e) => setCorrectAttendu(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Total encaissé corrigé"
              placeholder="Encaissé"
              className="max-w-[120px]"
              value={correctEncaisse || String(cloture.totauxFiges.encaisse)}
              onChange={(e) => setCorrectEncaisse(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Reste corrigé"
              placeholder="Reste"
              className="max-w-[120px]"
              value={correctReste || String(cloture.totauxFiges.reste)}
              onChange={(e) => setCorrectReste(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!correctMotif.trim()) {
                  toast.error('Le motif de correction est obligatoire après clôture.');
                  return;
                }
                const r = corrigerMoisCloture(mois, annee, correctMotif.trim(), {
                  attendu: Number(correctAttendu || cloture.totauxFiges.attendu),
                  encaisse: Number(correctEncaisse || cloture.totauxFiges.encaisse),
                  reste: Number(correctReste || cloture.totauxFiges.reste),
                });
                if (!r.success) toast.error(r.message);
                else {
                  toast.success('Correction tracée au journal');
                  setCorrectMotif('');
                  setCorrectAttendu('');
                  setCorrectEncaisse('');
                  setCorrectReste('');
                }
              }}
            >
              Tracer une correction
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Modal validation versement */}
      <Modal
        isOpen={validateId != null}
        onClose={() => setValidateId(null)}
        title="Enregistrer le versement"
        subtitle="Validation comptable réservée à la directrice"
        footer={
          <>
            <Button variant="outline" onClick={() => setValidateId(null)}>
              Annuler
            </Button>
            <Button variant="accent" onClick={handleValidate}>
              Confirmer versé
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Date"
            type="date"
            value={dateVersement}
            onChange={(e) => setDateVersement(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2">
            {(['ESPECES', 'MOBILE_MONEY', 'VIREMENT'] as const).map((mOpt) => (
              <button
                key={mOpt}
                type="button"
                onClick={() => setMode(mOpt)}
                className={cn(
                  'rounded-lg border px-2 py-2 text-[12px] font-medium transition-colors',
                  mode === mOpt
                    ? 'border-[#0071D7] bg-[#0071D7]/10 text-[#0071D7] dark:border-[#7DC4FB] dark:bg-[#7DC4FB]/10 dark:text-[#7DC4FB]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                )}
              >
                {mOpt === 'ESPECES' ? 'Espèces' : mOpt === 'MOBILE_MONEY' ? 'Mobile Money' : 'Virement'}
              </button>
            ))}
          </div>
          <Input
            label="Référence"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="N° virement / transaction"
          />
        </div>
      </Modal>

      {/* Aperçu Relevé Propriétaire A4 */}
      {relevePropId != null && releveOwner && (
        <ReleveProprietairePreview
          proprietaire={releveOwner}
          mois={mois}
          annee={annee}
          proprietes={releveProps}
          isCloture={Boolean(cloture)}
          onClose={() => setRelevePropId(null)}
        />
      )}

      {/* Fenêtre de confirmation de clôture du mois */}
      <Modal
        isOpen={isClotureModalOpen}
        onClose={() => setIsClotureModalOpen(false)}
        title={`Clôturer le mois de ${formatMoisAnnee(mois, annee)}`}
        subtitle="Validation comptable officielle · Totaux figés"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsClotureModalOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="accent"
              iconLeft={<Lock size={14} />}
              onClick={() => {
                const r = cloturerMois(mois, annee);
                if (!r.success) {
                  toast.error(r.message);
                } else {
                  toast.success(`Mois de ${formatMoisAnnee(mois, annee)} clôturé avec succès`);
                  setIsClotureModalOpen(false);
                }
              }}
            >
              Confirmer la clôture
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-[13px]">
          {/* Moment propice de clôture */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" size={16} />
              <p className="leading-relaxed">
                <span className="font-semibold">Quand clôturer ?</span> La clôture d&apos;un mois s&apos;effectue une fois les versements du mois enregistrés (généralement avant le 15 du mois suivant).
              </p>
            </div>
          </div>

          {/* Avertissement si versements restants */}
          {aVerser.length > 0 ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" size={16} />
                <div>
                  <div className="font-semibold text-amber-900 dark:text-amber-100">
                    Avertissement : versements non encore enregistrés
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed">
                    Attention : il reste actuellement <span className="font-bold">{aVerser.length} versement(s) non enregistré(s)</span> pour ce mois, pour un montant de <span className="font-bold tabular-nums">{formatFCFA(totalRestantAVerser)}</span>.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" size={16} />
                <p className="text-[12px] leading-relaxed">
                  Tous les versements du mois ont déjà été enregistrés et validés.
                </p>
              </div>
            </div>
          )}

          {/* Résumé du mois */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Résumé financier du mois ({formatMoisAnnee(mois, annee)})
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Loyers encaissés</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-white">
                  {formatFCFA(summary.totalLoyersEncaisses)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Frais d&apos;agence</span>
                <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  − {formatFCFA(summary.totalFraisAgence)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Travaux déduits</span>
                <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {summary.totalTravaux > 0 ? `− ${formatFCFA(summary.totalTravaux)}` : '0 FCFA'}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
                <span className="font-semibold text-slate-900 dark:text-white">Total à verser</span>
                <span className="tabular-nums font-bold text-[#FC5A0F]">
                  {formatFCFA(summary.totalNetAVerser)}
                </span>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-[12px] dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Versements restant à faire</span>
                <span className={cn(
                  "tabular-nums font-semibold",
                  aVerser.length > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                )}>
                  {aVerser.length} versement(s) restant(s) · {formatFCFA(totalRestantAVerser)}
                </span>
              </div>
            </div>
          </div>

          {/* Conséquence de la clôture */}
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">Conséquence :</span>{' '}
            Les chiffres du mois seront définitivement figés pour la comptabilité. Une correction restera possible ensuite mais sera obligatoirement justifiée par un motif et tracée au journal d&apos;audit.
          </div>
        </div>
      </Modal>
    </div>
  );
};
