import React from 'react';
import { ModuleShell } from '@/components/ui/ModuleShell';
import { media } from '@/data/media';

export const VacanciesPage: React.FC = () => {
  return (
    <ModuleShell
      eyebrow="Lots vacants · Visites · Candidats"
      title="Vacants & Candidats"
      subtitle="Suivi des logements libres, demandes de visite et conversion en locataires."
      image={media.interiorChambre}
      primaryAction={{ label: '+ Planifier une visite' }}
    >
      <ul className="space-y-2 text-[14px] text-slate-700">
        <li>· Fiches logements vacants avec photos</li>
        <li>· Agenda des visites</li>
        <li>· Passage candidat → locataire</li>
      </ul>
    </ModuleShell>
  );
};
