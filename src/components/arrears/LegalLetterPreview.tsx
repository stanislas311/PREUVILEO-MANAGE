import React, { useRef, useState } from 'react';
import type { Locataire, Logement, Proprietaire, Bail, Echeance } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { numberToFrenchWords } from '@/utils/numberToWords';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Printer, X, FileText, AlertCircle, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/Modal';
import { DocumentEditorModal } from '@/components/documents/DocumentEditorModal';
import ramiaLogo from '@/assets/logo/ramia-logo.png';

export type TypeCourrier = 'SOMMATION' | 'MISE_EN_DEMEURE';

interface LegalLetterPreviewProps {
  type: TypeCourrier;
  locataire: Locataire;
  logement: Logement;
  proprietaire: Proprietaire;
  bail: Bail;
  echeancesEnRetard: Echeance[];
  montantTotalDu: number;
  fraisProcedure?: number;
  dateReference: string;
  onClose: () => void;
}

export const LegalLetterPreview: React.FC<LegalLetterPreviewProps> = ({
  type,
  locataire,
  logement,
  proprietaire,
  bail,
  echeancesEnRetard,
  montantTotalDu,
  fraisProcedure = 0,
  dateReference,
  onClose,
}) => {
  const { state } = useAppStore();
  const agence = state.config;
  const handlePrint = () => window.print();
  const printRef = useRef<HTMLDivElement>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorHtml, setEditorHtml] = useState('');

  const handleEdit = () => {
    const node = printRef.current;
    if (!node) return;
    setEditorHtml(node.innerHTML);
    setEditorOpen(true);
  };

  const titreDocument =
    type === 'SOMMATION'
      ? 'SOMMATION DE PAYER SOUS TOUTES RÉSERVES'
      : 'MISE EN DEMEURE DE PAYER LES ARRIÉRÉS DE LOYER';

  const refCourrier = `${type === 'SOMMATION' ? 'SOM' : 'MED'}-${dateReference.substring(0, 4)}-${String(locataire.id).padStart(4, '0')}`;

  return (
    <>
    <Modal
      isOpen
      onClose={onClose}
      title={`${type === 'SOMMATION' ? 'Sommation de payer' : 'Mise en demeure'}, Réf. ${refCourrier}`}
      maxWidth="max-w-4xl"
      showCloseButton={false}
      bodyClassName="bg-slate-100/80 p-4 sm:p-6 md:p-8 dark:bg-slate-950/80 print:overflow-visible print:bg-white print:p-0"
      header={
        <div data-modal-header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900 print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500/10 text-[#FC5A0F]">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                {type === 'SOMMATION' ? 'Sommation de payer' : 'Mise en demeure'}, Réf. {refCourrier}
              </h2>
              <p className="text-[12px] text-slate-500">
                Locataire : {locataire.prenom} {locataire.nom}, Logement : {logement.designation}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="partiel">Modèle à valider</Badge>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<PenLine size={14} />}
              onClick={handleEdit}
            >
              Modifier et enregistrer
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<Printer size={14} />}
              onClick={handlePrint}
            >
              Imprimer A4
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </Button>
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-3 print:hidden">
          <Button variant="outline" size="sm" onClick={onClose}>
            Fermer
          </Button>
          <Button
            variant="outline"
            size="sm"
            iconLeft={<PenLine size={15} />}
            onClick={handleEdit}
          >
            Modifier et enregistrer
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconLeft={<Printer size={15} />}
            onClick={handlePrint}
          >
            Imprimer A4
          </Button>
        </div>
      }
    >
      <div className="flex justify-center">
          <div
            ref={printRef}
            id="courrier-print"
            data-print-root
            className="print-sheet relative w-full max-w-[210mm] min-h-[297mm] bg-white p-8 sm:p-10 md:p-12 shadow-md border border-slate-200/80 rounded-sm text-slate-900 flex flex-col justify-between dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800"
          >
            <div className="space-y-6">
              {/* En-tête officiel de l'agence */}
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
                <div className="flex items-start gap-3.5">
                  <img
                    src={ramiaLogo}
                    alt={agence.nomAgence}
                    className="h-14 w-auto shrink-0 object-contain"
                  />
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0071D7] dark:text-[#38A4F8]">
                      Administration &amp; Recouvrement
                    </div>
                    <div className="text-[17px] font-semibold text-slate-900 dark:text-white">
                      {agence.nomAgence}
                    </div>
                    <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      {agence.adresseAgence}, {agence.localite}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      CC N° {agence.ccAgence}, RCCM : {agence.rccmAgence}, Tél. {agence.telephoneAgence}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div className="text-[12px] font-semibold text-slate-900 dark:text-white">
                    Réf : {refCourrier}
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    Fait à {agence.localite}, le {formatDateFR(dateReference)}
                  </div>
                </div>
              </div>

              {/* Avertissement obligatoire explicite demandé par l'utilisateur */}
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-[11.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <strong>Avertissement administratif :</strong> Document type pré-rempli à titre de modèle à faire valider par la directrice de l&apos;agence ou par l&apos;huissier de justice territorialement compétent avant toute signification officielle.
                </div>
              </div>

              {/* Bloc Destinataire & Mandant */}
              <div className="grid grid-cols-2 gap-4 text-[13px]">
                <div className="rounded-lg bg-slate-50/80 p-3.5 border border-slate-200/70 dark:bg-slate-800/40 dark:border-slate-700">
                  <div className="text-[11px] font-semibold uppercase text-slate-400 dark:text-slate-400">
                    Bailleur représenté
                  </div>
                  <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {proprietaire.prenom || ''} {proprietaire.nom}
                  </div>
                  <div className="text-slate-500 text-[12px] dark:text-slate-400">
                    Représenté par {agence.nomAgence}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50/80 p-3.5 border border-slate-200/70 dark:bg-slate-800/40 dark:border-slate-700">
                  <div className="text-[11px] font-semibold uppercase text-slate-400 dark:text-slate-400">
                    Destinataire (Locataire)
                  </div>
                  <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {locataire.prenom} {locataire.nom}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 text-[12px]">
                    Logement : {logement.designation}, {logement.type}
                  </div>
                  <div className="text-slate-500 text-[12px] dark:text-slate-400">
                    Tél : {locataire.telephone} {locataire.numeroIdentite ? `, ${locataire.typeIdentite} : ${locataire.numeroIdentite}` : ''}
                  </div>
                </div>
              </div>

              {/* Titre officiel du document */}
              <div className="text-center py-2 border-y border-slate-200 dark:border-slate-700">
                <h3 className="text-[15px] font-bold tracking-wide uppercase text-slate-900 dark:text-white">
                  {titreDocument}
                </h3>
                <div className="text-[12px] text-slate-500 mt-0.5 dark:text-slate-400">
                  Bail d&apos;habitation en date du {formatDateFR(bail.dateEntree)}
                </div>
              </div>

              {/* Corps du courrier */}
              <div className="space-y-3.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                <p>
                  Madame, Monsieur <strong>{locataire.nom}</strong>,
                </p>

                <p>
                  En qualité de mandataire de gestion immobilière de votre bailleur, nous constatons qu&apos;à la date de ce jour, les loyers afférents au logement que vous occupez (référence <strong>{logement.designation}</strong>) n&apos;ont pas été intégralement réglés selon les termes convenus.
                </p>

                {/* Tableau récapitulatif des impayés */}
                <div className="rounded-lg border border-slate-200 bg-white dark:bg-slate-800/50 dark:border-slate-700 overflow-hidden">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 dark:bg-slate-900/60 dark:border-slate-700">
                        <th className="py-2 px-3 font-medium">Terme / Période</th>
                        <th className="py-2 px-3 font-medium">Date limite convenue</th>
                        <th className="py-2 px-3 text-right font-medium">Montant exigible</th>
                        <th className="py-2 px-3 text-right font-medium">Reste impayé</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {echeancesEnRetard.map((ech) => (
                        <tr key={ech.id}>
                          <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                            Mois {ech.mois}/{ech.annee}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                            {formatDateFR(ech.dateLimite)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                            {formatFCFA(ech.montant)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold text-red-600 dark:text-red-400">
                            {formatFCFA(ech.resteDu)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Récapitulation des sommes */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Montant total en principal restant dû :
                    </span>
                    <span className="text-[17px] font-bold tabular-nums text-red-600 dark:text-red-400">
                      {formatFCFA(montantTotalDu)}
                    </span>
                  </div>
                  <div className="mt-1 text-[12px] italic text-slate-600 dark:text-slate-300">
                    Soit la somme de : <strong className="text-slate-900 dark:text-white">{numberToFrenchWords(montantTotalDu)}</strong>.
                  </div>
                  {fraisProcedure > 0 && (
                    <div className="mt-2 text-[12px] text-slate-500 border-t border-slate-200 pt-2 dark:border-slate-700 dark:text-slate-400">
                      Frais et débours de procédure avancés par le propriétaire :{' '}
                      <span className="tabular-nums font-medium">{formatFCFA(fraisProcedure)}</span>.
                    </div>
                  )}
                </div>

                <p>
                  Par la présente, nous vous prions de bien vouloir régulariser sans délai votre situation financière en procédant au paiement de cette somme auprès de l&apos;agence {agence.nomAgence} à {agence.localite} ({agence.telephoneAgence}), ou en prenant immédiatement attache avec notre service gestion.
                </p>

                <p>
                  À défaut de régularisation ou d&apos;accord amiable formalisé, le dossier sera transmis à l&apos;huissier de justice territorialement compétent afin de mettre en œuvre les voies de droit appropriées, sous toutes réserves d&apos;usage.
                </p>
              </div>
            </div>

            {/* Zone de signature & cachet */}
            <div className="report-footer-signature mt-10 pt-6 border-t border-slate-200 text-[12px] text-slate-500 dark:border-slate-700 dark:text-slate-400 flex justify-between items-end">
              <div>
                <div className="text-slate-700 dark:text-slate-300">{agence.nomAgence}, Agence de {agence.localite}</div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Pour le compte du propriétaire bailleur, CC {agence.ccAgence}, RCCM {agence.rccmAgence}
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium text-slate-800 dark:text-slate-200">
                  La Directrice / L&apos;Huissier instrumentaire
                </div>
                <div className="mt-3 h-16 w-48 border-b border-dashed border-slate-300 dark:border-slate-600 inline-block" />
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Visa, Cachet & Signature</div>
              </div>
            </div>
          </div>
      </div>
    </Modal>
    <DocumentEditorModal
      isOpen={editorOpen}
      cible={{ bailId: bail.id }}
      initialHtml={editorHtml}
      initialTitle={titreDocument}
      defaultCategorie="Courrier"
      onClose={() => setEditorOpen(false)}
      onSaved={() => {
        toast.success('Courrier enregistré dans les documents du bail.');
        setEditorOpen(false);
      }}
    />
    </>
  );
};
