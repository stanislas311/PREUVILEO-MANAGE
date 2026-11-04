import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Wallet } from 'lucide-react';

export const RentsPage: React.FC = () => {
  return (
    <div style={{ padding: '20px' }}>
      <EmptyState
        icon={<Wallet size={48} color="#1565C0" />}
        title="Gestion des loyers (Lot 2)"
        description="Le module d'encaissement, quittances, paiements partiels et avances sera finalisé au Lot 2."
      />
    </div>
  );
};
