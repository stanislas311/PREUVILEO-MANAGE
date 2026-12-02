import React from 'react';
import { Tooltip as RechartsTooltip } from 'recharts';
import type { TooltipContentProps, TooltipProps } from 'recharts';
import { cn } from '@/lib/utils';

export const chartTooltipCardClassName =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-800 shadow-[0_10px_30px_rgba(15,23,42,0.18)] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:shadow-[0_10px_30px_rgba(0,0,0,0.55)]';

export const ChartTooltipCard = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn(chartTooltipCardClassName, 'min-w-[150px]', className)} {...props} />
));
ChartTooltipCard.displayName = 'ChartTooltipCard';

const ChartTooltipContent: React.FC<TooltipContentProps> = ({
  active,
  payload,
  label,
  formatter,
  labelFormatter,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  const title = labelFormatter ? labelFormatter(label, payload) : label;
  const hasTitle = title !== undefined && title !== null && title !== '';

  return (
    <ChartTooltipCard>
      {hasTitle && (
        <div className="mb-1 font-semibold text-slate-900 dark:text-white">{title}</div>
      )}
      <div className="space-y-1">
        {payload.map((entry, index) => {
          if (!entry || entry.type === 'none' || entry.hide) return null;
          const finalFormatter = entry.formatter ?? formatter;
          const formatted = finalFormatter
            ? finalFormatter(entry.value, entry.name, entry, index, payload)
            : entry.value;
          if (formatted === null || formatted === undefined) return null;

          const [value, name] = Array.isArray(formatted)
            ? formatted
            : [formatted, entry.name];

          return (
            <div
              key={`${entry.dataKey ?? entry.name ?? index}-${index}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
                {entry.color && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                )}
                <span className="truncate">{name}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                {value}
                {entry.unit}
              </span>
            </div>
          );
        })}
      </div>
    </ChartTooltipCard>
  );
};

export const ChartTooltip: React.FC<TooltipProps> = ({
  content,
  formatter,
  labelFormatter,
  wrapperStyle,
  ...props
}) => (
  <RechartsTooltip
    {...props}
    wrapperStyle={{ zIndex: 40, pointerEvents: 'none', ...wrapperStyle }}
    formatter={formatter}
    labelFormatter={labelFormatter}
    content={
      content ??
      ((contentProps) => (
        <ChartTooltipContent
          {...contentProps}
          formatter={formatter}
          labelFormatter={labelFormatter}
        />
      ))
    }
  />
);
