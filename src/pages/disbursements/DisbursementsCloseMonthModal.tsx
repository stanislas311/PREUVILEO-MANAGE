import React from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, Info, Lock } from 'lucide-react';
import type { computeMonthlyDisbursementSummary } from '@/services/disbursementService';

type Summary = ReturnType<typeof computeMonthlyDisbursementSummary>;

interface DisbursementsCloseMonthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  mois: number;
  annee: number;
  aVerserCount: number;
  totalRestantAVerser: number;
  summary: Summary;
}

export const DisbursementsCloseMonthModal: React.FC<
  DisbursementsCloseMonthModalProps
> = ({ isOpen, onClose, onConfirm, mois, annee, aVerserCount, totalRestantAVerser, summary }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={`Clôturer le mois de ${formatMoisAnnee(mois, annee)}`}
    subtitle="Validation comptable officielle · Totaux figés"
    footer={
      <>
        <Button variant="outline" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="accent" iconLeft={<Lock size={14} />} onClick={onConfirm}>
          Confirmer la clôture
        </Button>
      </>
    }
  >
    <div className="space-y-4 text-[13px]">
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" size={16} />
          <p className="leading-relaxed">
            <span className="font-semibold">Quand clôturer ?</span> La clôture d&apos;un mois
            s&apos;effectue une fois les versements du mois enregistrés (généralement avant le 15
            du mois suivant).
          </p>
        </div>
      </div>

      {aVerserCount > 0 ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
              size={16}
            />
            <div>
              <div className="font-semibold text-amber-900 dark:text-amber-100">
                Avertissement : versements non encore enregistrés
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed">
                Attention : il reste actuellement{' '}
                <span className="font-bold">{aVerserCount} versement(s) non enregistré(s)</span>{' '}
                pour ce mois, pour un montant de{' '}
                <span className="font-bold tabular-nums">{formatFCFA(totalRestantAVerser)}</span>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              size={16}
            />
            <p className="text-[12px] leading-relaxed">
              Tous les versements du mois ont déjà été enregistrés et validés.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Résumé financier du mois ({formatMoisAnnee(mois, annee)})
        </div>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">Loyers encaissés</span>
            <span className="tabular-nums font-medium text-slate-900 dark:text-white">
              {formatFCFA(summary.totalLoyersEncaisses)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">Frais d&apos;agence</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              − {formatFCFA(summary.totalFraisAgence)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">Travaux déduits</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {summary.totalTravaux > 0 ? `− ${formatFCFA(summary.totalTravaux)}` : '0 FCFA'}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
            <span className="font-semibold text-slate-900 dark:text-white">Total à verser</span>
            <span className="tabular-nums font-bold text-[#FC5A0F]">
              {formatFCFA(summary.totalNetAVerser)}
            </span>
          </div>
          <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-[12px] dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              Versements restant à faire
            </span>
            <span
              className={cn(
                'tabular-nums font-semibold',
                aVerserCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              )}
            >
              {aVerserCount} versement(s) restant(s) · {formatFCFA(totalRestantAVerser)}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
        <span className="font-semibold text-slate-900 dark:text-white">Conséquence :</span> Les
        chiffres du mois seront définitivement figés pour la comptabilité. Une correction restera
        possible ensuite mais sera obligatoirement justifiée par un motif et tracée au journal
        d&apos;audit.
      </div>
    </div>
  </Modal>
);
