import React from 'react';
import { ModuleShell } from '@/components/ui/ModuleShell';
import { media } from '@/data/media';

export const ReportsPage: React.FC = () => (
  <ModuleShell
    eyebrow="Exports · Relevés · Synthèses"
    title="Rapports & Relevés"
    subtitle="États journaliers, exports Excel et récapitulatifs pour la direction."
    image={media.dashboardBanner}
    primaryAction={{ label: 'Exporter Excel' }}
  >
    <ul className="space-y-2 text-[14px] text-slate-700">
      <li>· État journalier des encaissements</li>
      <li>· Relevés propriétaires PDF</li>
      <li>· Synthèse mensuelle d’activité</li>
    </ul>
  </ModuleShell>
);
