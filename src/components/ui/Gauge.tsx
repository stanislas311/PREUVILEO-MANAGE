import React from 'react';
import { cn } from '@/lib/utils';

interface GaugeProps {
  value: number; // 0–100
  label: string;
  sublabel?: string;
  color?: string;
  className?: string;
}

/** Jauge circulaire simple (SVG) — occupation / recouvrement. */
export const Gauge: React.FC<GaugeProps> = ({
  value,
  label,
  sublabel,
  color = '#0071D7',
  className,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="relative h-[110px] w-[110px]">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-slate-100 dark:text-slate-800"
          />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white">
            {clamped}%
          </span>
        </div>
      </div>
      <div className="text-center">
        <div className="tabular-nums text-[13px] font-medium text-slate-800 dark:text-slate-200">{label}</div>
        {sublabel && (
          <div className="tabular-nums text-[12px] text-slate-500 dark:text-slate-400">{sublabel}</div>
        )}
      </div>
    </div>
  );
};
