import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatFCFA } from '@/utils/currency';
import type { TrancheAnciennete } from '@/utils/dashboardMetrics';

export interface ImpayesAncienneteCardProps {
  tranches: TrancheAnciennete[];
  totalMontant: number;
  totalEcheances: number;
  onSelectTranche?: (tranche: TrancheAnciennete) => void;
}

const BAR_GRADIENT_CLASS: Record<TrancheAnciennete['id'], string> = {
  '1-7': 'bg-gradient-to-r from-yellow-300 to-amber-500 dark:from-yellow-300 dark:to-amber-400',
  '8-30': 'bg-gradient-to-r from-amber-400 to-[#FC5A0F] dark:from-amber-400 dark:to-orange-500',
  '31-60': 'bg-gradient-to-r from-orange-500 to-red-600 dark:from-orange-500 dark:to-red-500',
  'plus-60': 'bg-gradient-to-r from-red-600 to-red-900 dark:from-red-500 dark:to-rose-700',
};

function formatEcheancesCount(count: number): string {
  return `${count} échéance${count > 1 ? 's' : ''}`;
}

export const ImpayesAncienneteCard: React.FC<ImpayesAncienneteCardProps> = ({
  tranches,
  totalMontant,
  totalEcheances,
  onSelectTranche,
}) => {
  const [hoveredId, setHoveredId] = useState<TrancheAnciennete['id'] | null>(null);

  const maxMontant = tranches.reduce((max, t) => Math.max(max, t.montant), 0);
  const hasImpayes = totalEcheances > 0 && totalMontant > 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <CardTitle className="text-[15px] font-semibold">
            Impayés par ancienneté
          </CardTitle>
          <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
            Montants restant dus selon le nombre de jours de retard
          </p>
        </div>
        <div
          className={`inline-flex items-center self-start rounded-full px-3 py-1 text-[12px] font-semibold tabular-nums sm:self-auto ${
            hasImpayes
              ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          {hasImpayes
            ? `${formatFCFA(totalMontant)} dus · ${formatEcheancesCount(totalEcheances)}`
            : 'Aucun impayé'}
        </div>
      </CardHeader>

      <CardContent className="p-4">
        <div className="space-y-2.5">
          {tranches.map((tranche) => {
            const widthPercent =
              maxMontant > 0 && tranche.montant > 0
                ? (tranche.montant / maxMontant) * 100
                : 0;

            const tooltipText =
              tranche.details.length > 0
                ? tranche.details
                    .map(
                      (d) =>
                        `${d.locataireNom} (${d.logementDesignation}) : ${formatFCFA(d.resteDu)}`
                    )
                    .join(' · ')
                : 'Aucune échéance en retard sur cette tranche';

            const isHovered = hoveredId === tranche.id;

            return (
              <div
                key={tranche.id}
                className="relative"
                onMouseEnter={() => setHoveredId(tranche.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === tranche.id ? null : prev))}
              >
                <button
                  type="button"
                  title={tooltipText}
                  onFocus={() => setHoveredId(tranche.id)}
                  onBlur={() => setHoveredId((prev) => (prev === tranche.id ? null : prev))}
                  onClick={() => onSelectTranche?.(tranche)}
                  className="group flex w-full flex-col gap-1.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071D7]/40 sm:flex-row sm:items-center sm:gap-4 dark:hover:bg-slate-800/60"
                >
                  <span className="w-32 shrink-0 text-[13px] font-medium text-slate-700 dark:text-slate-200">
                    {tranche.name}
                  </span>

                  <div className="h-3 w-full flex-1 overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700/70">
                    {tranche.montant > 0 && (
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${BAR_GRADIENT_CLASS[tranche.id]}`}
                        style={{
                          width: `${widthPercent}%`,
                          minWidth: '6px',
                        }}
                      />
                    )}
                  </div>

                  <span
                    className={`shrink-0 text-right text-[13px] tabular-nums sm:w-52 ${
                      tranche.montant > 0
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'font-normal text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {formatFCFA(tranche.montant)} · {formatEcheancesCount(tranche.nombreEcheances)}
                  </span>
                </button>

                {isHovered && tranche.details.length > 0 && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-max max-w-xs -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <div className="mb-1 font-semibold text-slate-900 dark:text-white">
                      {tranche.name}
                    </div>
                    <ul className="space-y-1">
                      {tranche.details.map((d) => (
                        <li
                          key={d.echeanceId}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="truncate">
                            {d.locataireNom} ·{' '}
                            <span className="font-medium text-slate-900 dark:text-white">
                              {d.logementDesignation}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-red-600 dark:text-red-400">
                            {formatFCFA(d.resteDu)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
