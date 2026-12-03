import React from 'react';
import type { Proprietaire, Propriete } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { computeOwnerStatement } from '@/services/disbursementService';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Printer, X, ShieldCheck } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import ramiaLogo from '@/assets/logo/ramia-logo.png';

interface ReleveProprietairePreviewProps {
  proprietaire: Proprietaire;
  mois: number;
  annee: number;
  proprietes: Propriete[];
  isCloture: boolean;
  onClose: () => void;
}

export const ReleveProprietairePreview: React.FC<ReleveProprietairePreviewProps> = ({
  proprietaire,
  mois,
  annee,
  proprietes,
  isCloture,
  onClose,
}) => {
  const { state } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;

  const handlePrint = () => {
    window.print();
  };

  // Calcul du relevé pour toutes les propriétés du propriétaire
  const statements = proprietes.map((prop) =>
    computeOwnerStatement({
      proprietaire,
      propriete: prop,
      mois,
      annee,
      logements: state.logements,
      baux: state.baux,
      echeances: state.echeances,
      travaux: state.travaux,
      mandats: state.mandats,
      dateRef,
    })
  );

  const totalLoyers = statements.reduce((s, st) => s + st.loyersEncaisses, 0);
  const totalFrais = statements.reduce((s, st) => s + st.fraisAgence, 0);
  const totalTravaux = statements.reduce((s, st) => s + st.montantTravaux, 0);
  const totalNet = statements.reduce((s, st) => s + st.montantAVerser, 0);

  // Tous les travaux déduits pour ce propriétaire ce mois-ci
  const travauxDeduits = state.travaux.filter(
    (t) =>
      proprietes.some((p) => p.id === t.proprieteId) &&
      !t.estRemiseEnEtat &&
      t.statut === 'TERMINE' &&
      t.date.startsWith(`${annee}-${String(mois).padStart(2, '0')}`)
  );

  const numReleve = `REL-${annee}-${String(mois).padStart(2, '0')}-${String(proprietaire.id).padStart(4, '0')}`;
  const dateEmissionFormatee = `15/${String(mois === 12 ? 1 : mois + 1).padStart(2, '0')}/${mois === 12 ? annee + 1 : annee}`;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Relevé de gestion propriétaire · ${formatMoisAnnee(mois, annee)}`}
      maxWidth="max-w-4xl"
      showCloseButton={false}
      bodyClassName="bg-slate-100/80 p-4 sm:p-6 md:p-8 dark:bg-slate-950/80 print:overflow-visible print:bg-white print:p-0"
      header={
        <div data-modal-header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900 print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0071D7]/10 text-[#0071D7]">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                Relevé de gestion propriétaire · {formatMoisAnnee(mois, annee)}
              </h2>
              <p className="text-[12px] text-slate-500">
                {proprietaire.prenom || ''} {proprietaire.nom} · Réf. {numReleve}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isCloture && (
              <Badge variant="partiel" className="mr-2">
                Provisoire
              </Badge>
            )}
            {isCloture && (
              <Badge variant="solde" className="mr-2">
                Clôturé & Validé
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              iconLeft={<Printer size={15} />}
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
            id="releve-print"
            data-print-root
            className="print-sheet relative w-full max-w-[210mm] min-h-[297mm] bg-white p-8 sm:p-10 md:p-12 shadow-md border border-slate-200/80 rounded-sm text-slate-900 flex flex-col justify-between dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800"
          >
            {/* Filigrane PROVISOIRE si non clôturé */}
            {!isCloture && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none z-0">
                <span className="rotate-[-28deg] text-[78px] font-black uppercase tracking-widest text-slate-300/35 dark:text-slate-600/20">
                  PROVISOIRE
                </span>
              </div>
            )}

            <div className="relative z-10 space-y-6">
              {/* En-tête du relevé avec logo officiel */}
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
                <div className="flex items-start gap-3.5">
                  <img
                    src={ramiaLogo}
                    alt={state.config.nomAgence}
                    className="h-14 w-auto shrink-0 object-contain"
                  />
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0071D7]">
                      Relevé de gestion locative
                    </div>
                    <div className="text-[17px] font-semibold text-slate-900 dark:text-white">
                      {state.config.nomAgence}
                    </div>
                    <div className="text-[11.5px] text-slate-500">
                      {state.config.adresseAgence} · {state.config.localite}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      CC N° {state.config.ccAgence} · RCCM : {state.config.rccmAgence} · Tél. {state.config.telephoneAgence}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[12px] font-semibold text-slate-900 dark:text-white">
                    N° {numReleve}
                  </div>
                  <div className="text-[12px] text-slate-500">
                    Fait à {state.config.localite}, le {dateEmissionFormatee}
                  </div>
                  {!isCloture ? (
                    <div className="mt-1 inline-block text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      [ Mention : Provisoire ]
                    </div>
                  ) : (
                    <div className="mt-1 inline-block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      [ Document Définitif Clôturé ]
                    </div>
                  )}
                </div>
              </div>

              {/* Fiche Bailleur & Mandat */}
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50/80 p-4 border border-slate-200/70 text-[12.5px] dark:bg-slate-800/40 dark:border-slate-700">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Propriétaire bailleur
                  </div>
                  <div className="mt-1 text-[14px] font-semibold text-slate-900 dark:text-white">
                    {proprietaire.prenom || ''} {proprietaire.nom}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Tél : {proprietaire.telephone}
                  </div>
                  {proprietaire.adresse && (
                    <div className="text-slate-500">{proprietaire.adresse}</div>
                  )}
                  <div className="mt-1 text-[11.5px] text-slate-500">
                    Règlement : {proprietaire.coordonneesPaiement || 'Mobile Money / Virement'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Période & Mandat
                  </div>
                  <div className="mt-1 text-[14px] font-semibold text-slate-900 dark:text-white">
                    Mois de {formatMoisAnnee(mois, annee)}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Commission agence appliquée :{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {statements[0]?.tauxApplique ?? 10} %
                    </strong>
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-1">
                    Date prévisionnelle de virement : {dateEmissionFormatee}
                  </div>
                </div>
              </div>

              {/* Détail par propriété et logements */}
              {statements.map((st) => {
                const prop = proprietes.find((p) => p.id === st.proprieteId);
                return (
                  <div key={st.proprieteId} className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1 dark:border-slate-700">
                      <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                        {prop?.nom} · {prop?.localite}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {st.lignes.length} logement(s) sous gestion
                      </div>
                    </div>

                    <table className="w-full text-left text-[12px] border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700">
                          <th className="py-1.5 font-medium">Logement</th>
                          <th className="py-1.5 text-right font-medium">Attendu</th>
                          <th className="py-1.5 text-right font-medium">Encaissé</th>
                          <th className="py-1.5 text-right font-medium">Reste dû</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {st.lignes.map((l) => (
                          <tr key={l.logementId} className="hover:bg-slate-50/50">
                            <td className="py-1.5 font-medium text-slate-800 dark:text-slate-200">
                              {l.designation}
                            </td>
                            <td className="py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-400">
                              {formatFCFA(l.loyerAttendu)}
                            </td>
                            <td className="py-1.5 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                              {formatFCFA(l.loyerEncaisse)}
                            </td>
                            <td className="py-1.5 text-right tabular-nums text-slate-500">
                              {formatFCFA(l.resteDu)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}

              {/* Justification des travaux déduits */}
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Détail des travaux & interventions déduits
                </div>
                {travauxDeduits.length === 0 ? (
                  <p className="text-[12px] italic text-slate-500">
                    Aucun travail d&apos;entretien imputé sur les loyers de ce mois.
                  </p>
                ) : (
                  <table className="w-full text-left text-[12px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700">
                        <th className="py-1 font-medium">Date</th>
                        <th className="py-1 font-medium">Nature des travaux</th>
                        <th className="py-1 font-medium">Justificatif</th>
                        <th className="py-1 text-right font-medium">Montant déduit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {travauxDeduits.map((t) => (
                        <tr key={t.id}>
                          <td className="py-1.5 tabular-nums text-slate-600 dark:text-slate-400">
                            {t.date.split('-').reverse().join('/')}
                          </td>
                          <td className="py-1.5 text-slate-800 dark:text-slate-200">
                            {t.description}
                          </td>
                          <td className="py-1.5 text-[11px] text-slate-500">
                            {t.justificatifs && t.justificatifs.length > 0
                              ? t.justificatifs.join(', ')
                              : 'Facture acquittée'}
                          </td>
                          <td className="py-1.5 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                            {formatFCFA(t.montant)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Bandeau de totaux : GRILLE À COLONNES FIXES (Point A.4) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="grid grid-cols-4 gap-4 text-right">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                      Total encaissé
                    </div>
                    <div className="mt-1 text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatFCFA(totalLoyers)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                      Frais agence ({statements[0]?.tauxApplique ?? 10} %)
                    </div>
                    <div className="mt-1 text-[15px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {formatFCFA(totalFrais)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                      Travaux déduits
                    </div>
                    <div className="mt-1 text-[15px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {formatFCFA(totalTravaux)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-[#0071D7] uppercase tracking-wide">
                      Net à verser
                    </div>
                    <div className="mt-1 text-[17px] font-bold tabular-nums text-[#0071D7]">
                      {formatFCFA(totalNet)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Zone de signature et cachet */}
            <div className="report-footer-signature relative z-10 mt-10 pt-6 border-t border-slate-200 text-[12px] text-slate-500 dark:border-slate-700 flex justify-between items-end">
              <div>
                <div>Document établi par {state.config.nomAgence}</div>
                <div className="text-[11px] text-slate-400">
                  {state.config.localite} · Tél. {state.config.telephoneAgence} · CC {state.config.ccAgence} · RCCM {state.config.rccmAgence}
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium text-slate-700 dark:text-slate-300">
                  Pour {state.config.nomAgence} / La Direction
                </div>
                <div className="mt-3 h-16 w-48 border-b border-dashed border-slate-300 dark:border-slate-600 inline-block" />
                <div className="text-[10px] text-slate-400">Signature & Cachet officiel</div>
              </div>
            </div>
          </div>
      </div>
    </Modal>
  );
};
