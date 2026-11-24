import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { formatFCFA } from '@/utils/currency';
import type { SerieMensuellePoint } from '@/utils/dashboardMetrics';

export interface RevenusEncaissementsCardProps {
  moisCourant: string;
  totalAttenduMois: number;
  totalEncaisseMois: number;
  totalResteMois: number;
  tauxRecouvrement: number;
  serieMensuelle: SerieMensuellePoint[];
  className?: string;
}

function formatMontantEspace(montant: number | undefined | null): string {
  if (montant === undefined || montant === null || Number.isNaN(montant)) {
    return '0';
  }
  return Math.round(montant)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: SerieMensuellePoint;
  }>;
}

const RevenusTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const reste = Math.max(0, point.attendu - point.encaisse);
  const taux = point.attendu > 0 ? Math.round((point.encaisse / point.attendu) * 100) : 0;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div className="mb-1.5 font-semibold text-slate-900 dark:text-white">
        {point.moisAnnee} · {taux} %
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Attendu</span>
          <span className="font-medium">{formatFCFA(point.attendu)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Encaissé</span>
          <span className="font-semibold text-[#0071D7] dark:text-[#38A4F8]">
            {formatFCFA(point.encaisse)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Reste</span>
          <span
            className={`font-medium ${
              reste > 0
                ? 'text-[#FC5A0F] dark:text-orange-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatFCFA(reste)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const RevenusEncaissementsCard: React.FC<RevenusEncaissementsCardProps> = ({
  moisCourant,
  totalAttenduMois,
  totalEncaisseMois,
  totalResteMois,
  tauxRecouvrement,
  serieMensuelle,
  className,
}) => {
  const { isDark } = useTheme();

  const firstDataIdx = serieMensuelle.findIndex((p) => p.attendu > 0 || p.encaisse > 0);
  const displayedSerie = firstDataIdx >= 0 ? serieMensuelle.slice(firstDataIdx) : [];

  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const expectedBarColor = isDark ? '#475569' : '#CBD5E1';
  const collectedBarColor = isDark ? '#38A4F8' : '#0071D7';

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <CardTitle className="text-[15px] font-semibold">
            Revenus & encaissements
          </CardTitle>
          <p className="mt-0.5 text-[12px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
            {moisCourant} : {formatFCFA(totalEncaisseMois)} encaissés sur{' '}
            {formatMontantEspace(totalAttenduMois)} attendus · {tauxRecouvrement} %
          </p>
        </div>
        <Badge variant={tauxRecouvrement >= 80 ? 'solde' : 'partiel'}>
          {tauxRecouvrement} %
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <div className="text-[12px] text-slate-500 dark:text-slate-400">Attendu</div>
            <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatFCFA(totalAttenduMois)}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-slate-500 dark:text-slate-400">Encaissé</div>
            <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatFCFA(totalEncaisseMois)}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-slate-500 dark:text-slate-400">Reste</div>
            <div
              className={`mt-0.5 text-right text-[15px] font-semibold tabular-nums ${
                totalResteMois > 0
                  ? 'text-[#FC5A0F] dark:text-orange-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatFCFA(totalResteMois)}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-slate-500 dark:text-slate-400">
              À reverser (est.)
            </div>
            <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatFCFA(Math.round(totalEncaisseMois * 0.9))}
            </div>
          </div>
        </div>

        <div className="h-[210px] w-full">
          {displayedSerie.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 text-[13px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Aucune donnée
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={displayedSerie}
                margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="mois"
                  stroke={axisColor}
                  tick={{ fill: axisColor }}
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke={axisColor}
                  tick={{ fill: axisColor }}
                  fontSize={11}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) => formatMontantEspace(Number(v))}
                />
                <RechartsTooltip content={<RevenusTooltip />} />
                <Legend
                  formatter={(value) => (
                    <span className="text-[12px] text-slate-600 dark:text-slate-300">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="attendu"
                  name="Attendu"
                  fill={expectedBarColor}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="encaisse"
                  name="Encaissé"
                  fill={collectedBarColor}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
