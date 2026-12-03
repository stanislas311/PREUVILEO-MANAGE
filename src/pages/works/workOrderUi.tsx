import React from 'react';
import { Card } from '@/components/ui/card';

export interface SectionProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
}

export const Section: React.FC<SectionProps> = ({ icon, title, description, children }) => (
  <Card className="overflow-hidden">
    <div className="flex items-start gap-3 border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="rentila-section-title">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">{description}</p>
        )}
      </div>
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </Card>
);

export const champClasse =
  'min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#0071D7] focus:outline-none focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

export function formatDateCourte(date: string): string {
  const [annee, mois, jour] = date.split('-');
  if (!annee || !mois || !jour) return date;
  return `${jour}/${mois}/${annee}`;
}
