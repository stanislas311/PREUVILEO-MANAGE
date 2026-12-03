import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { cn } from '@/lib/utils';
import { ArrowUpRight, Building2, CalendarClock, Wallet, Wrench } from 'lucide-react';
import type { computeMonthlyDisbursementSummary } from '@/services/disbursementService';

type Summary = ReturnType<typeof computeMonthlyDisbursementSummary>;

export interface ChartByOwnerItem {
  name: string;
  aVerser: number;
  verse: number;
  total: number;
}

interface DisbursementAnalyticsProps {
  summary: Summary;
  chartByOwner: ChartByOwnerItem[];
  aVerserCount: number;
  totalRestantAVerser: number;
  totalDejaVerse: number;
  mois: number;
  annee: number;
  isDark: boolean;
}

export const DisbursementAnalytics: React.FC<DisbursementAnalyticsProps> = ({
  summary,
  chartByOwner,
  aVerserCount,
  totalRestantAVerser,
  totalDejaVerse,
  mois,
  annee,
  isDark,
}) => (
  <>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          {summary.totalTravaux > 0
            ? 'Imputés sur les loyers du mois'
            : 'Aucun travail déductible ce mois'}
        </p>
      </div>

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
          <span className="text-slate-500 dark:text-slate-400">
            {summary.nbVersements} versement(s)
          </span>
          <span
            className={cn(
              'font-semibold',
              aVerserCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            )}
          >
            {aVerserCount > 0 ? `${aVerserCount} en attente` : 'Tout versé'}
          </span>
        </div>
      </div>
    </div>

    <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-2xl">
      <CardHeader className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Répartition des versements par propriétaire
            </CardTitle>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Comparatif des montants nets dus et des montants déjà réglés pour{' '}
              {formatMoisAnnee(mois, annee)}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px]">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md bg-[#FC5A0F]" />
              <span className="tabular-nums text-slate-600 dark:text-slate-300">
                À verser ({formatFCFA(totalRestantAVerser)})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md bg-[#0071D7]" />
              <span className="tabular-nums text-slate-600 dark:text-slate-300">
                Versé ({formatFCFA(totalDejaVerse)})
              </span>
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
            <BarChart
              data={chartByOwner}
              barGap={6}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? '#334155' : '#F1F5F9'}
                vertical={false}
              />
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
  </>
);
