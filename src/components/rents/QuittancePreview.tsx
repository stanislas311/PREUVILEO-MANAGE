import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { ConfigurationApp, Locataire, Logement, Proprietaire, Quittance } from '@/types';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Printer, Copy, XCircle, X } from 'lucide-react';
import ramiaLogo from '@/assets/logo/ramia-logo.png';

type AgencyIdentity = Pick<
  ConfigurationApp,
  | 'nomAgence'
  | 'localite'
  | 'activitesAgence'
  | 'adresseAgence'
  | 'ccAgence'
  | 'rccmAgence'
  | 'telephoneAgence'
  | 'emailAgence'
>;

interface QuittancePreviewProps {
  quittance: Quittance;
  locataire?: Locataire;
  logement?: Logement;
  proprietaire?: Proprietaire;
  agence: AgencyIdentity;
  documentTitle?: string;
  motifDefault?: string;
  hideNumber?: boolean;
  onDuplicata?: () => void;
  onAnnuler?: () => void;
  onClose?: () => void;
}

export const QuittancePreview: React.FC<QuittancePreviewProps> = ({
  quittance: q,
  locataire,
  logement,
  proprietaire,
  agence,
  documentTitle = 'QUITTANCE DE LOYER',
  motifDefault,
  hideNumber = false,
  onDuplicata,
  onAnnuler,
  onClose,
}) => {
  const [deuxExemplaires, setDeuxExemplaires] = useState(false);
  const motif = q.motif || motifDefault || q.periodeCouverte;

  const handlePrint = () => window.print();
  const date = formatDateFR(q.dateEmission);
  const copies = deuxExemplaires ? ['ORIGINAL', 'COPIE AGENCE'] : ['ORIGINAL'];

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px] sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
              {documentTitle} {hideNumber ? '' : `N° ${formatNumeroQuittance(q.numero)}`}
            </span>
            {q.annulee && <Badge variant="destructive">Annulée</Badge>}
            {q.estDuplicata && !q.annulee && <Badge variant="neutre">Duplicata</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={deuxExemplaires}
                onChange={(event) => setDeuxExemplaires(event.target.checked)}
              />
              2 exemplaires par feuille
            </label>
            {onDuplicata && !q.annulee && (
              <Button variant="outline" size="sm" iconLeft={<Copy size={14} />} onClick={onDuplicata}>
                Duplicata
              </Button>
            )}
            {onAnnuler && !q.annulee && (
              <div className="ml-1 border-l border-slate-200 pl-2 dark:border-slate-700">
                <Button
                  variant="destructive"
                  size="sm"
                  iconLeft={<XCircle size={14} />}
                  onClick={onAnnuler}
                >
                  Annuler la quittance
                </Button>
              </div>
            )}
            <Button variant="outline" size="sm" iconLeft={<Printer size={14} />} onClick={handlePrint}>
              Imprimer A4
            </Button>
            {onClose && (
              <div className="ml-1 border-l border-slate-200 pl-2 dark:border-slate-700">
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
                  <X size={18} />
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto bg-slate-200/80 p-4 sm:p-8 dark:bg-slate-950/80 print:overflow-visible print:bg-white print:p-0">
          <div id="quittance-print-stack" className="mx-auto flex w-full max-w-[190mm] flex-col gap-6 print:gap-0">
            {copies.map((copyLabel) => (
              <article
                key={copyLabel}
                className="quittance-ticket print-sheet relative aspect-[2/1] w-full overflow-hidden bg-white text-slate-900 shadow-lg"
              >
                {q.annulee && <div className="quittance-watermark quittance-watermark-cancel">ANNULÉE</div>}
                {q.estDuplicata && !q.annulee && (
                  <div className="quittance-watermark">DUPLICATA</div>
                )}

                <div className="quittance-ticket-inner relative z-10 flex h-full flex-col border-l-2 border-dotted border-[#d64a42]">
                  <header className="quittance-ticket-header flex items-start gap-3 border-b border-dotted border-[#0872bd] pb-2">
                    <img src={ramiaLogo} alt="RAMIA GROUP" className="quittance-logo object-contain" />
                    <div className="min-w-0 flex-1 text-center leading-tight">
                      <div className="quittance-agency-name text-[#0869a9]">{agence.nomAgence}</div>
                      <div className="quittance-agency-activities text-[#d64a42]">
                        {agence.activitesAgence.split(' / ')[0]}
                      </div>
                      <div className="quittance-agency-activities quittance-agency-activities-second text-[#d64a42]">
                        {agence.activitesAgence.split(' / ').slice(1).join(' / ')}
                      </div>
                      <div className="quittance-agency-line text-[#0869a9]">{agence.adresseAgence}</div>
                      <div className="quittance-agency-line text-[#0869a9]">
                        CC. N° {agence.ccAgence} - RCCM.: {agence.rccmAgence}
                      </div>
                      <div className="quittance-agency-line text-[#0869a9]">
                        Tél.: {agence.telephoneAgence} - E-mail: {agence.emailAgence}
                      </div>
                    </div>
                    <div className="quittance-number-block shrink-0 text-right">
                      <div className="quittance-copy-label text-[#0869a9]">{copyLabel}</div>
                      <div className="quittance-bpf flex items-center justify-end gap-1">
                        <strong>BPF</strong>
                        <span className="quittance-amount-box">{formatFCFA(q.montant)}</span>
                      </div>
                      <div className="quittance-date">{agence.localite}, le {date}</div>
                      {!hideNumber && (
                        <div className="quittance-number text-[#d64a42]">
                          N° {formatNumeroQuittance(q.numero)}
                        </div>
                      )}
                    </div>
                  </header>

                  <div className="quittance-ticket-title text-center font-bold text-[#0869a9]">
                    {documentTitle}
                  </div>

                  <section className="quittance-fields flex min-h-0 flex-1 flex-col justify-between text-[#0869a9]">
                    <div className="quittance-field">
                      <span className="quittance-label">Reçu de :</span>
                      <span className="quittance-value">{locataire ? `${locataire.prenom} ${locataire.nom}` : '—'}</span>
                    </div>
                    <div className="quittance-field quittance-words-field">
                      <span className="quittance-label">Montant Total (en lettres) :</span>
                      <span className="quittance-value">{q.montantEnLettres}</span>
                    </div>
                    <div className="quittance-field quittance-reason-field">
                      <span className="quittance-label">Pour :</span>
                      <span className="quittance-value">{motif}</span>
                    </div>
                    {q.annulee && q.motifAnnulation && (
                      <div className="quittance-cancel-reason">Annulation : {q.motifAnnulation}</div>
                    )}
                  </section>

                  <footer className="quittance-ticket-footer flex items-end justify-between border-t border-dotted border-[#0872bd] pt-2">
                    <div className="quittance-advance text-[#0869a9]">
                      <span>Avance : {q.avance !== undefined ? formatFCFA(q.avance) : '/'}</span>
                      <span className="quittance-remainder">Reste : {q.reste !== undefined ? formatFCFA(q.reste) : '/'}</span>
                    </div>
                    <div className="quittance-signature text-center text-[#0869a9]">
                      <div>Le Responsable</div>
                      <div className="quittance-signature-line" />
                    </div>
                  </footer>
                  <span className="sr-only">
                    {logement?.designation || ''} {proprietaire?.nom || ''}
                  </span>
                </div>
              </article>
            ))}
          </div>
          <p className="mx-auto mt-3 max-w-[190mm] text-[11px] text-slate-600 print:hidden">
            Le motif est verrouillé après émission. Pour le corriger, annulez cette quittance avec un motif obligatoire, puis enregistrez un nouveau paiement.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
};
