import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { formatFCFA } from '@/utils/currency';
import { Clock, FolderOpen, AlertTriangle } from 'lucide-react';

interface EcheanceEnRetard {
  resteDu: number;
  jours: number;
}

export const TRANCHE_METADATA = [
  {
    key: 'j1_15',
    tranche: '1 à 15 jours',
    color: '#F59E0B',
    niveau: 'Rappel amiable',
    action: 'SMS / Appel de courtoisie',
  },
  {
    key: 'j16_30',
    tranche: '16 à 30 jours',
    color: '#EA580C',
    niveau: 'Relance formelle',
    action: 'Courrier de relance',
  },
  {
    key: 'j31_60',
    tranche: '31 à 60 jours',
    color: '#DC2626',
    niveau: 'Mise en demeure',
    action: 'Sommation par huissier',
  },
  {
    key: 'j60_plus',
    tranche: '> 60 jours',
    color: '#991B1B',
    niveau: 'Procédure judiciaire',
    action: 'Résiliation de bail & expulsion',
  },
];

export function calculerDistributionParAnciennete(echeancesEnRetard: EcheanceEnRetard[]) {
  let j1_15 = 0,
    c1_15 = 0;
  let j16_30 = 0,
    c16_30 = 0;
  let j31_60 = 0,
    c31_60 = 0;
  let j60_plus = 0,
    c60_plus = 0;

  for (const item of echeancesEnRetard) {
    if (item.jours <= 15) {
      j1_15 += item.resteDu;
      c1_15 += 1;
    } else if (item.jours <= 30) {
      j16_30 += item.resteDu;
      c16_30 += 1;
    } else if (item.jours <= 60) {
      j31_60 += item.resteDu;
      c31_60 += 1;
    } else {
      j60_plus += item.resteDu;
      c60_plus += 1;
    }
  }

  const total = j1_15 + j16_30 + j31_60 + j60_plus || 1;

  return [
    { ...TRANCHE_METADATA[0], montant: j1_15, count: c1_15, pct: Math.round((j1_15 / total) * 100) },
    { ...TRANCHE_METADATA[1], montant: j16_30, count: c16_30, pct: Math.round((j16_30 / total) * 100) },
    { ...TRANCHE_METADATA[2], montant: j31_60, count: c31_60, pct: Math.round((j31_60 / total) * 100) },
    { ...TRANCHE_METADATA[3], montant: j60_plus, count: c60_plus, pct: Math.round((j60_plus / total) * 100) },
  ];
}

export interface ArrearsKpiGridProps {
  totalArrieres: number;
  nbEcheances: number;
  nbDossiers: number;
  nbBauxEligibles: number;
  toleranceJours: number | null;
  penaliteActive: boolean;
  penaliteTaux: number;
}

export const ArrearsKpiGrid: React.FC<ArrearsKpiGridProps> = ({
  totalArrieres,
  nbEcheances,
  nbDossiers,
  nbBauxEligibles,
  toleranceJours,
  penaliteActive,
  penaliteTaux,
}) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Total arriérés de loyers
        </span>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400">
          <AlertTriangle size={18} />
        </div>
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums text-red-600 dark:text-red-400">
        {formatFCFA(totalArrieres)}
      </div>
      <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
        Sur{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {nbEcheances} échéance(s)
        </span>{' '}
        non soldée(s)
      </p>
    </div>

    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Dossiers contentieux
        </span>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <FolderOpen size={18} />
        </div>
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
        {nbDossiers} dossier(s)
      </div>
      <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
        Sur{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {nbBauxEligibles} baux éligibles
        </span>{' '}
        à une procédure
      </p>
    </div>

    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Tolérance & Déclenchement
        </span>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-[#0071D7] dark:text-[#7DC4FB]">
          <Clock size={18} />
        </div>
      </div>
      <div className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
        Tolérance : {toleranceJours === null ? 'À définir' : `${toleranceJours} jours`}
      </div>
      <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
        Pénalités :{' '}
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {penaliteActive ? `Actives (${penaliteTaux} %)` : 'Inactives'}
        </span>
      </p>
    </div>
  </div>
);

export interface ArrearsDistributionCardProps {
  distribution: ReturnType<typeof calculerDistributionParAnciennete>;
  totalArrieres: number;
  isDark: boolean;
}

export const ArrearsDistributionCard: React.FC<ArrearsDistributionCardProps> = ({
  distribution,
  totalArrieres,
  isDark,
}) => (
  <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-2xl">
    <CardHeader className="border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
            Répartition des arriérés par ancienneté de retard
          </CardTitle>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
            Ventilation de la dette locative par palier de gravité et niveau d'intervention recommandé
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Dette totale :{' '}
          </span>
          <span className="text-sm font-bold tabular-nums text-red-600 dark:text-red-400">
            {formatFCFA(totalArrieres)}
          </span>
        </div>
      </div>
    </CardHeader>
    <CardContent className="p-4 sm:p-5 space-y-5">
      <div className="h-[210px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={distribution}
            margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={isDark ? '#334155' : '#F1F5F9'}
              vertical={false}
            />
            <XAxis
              dataKey="tranche"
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
              formatter={(val, _name, item) => [
                `${Number(val || 0).toLocaleString('fr-FR')} FCFA (${item.payload.pct} %, ${item.payload.niveau})`,
                'Montant dû',
              ]}
            />
            <Bar
              dataKey="montant"
              name="Montant dû"
              radius={[6, 6, 0, 0]}
              maxBarSize={56}
              isAnimationActive={false}
            >
              {distribution.map((entry) => (
                <Cell key={entry.tranche} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-slate-100 dark:border-slate-800">
        {distribution.map((item) => (
          <div
            key={item.tranche}
            className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <span
              className="mt-1 h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] font-semibold text-slate-800 dark:text-slate-200">
                  {item.tranche}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatFCFA(item.montant)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {item.niveau}, {item.count} cas ({item.pct} %)
              </div>
            </div>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
);
