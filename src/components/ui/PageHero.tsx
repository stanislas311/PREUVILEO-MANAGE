import React from 'react';
import { cn } from '@/lib/utils';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  image: string;
  imageAlt?: string;
  actions?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export const PageHero: React.FC<PageHeroProps> = ({
  eyebrow,
  title,
  subtitle,
  image,
  imageAlt = '',
  actions,
  className,
  compact = false,
}) => {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-200/80 bg-[#002B60] text-white shadow-soft',
        compact ? 'min-h-[140px]' : 'min-h-[180px] sm:min-h-[200px]',
        className
      )}
    >
      <img
        src={image}
        alt={imageAlt}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#001D40]/95 via-[#002B60]/82 to-[#0071D7]/35" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(0,113,215,0.35),transparent_55%)]" />

      <div
        className={cn(
          'relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
          compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
        )}
      >
        <div className="max-w-xl space-y-2">
          {eyebrow && (
            <div className="text-[13px] font-medium tracking-normal text-white/90">
              {eyebrow}
            </div>
          )}
          <h1 className="text-[22px] sm:text-[26px] font-semibold leading-tight tracking-normal text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[14px] sm:text-[15px] text-white/90 leading-relaxed max-w-lg">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
};
