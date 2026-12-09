import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { formatFCFA } from '@/utils/currency';
import { Bail, Logement, Locataire } from '@/types';

interface RentRevisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (nouveauLoyer: number, dateEffet: string, motif: string) => void;
  bail: Bail;
  locataire?: Locataire;
  logement?: Logement;
}

export const RentRevisionModal: React.FC<RentRevisionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bail,
  locataire,
  logement,
}) => {
  const [nouveauLoyer, setNouveauLoyer] = useState<number>(bail.loyerConvenu);
  const [dateEffet, setDateEffet] = useState<string>('2026-12-01');
  const [motif, setMotif] = useState<string>('Révision triennale contractuelle');

  const difference = nouveauLoyer - bail.loyerConvenu;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nouveauLoyer <= 0 || !dateEffet) return;

    onSubmit(Number(nouveauLoyer), dateEffet, motif);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Révision du montant du loyer"
      subtitle="Modification contractuelle du loyer convenu."
      maxWidth="540px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            Appliquer la révision
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 text-[13px] dark:border-slate-700 dark:bg-slate-950/40">
          <div className="font-semibold text-slate-900 dark:text-white">
            Locataire : {locataire ? `${locataire.nom} ${locataire.prenom}` : 'Non défini'}
          </div>
          <div className="mt-0.5 text-slate-500">
            Logement : {logement ? `${logement.designation}` : ''}, Loyer actuel :{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatFCFA(bail.loyerConvenu)}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Nouveau loyer convenu (FCFA)"
            type="number"
            step="1000"
            min="5000"
            value={nouveauLoyer}
            onChange={(e) => setNouveauLoyer(Number(e.target.value))}
            required
          />
          <Input
            label="Date de prise d'effet (1er du mois)"
            type="date"
            value={dateEffet}
            onChange={(e) => setDateEffet(e.target.value)}
            required
          />
        </div>

        {difference !== 0 && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              backgroundColor: difference > 0 ? '#FAECE8' : '#EAF3ED',
              color: difference > 0 ? '#B83A2E' : '#1A6B3E',
              fontWeight: 600,
            }}
          >
            {difference > 0
              ? `Augmentation de +${formatFCFA(difference)} par mois`
              : `Baisse de ${formatFCFA(difference)} par mois`}
          </div>
        )}

        <Input
          label="Motif légal ou contractuel"
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="ex: Révision triennale, accord amiable, travaux d'amélioration..."
          required
        />

        <div
          style={{
            fontSize: '11px',
            color: '#5A6A85',
            backgroundColor: '#F8FAFD',
            padding: '10px 14px',
            borderRadius: '6px',
            lineHeight: 1.4,
          }}
        >
          <strong>Règle d'intégrité comptable :</strong> Le nouveau loyer s'appliquera aux échéances créées lors du prochain renouvellement du bail. Les échéances déjà générées ne changent pas.
        </div>
      </form>
    </Modal>
  );
};
