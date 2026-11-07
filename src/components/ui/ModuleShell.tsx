import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';

interface ModuleShellProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  image: string;
  statusLabel?: string;
  children?: React.ReactNode;
  primaryAction?: { label: string; onClick?: () => void };
}

/** Coquille visuelle légère (modules encore partiels) — style Rentila. */
export const ModuleShell: React.FC<ModuleShellProps> = ({
  eyebrow,
  title,
  subtitle,
  image,
  statusLabel = 'Interface frontend · données simulées',
  children,
  primaryAction,
}) => {
  return (
    <div className="rentila-page">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          primaryAction ? (
            <Button variant="accent" size="sm" onClick={primaryAction.onClick}>
              {primaryAction.label}
            </Button>
          ) : undefined
        }
      />
      {eyebrow && (
        <p className="-mt-3 text-[12px] font-medium text-slate-400">{eyebrow}</p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="inline-flex rounded-full bg-[#0071D7]/10 px-2.5 py-0.5 text-[12px] font-medium text-[#0071D7]">
              {statusLabel}
            </div>
            <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
              Maquette interactive
            </h2>
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Structure visuelle et navigation. Les parcours métier complets seront branchés au fil
              des lots.
            </p>
            {children}
          </CardContent>
        </Card>
        <div className="overflow-hidden rounded-xl border border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-slate-800">
          <img src={image} alt="" className="h-full min-h-[200px] w-full object-cover" />
        </div>
      </div>
    </div>
  );
};
