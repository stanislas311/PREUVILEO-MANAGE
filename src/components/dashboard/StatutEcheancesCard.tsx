import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip, ChartTooltipCard } from '@/components/ui/ChartTooltip';
import { useTheme } from '@/hooks/useTheme';
import { formatFCFA } from '@/utils/currency';
import { isApiConfigured } from '@/api/client';
import type { StatutEcheanceMetric } from '@/utils/dashboardMetrics';

export interface StatutEcheancesCardProps {
  moisCourant: string;
  statuts: StatutEcheanceMetric[];
  retard: number;
  retardImpayees: number;
  retardPartielles: number;
  className?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: StatutEcheanceMetric;
  }>;
}

const StatutTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <ChartTooltipCard>
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 tabular-nums text-slate-600 dark:text-slate-300">
        {item.value} échéance{item.value > 1 ? 's' : ''}, {formatFCFA(item.montant)}, {' '}
        {item.pourcentage} %
      </div>
    </ChartTooltipCard>
  );
};

function accord(n: number, singulier: string, pluriel: string): string {
  return `${n} ${n > 1 ? pluriel : singulier}`;
}

export const StatutEcheancesCard: React.FC<StatutEcheancesCardProps> = ({
  moisCourant,
  statuts,
  retard,
  retardImpayees,
  retardPartielles,
  className,
}) => {
  const { isDark } = useTheme();
  const apiConfigured = isApiConfigured();
  const totalCount = statuts.reduce((s, item) => s + item.value, 0);
  const activeSlices = statuts.filter((s) => s.value > 0);

  if (apiConfigured) return null;

  return (
    <Card className={className}>
      <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
        <CardTitle className="text-[15px] font-semibold">
          Statut des échéances
        </CardTitle>
        <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
          {moisCourant}
        </p>
      </CardHeader>

      <CardContent className="p-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="relative h-[148px] w-[148px] shrink-0">
          <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
            <span className="text-[18px] font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
              {totalCount}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              échéance{totalCount > 1 ? 's' : ''}
            </span>
          </div>

          <div className="relative z-10 h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={
                    activeSlices.length > 0
                      ? activeSlices
                      : [{ statut: 'A_ECHOIR', name: 'Aucune', value: 1, montant: 0, pourcentage: 0, color: isDark ? '#1E293B' : '#E2E8F0' }]
                  }
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={68}
                  paddingAngle={activeSlices.length > 1 ? 2 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {(activeSlices.length > 0
                    ? activeSlices
                    : [{ name: 'Aucune', color: isDark ? '#1E293B' : '#E2E8F0' }]
                  ).map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                {activeSlices.length > 0 && (
                  <ChartTooltip
                    allowEscapeViewBox={{ x: true, y: true }}
                    content={<StatutTooltip />}
                  />
                )}
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {statuts.map((s) => {
            const isEmpty = s.value === 0;
            return (
              <div
                key={s.statut}
                className={`flex items-center justify-between gap-2 text-[12px] ${
                  isEmpty
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate font-medium">{s.name}</span>
                  <span
                    className={`shrink-0 tabular-nums ${
                      isEmpty
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'font-semibold text-slate-900 dark:text-white'
                    }`}
                  >
                    {s.value}
                  </span>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <span
                    className={
                      isEmpty
                        ? 'font-normal'
                        : 'font-semibold text-slate-900 dark:text-slate-100'
                    }
                  >
                    {formatFCFA(s.montant)}
                  </span>
                  <span className="ml-1.5 text-slate-500 dark:text-slate-400">
                   ({s.pourcentage} %)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
        <p className="mt-3 text-center text-[12px] leading-snug text-slate-600 dark:text-slate-300">
          {accord(retard, 'échéance', 'échéances')} en retard (
          {accord(retardImpayees, 'impayée', 'impayées')},{' '}
          {accord(retardPartielles, 'partielle', 'partielles')})
        </p>
      </CardContent>
    </Card>
  );
};
