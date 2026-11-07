import React from 'react';
import { ModuleShell } from '@/components/ui/ModuleShell';
import { media } from '@/data/media';

export const ArrearsPage: React.FC = () => (
  <ModuleShell
    eyebrow="Relances · Sommations · Contentieux"
    title="Impayés & procédures"
    subtitle="Dossiers d’impayés, étapes légales et courriers prêts à imprimer."
    image={media.interiorSalon}
    primaryAction={{ label: 'Ouvrir un dossier' }}
  >
    <ul className="space-y-2 text-[14px] text-slate-700">
      <li>· Relance amiable → sommation → mise en demeure</li>
      <li>· Messages pré-rédigés (SMS / WhatsApp)</li>
      <li>· Suivi des frais de procédure</li>
    </ul>
  </ModuleShell>
);
