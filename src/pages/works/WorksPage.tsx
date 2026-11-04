import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Wrench } from 'lucide-react';

export const WorksPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<Wrench size={48} color="#1565C0" />}
        title="Suivi des travaux et déductions (Lot 3)"
        description="La gestion des devis, factures d'artisans et imputation sur les versements propriétaires sera finalisée au Lot 3."
      />
    </div>
  );
};
