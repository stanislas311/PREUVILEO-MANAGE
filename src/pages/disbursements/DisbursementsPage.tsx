import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArrowLeftRight } from 'lucide-react';

export const DisbursementsPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<ArrowLeftRight size={48} color="#1565C0" />}
        title="Versements aux propriétaires (Lot 3)"
        description="Le calcul des commissions d'agence (10%), des acomptes et la génération des relevés mensuels seront finalisés au Lot 3."
      />
    </div>
  );
};
