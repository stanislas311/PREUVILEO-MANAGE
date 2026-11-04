import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { FileText } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<FileText size={48} color="#1565C0" />}
        title="États et rapports d'activité"
        description="L'état journalier des encaissements, les exports comptables Excel et récapitulatifs périodiques."
      />
    </div>
  );
};
