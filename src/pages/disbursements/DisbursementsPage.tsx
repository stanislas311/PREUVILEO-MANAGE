import React from 'react';
import { ModuleShell } from '@/components/ui/ModuleShell';
import { media } from '@/data/media';

export const DisbursementsPage: React.FC = () => (
  <ModuleShell
    eyebrow="Commissions · Relevés · Versements"
    title="Versements propriétaires"
    subtitle="Calcul net à verser, validation direction et relevés mensuels avant le 15."
    image={media.residences[2]}
    primaryAction={{ label: 'Préparer les versements' }}
  >
    <ul className="space-y-2 text-[14px] text-slate-700">
      <li>· Loyers encaissés − 10 % commission − travaux</li>
      <li>· Statuts « À verser » / « Versé »</li>
      <li>· Export relevé propriétaire</li>
    </ul>
  </ModuleShell>
);
