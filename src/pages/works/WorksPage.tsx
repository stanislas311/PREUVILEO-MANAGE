import React from 'react';
import { ModuleShell } from '@/components/ui/ModuleShell';
import { media } from '@/data/media';

export const WorksPage: React.FC = () => (
  <ModuleShell
    eyebrow="Devis · Factures · Photos avant / après"
    title="Travaux & déductions"
    subtitle="Ordres de travail, pièces jointes et imputation sur versements ou caution."
    image={media.residences[3]}
    primaryAction={{ label: '+ Nouvel ordre de travail' }}
  >
    <ul className="space-y-2 text-[14px] text-slate-700">
      <li>· Travaux courants vs remise en état</li>
      <li>· Accord propriétaire</li>
      <li>· Photos et factures jointes</li>
    </ul>
  </ModuleShell>
);
