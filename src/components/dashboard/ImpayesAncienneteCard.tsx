import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltipCard } from '@/components/ui/ChartTooltip';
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

const TRANCHE_META: Record<
  TrancheAnciennete['id'],
  { niveau: string; dotClass: string }
> = {
  '1-7': {
    niveau: 'Retard récent · rappel simple',
    dotClass: 'bg-amber-400',
  },
  '8-30': {
    niveau: 'Retard modéré · relance active',
    dotClass: 'bg-[#FC5A0F]',
  },
  '31-60': {
    niveau: 'Retard important · mise en demeure',
    dotClass: 'bg-red-600 dark:bg-red-500',
  },
  'plus-60': {
    niveau: 'Retard critique · contentieux',
    dotClass: 'bg-red-900 dark:bg-rose-600',
  },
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
  const firstActiveTranche = tranches.find((t) => t.montant > 0) ?? tranches[0];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <CardTitle className="text-[15px] font-semibold">
            Impayés par ancienneté
          </CardTitle>
          <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
            Classement des loyers en retard du plus récent au plus urgent · cliquez sur une tranche pour agir
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-[12px] font-semibold tabular-nums sm:self-auto ${
            hasImpayes
              ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          {!hasImpayes && <CheckCircle2 size={14} />}
          {hasImpayes
            ? `${formatFCFA(totalMontant)} dus · ${formatEcheancesCount(totalEcheances)}`
            : 'Aucun impayé'}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4">
        <div className="space-y-2">
          {tranches.map((tranche) => {
            const widthPercent =
              maxMontant > 0 && tranche.montant > 0
                ? (tranche.montant / maxMontant) * 100
                : 0;
            const partTotal =
              totalMontant > 0 && tranche.montant > 0
                ? Math.round((tranche.montant / totalMontant) * 100)
                : 0;
            const meta = TRANCHE_META[tranche.id];
            const isHovered = hoveredId === tranche.id;
            const hasTrancheImpayes = tranche.montant > 0 && tranche.nombreEcheances > 0;
            const visibleDetails = tranche.details.slice(0, 3);
            const hiddenCount = Math.max(0, tranche.details.length - visibleDetails.length);

            const tooltipText =
              tranche.details.length > 0
                ? tranche.details
                    .map(
                      (d) =>
                        `${d.locataireNom} (${d.logementDesignation}, ${d.joursRetard} j) : ${formatFCFA(d.resteDu)}`
                    )
                    .join(' · ')
                : 'Aucune échéance en retard sur cette tranche';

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
                  className={`group flex w-full flex-col gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071D7]/40 ${
                    hasTrancheImpayes
                      ? 'border-slate-200/80 bg-slate-50/70 hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:bg-slate-800/70'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex shrink-0 items-start gap-2 sm:w-56">
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                          hasTrancheImpayes
                            ? meta.dotClass
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                      <div className="min-w-0">
                        <div
                          className={`text-[13px] font-semibold leading-tight ${
                            hasTrancheImpayes
                              ? 'text-slate-900 dark:text-white'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {tranche.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {meta.niveau}
                        </div>
                      </div>
                    </div>

                    <div className="h-3 w-full flex-1 overflow-hidden rounded-full bg-slate-200/80 ring-1 ring-inset ring-slate-300/60 dark:bg-slate-800 dark:ring-slate-700/70">
                      {tranche.montant > 0 && (
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${BAR_GRADIENT_CLASS[tranche.id]}`}
                          style={{
                            width: `${widthPercent}%`,
                            minWidth: '8px',
                          }}
                        />
                      )}
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2 whitespace-nowrap tabular-nums sm:min-w-[240px]">
                      <span
                        className={`text-[13px] whitespace-nowrap ${
                          hasTrancheImpayes
                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                            : 'font-normal text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {formatFCFA(tranche.montant)} · {formatEcheancesCount(tranche.nombreEcheances)}
                      </span>
                      {hasTrancheImpayes && (
                        <span className="shrink-0 whitespace-nowrap rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {partTotal} %
                        </span>
                      )}
                    </div>
                  </div>

                  {visibleDetails.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pl-4 sm:pl-[240px]">
                      {visibleDetails.map((d) => (
                        <span
                          key={d.echeanceId}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Clock size={11} className="shrink-0 text-slate-400" />
                          <span className="font-medium">{d.locataireNom}</span>
                          <span className="text-slate-400">({d.logementDesignation} · {d.joursRetard}j)</span>
                          <span className="font-semibold tabular-nums text-red-600 dark:text-red-400">
                            {formatFCFA(d.resteDu)}
                          </span>
                        </span>
                      ))}
                      {hiddenCount > 0 && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          + {hiddenCount} autre{hiddenCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  )}
                </button>

                {isHovered && tranche.details.length > 0 && (
                  <ChartTooltipCard
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-max min-w-0 max-w-xs -translate-x-1/2"
                  >
                    <div className="mb-1 font-semibold text-slate-900 dark:text-white">
                      {tranche.name} · {partTotal} % du total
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
                              {d.logementDesignation} ({d.joursRetard}j)
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-red-600 dark:text-red-400">
                            {formatFCFA(d.resteDu)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </ChartTooltipCard>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[12px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            {hasImpayes
              ? 'Plus le retard est ancien (du jaune au rouge), plus la relance est prioritaire.'
              : 'Tous les loyers échus sont à jour.'}
          </span>
          {hasImpayes && onSelectTranche && firstActiveTranche && (
            <button
              type="button"
              onClick={() => onSelectTranche(firstActiveTranche)}
              className="inline-flex items-center gap-1 font-medium text-[#0071D7] hover:underline dark:text-[#7DC4FB]"
            >
              <span>Ouvrir le suivi des impayés</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
