import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatFCFA } from '@/utils/currency';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';

interface QuickReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  locataireNom: string;
  locataireTelephone: string;
  logementDesignation: string;
  montantRestant: number;
  joursRetard: number;
  periode: string;
  nomAgence?: string;
  telephoneAgence?: string;
  localite?: string;
}

export const QuickReminderModal: React.FC<QuickReminderModalProps> = ({
  isOpen,
  onClose,
  locataireNom,
  locataireTelephone,
  logementDesignation,
  montantRestant,
  joursRetard,
  periode,
  nomAgence,
  telephoneAgence,
  localite,
}) => {
  const [copied, setCopied] = useState(false);

  const agence = nomAgence?.trim() || 'votre agence';
  const moyenPaiement = telephoneAgence?.trim()
    ? ` par Mobile Money au ${telephoneAgence.trim()}`
    : '';
  const lieuPaiement = localite?.trim() ? ` ou à l'agence de ${localite.trim()}` : '';

  const message = `Bonjour ${locataireNom}, ${agence} vous rappelle amicalement que le règlement de votre loyer pour ${logementDesignation} (${periode}) d'un montant de ${formatFCFA(montantRestant)} est en attente depuis ${joursRetard} jour(s). Merci de régulariser${moyenPaiement}${lieuPaiement}. Si votre paiement vient d'être effectué, merci de nous transmettre la référence. Cordialement, ${agence}.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success('Message copié dans le presse-papiers !');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error('Impossible de copier dans le presse-papiers');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Relance amiable (SMS / WhatsApp)"
      subtitle="Message pré-rédigé à copier manuellement. Aucun envoi automatisé."
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Fermer
          </Button>
          <Button
            variant="accent"
            iconLeft={copied ? <Check size={14} /> : <Copy size={14} />}
            onClick={handleCopy}
          >
            {copied ? 'Copié !' : 'Copier le message'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
          <div>
            <span className="font-semibold text-slate-900 dark:text-white">{locataireNom}</span>, <span className="text-slate-600 dark:text-slate-300">{locataireTelephone}</span>
          </div>
          <div className="text-red-600 dark:text-red-400 font-semibold tabular-nums">
            {formatFCFA(montantRestant)} ({joursRetard} j. de retard)
          </div>
        </div>

        <div className="relative">
          <textarea
            readOnly
            value={message}
            rows={6}
            className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-800 leading-relaxed dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200 font-sans focus:outline-none select-all"
          />
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          💡 Aucun SMS ni message WhatsApp n&apos;est envoyé de manière autonome par l&apos;application. Copiez le texte ci-dessus et transmettez-le via votre canal de communication habituel.
        </p>
      </div>
    </Modal>
  );
};
