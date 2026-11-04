import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Home } from 'lucide-react';

export const VacanciesPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<Home size={48} color="#1565C0" />}
        title="Logements vacants et candidats (Lot 5)"
        description="Le suivi des vacances locatives, fiches prospects/candidats et planification des visites seront finalisés au Lot 5."
      />
    </div>
  );
};
