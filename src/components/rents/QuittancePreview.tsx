import React from 'react';
import type { Locataire, Logement, Proprietaire, Quittance } from '@/types';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Printer, Copy, XCircle } from 'lucide-react';

interface QuittancePreviewProps {
  quittance: Quittance;
  locataire?: Locataire;
  logement?: Logement;
  proprietaire?: Proprietaire;
  agenceNom: string;
  agenceLocalite: string;
  onDuplicata?: () => void;
  onAnnuler?: () => void;
  onClose?: () => void;
}

export const QuittancePreview: React.FC<QuittancePreviewProps> = ({
  quittance: q,
  locataire,
  logement,
  proprietaire,
  agenceNom,
  agenceLocalite,
  onDuplicata,
  onAnnuler,
  onClose,
}) => {
  const handlePrint = () => window.print();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-slate-500">
            N° {formatNumeroQuittance(q.numero)}
          </span>
          {q.annulee && <Badge variant="destructive">Annulée</Badge>}
          {q.estDuplicata && !q.annulee && <Badge variant="neutre">Duplicata</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" iconLeft={<Printer size={14} />} onClick={handlePrint}>
            Imprimer A4
          </Button>
          {onDuplicata && !q.annulee && (
            <Button variant="outline" size="sm" iconLeft={<Copy size={14} />} onClick={onDuplicata}>
              Duplicata
            </Button>
          )}
          {onAnnuler && !q.annulee && (
            <Button
              variant="destructive"
              size="sm"
              iconLeft={<XCircle size={14} />}
              onClick={onAnnuler}
            >
              Annuler
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Fermer
            </Button>
          )}
        </div>
      </div>

      {/* Document A4 */}
      <div
        id="quittance-print"
        className="relative mx-auto max-w-[210mm] rounded-lg border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-700 dark:bg-slate-900 print:max-w-none print:border-0 print:shadow-none"
      >
        {q.annulee && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rotate-[-18deg] text-[64px] font-bold uppercase tracking-widest text-red-500/25">
              Annulée
            </span>
          </div>
        )}
        {q.estDuplicata && !q.annulee && (
          <div className="pointer-events-none absolute right-8 top-8 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Duplicata
          </div>
        )}

        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0071D7]">
              Quittance de loyer
            </div>
            <div className="mt-1 text-[20px] font-semibold text-slate-900 dark:text-white">
              {agenceNom}
            </div>
            <div className="text-[13px] text-slate-500">{agenceLocalite}</div>
          </div>
          <div className="text-right">
            <div className="text-[12px] text-slate-500">N° de quittance</div>
            <div className="text-[22px] font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatNumeroQuittance(q.numero)}
            </div>
            <div className="mt-1 text-[12px] text-slate-500">
              Émise le {formatDateFR(q.dateEmission)}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6 text-[13px]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Locataire
            </div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {locataire ? `${locataire.prenom} ${locataire.nom}` : '—'}
            </div>
            {locataire && (
              <div className="text-slate-500">{locataire.telephone}</div>
            )}
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Logement
            </div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {logement?.designation || '—'}
            </div>
            <div className="text-slate-500">
              Propriétaire :{' '}
              {proprietaire
                ? `${proprietaire.prenom || ''} ${proprietaire.nom}`.trim()
                : '—'}
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-[12px] text-slate-500">Période couverte</div>
              <div className="text-[15px] font-semibold text-slate-900 dark:text-white">
                {q.periodeCouverte}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-slate-500">Montant</div>
              <div className="text-[22px] font-semibold tabular-nums text-[#0071D7]">
                {formatFCFA(q.montant)}
              </div>
            </div>
          </div>
          <p className="mt-3 border-t border-slate-200 pt-3 text-[13px] italic text-slate-600 dark:border-slate-700 dark:text-slate-300">
            Arrêté la présente quittance à la somme de{' '}
            <strong className="not-italic font-semibold text-slate-800 dark:text-slate-100">
              {q.montantEnLettres}
            </strong>
            .
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-[13px]">
          <div>
            <div className="text-[11px] text-slate-500">Mode</div>
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {q.modePaiement === 'ESPECES' ? 'Espèces' : 'Mobile Money'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Référence</div>
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {q.referenceMM || '—'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500">Solde restant dû</div>
            <div className="font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatFCFA(q.soldeRestantDu)}
            </div>
          </div>
        </div>

        {q.annulee && q.motifAnnulation && (
          <p className="mt-4 text-[12px] text-red-600">
            Motif d’annulation : {q.motifAnnulation}
          </p>
        )}

        <div className="mt-10 flex justify-between text-[12px] text-slate-500">
          <div>
            Document établi par {agenceNom}
            <br />
            Gestion locative — {agenceLocalite}
          </div>
          <div className="text-right">
            Signature / cachet
            <div className="mt-8 h-10 w-36 border-b border-dashed border-slate-300" />
          </div>
        </div>
      </div>
    </div>
  );
};
