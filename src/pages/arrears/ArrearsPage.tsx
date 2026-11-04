import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { AlertTriangle } from 'lucide-react';

export const ArrearsPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<AlertTriangle size={48} color="#B83A2E" />}
        title="Gestion des impayés et contentieux (Lot 4)"
        description="Le suivi des dossiers d'impayés (relance, sommation, mise en demeure, huissier) et l'historique des actions seront finalisés au Lot 4."
      />
    </div>
  );
};
