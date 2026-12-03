import React, { useEffect, useState } from 'react';
import type {
  DossierImpaye,
  EtapeImpaye,
  EtapeImpayeHistorique,
  IssueImpaye,
  Locataire,
  Logement,
  Proprietaire,
  Bail,
} from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import {
  FileText,
  Clock,
  ArrowRight,
  ShieldAlert,
  Gavel,
  CheckCircle2,
  FileDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { isApiConfigured } from '@/api/client';

interface ArrearsCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: DossierImpaye;
  locataire: Locataire;
  logement: Logement;
  proprietaire: Proprietaire;
  bail: Bail;
  etapesHistorique: EtapeImpayeHistorique[];
  onOpenLetter: (type: 'SOMMATION' | 'MISE_EN_DEMEURE') => void;
}

const ETAPES_ORDRE: { key: EtapeImpaye; label: string; icon: React.ReactNode }[] = [
  { key: 'RELANCE', label: '1. Relance', icon: <Clock size={14} /> },
  { key: 'SOMMATION', label: '2. Sommation', icon: <FileText size={14} /> },
  { key: 'MISE_EN_DEMEURE', label: '3. Mise en demeure', icon: <ShieldAlert size={14} /> },
  { key: 'HUISSIER', label: '4. Huissier', icon: <Gavel size={14} /> },
  { key: 'ISSUE', label: '5. Issue', icon: <CheckCircle2 size={14} /> },
];

export const ArrearsCaseModal: React.FC<ArrearsCaseModalProps> = ({
  isOpen,
  onClose,
  dossier,
  locataire,
  logement,
  proprietaire,
  etapesHistorique,
  onOpenLetter,
}) => {
  const { state, avancerEtapeImpaye, cloturerDossierImpaye } = useAppStore();

  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';

  // Formulaire d'avancement d'étape
  const [prochaineEtape, setProchaineEtape] = useState<EtapeImpaye>(() => {
    switch (dossier.etapeActuelle) {
      case 'RELANCE':
        return 'SOMMATION';
      case 'SOMMATION':
        return 'MISE_EN_DEMEURE';
      case 'MISE_EN_DEMEURE':
        return 'HUISSIER';
      case 'HUISSIER':
        return 'ISSUE';
      default:
        return 'ISSUE';
    }
  });

  const [documentActe, setDocumentActe] = useState('');
  const [fraisActe, setFraisActe] = useState<number | ''>('');
  const [commentaireActe, setCommentaireActe] = useState('');

  // Formulaire de clôture
  const [issueChoisie, setIssueChoisie] = useState<IssueImpaye>('POURSUITE_EN_JUSTICE');
  const [commentaireCloture, setCommentaireCloture] = useState('');

  const currentStepIndex = ETAPES_ORDRE.findIndex((e) => e.key === dossier.etapeActuelle);

  useEffect(() => {
    const nextStep: Record<EtapeImpaye, EtapeImpaye> = {
      RELANCE: 'SOMMATION',
      SOMMATION: 'MISE_EN_DEMEURE',
      MISE_EN_DEMEURE: 'HUISSIER',
      HUISSIER: 'ISSUE',
      ISSUE: 'ISSUE',
    };
    setProchaineEtape(nextStep[dossier.etapeActuelle]);
  }, [dossier.etapeActuelle]);

  const handleAvancer = async () => {
    const res = await avancerEtapeImpaye(dossier.id, {
      etape: prochaineEtape,
      document: documentActe.trim() || undefined,
      frais: Number(fraisActe) || 0,
      commentaire: commentaireActe.trim() || undefined,
      responsableId: state.currentUser?.id ?? 1,
    });

    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success(`Dossier avancé à l'étape ${prochaineEtape}`);
    setDocumentActe('');
    setFraisActe('');
    setCommentaireActe('');
  };

  const handleCloturer = async () => {
    const res = await cloturerDossierImpaye(dossier.id, {
      issue: issueChoisie,
      commentaire: commentaireCloture.trim() || undefined,
    });

    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success('Dossier d’impayé clos selon l’issue choisie');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Dossier d'impayé #${dossier.id} · ${locataire.prenom} ${locataire.nom}`}
      subtitle={`${logement.designation} (${proprietaire.nom}) · Dette initiale : ${formatFCFA(dossier.montantDu)}`}
      maxWidth="max-w-3xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      }
    >
      <div className="space-y-6">
        {/* 1. Stepper d'avancement des étapes */}
        <div className="grid grid-cols-5 gap-2 border-b border-slate-200 pb-5 dark:border-slate-800">
          {ETAPES_ORDRE.map(({ key, label, icon }, idx) => {
            const isPassed = idx <= currentStepIndex;
            const isCurrent = key === dossier.etapeActuelle && !dossier.clos;
            const isClosedAtThis = key === 'ISSUE' && dossier.clos;

            return (
              <div
                key={key}
                className={`flex flex-col items-center text-center p-2 rounded-lg border transition-all ${
                  isClosedAtThis
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                    : isCurrent
                    ? 'border-[#0071D7] bg-[#0071D7]/10 text-[#0071D7] font-semibold dark:border-[#38A4F8] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]'
                    : isPassed
                    ? 'border-slate-200 bg-slate-50 text-slate-700 dark:bg-slate-800/40 dark:border-slate-700 dark:text-slate-300'
                    : 'border-slate-100 bg-white text-slate-400 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-500'
                }`}
              >
                <div className="mb-1">{icon}</div>
                <div className="text-[11px] leading-tight">{label}</div>
              </div>
            );
          })}
        </div>

        {/* 2. Récapitulatif financier du dossier */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500 uppercase dark:text-slate-400">
              Principal exigible
            </div>
            <div className="mt-1 text-[16px] font-bold tabular-nums text-red-600 dark:text-red-400">
              {formatFCFA(dossier.montantDu)}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">Arriérés cumulés</div>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500 uppercase dark:text-slate-400">
              Frais de procédure
            </div>
            <div className="mt-1 text-[16px] font-bold tabular-nums text-slate-800 dark:text-slate-200">
              {formatFCFA(dossier.fraisProcedure)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              À la charge du bailleur
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500 uppercase dark:text-slate-400">
              Statut du dossier
            </div>
            <div className="mt-1 text-[14px] font-semibold">
              {dossier.clos ? (
                <Badge variant="solde">
                  Clos · {dossier.issue === 'REGLEMENT' ? 'Dette soldée' : dossier.issue === 'EXPULSION_SANS_RECOUVREMENT' ? 'Expulsion' : 'Poursuite'}
                </Badge>
              ) : (
                <Badge variant="partiel">
                  En cours ({dossier.etapeActuelle})
                </Badge>
              )}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              Ouvert le {formatDateFR(dossier.dateOuverture)}
            </div>
          </div>
        </div>

        {/* 3. Historique chronologique des actes */}
        <div>
          <h4 className="text-[13px] font-semibold text-slate-900 dark:text-white mb-2.5">
            Historique des actes et démarches
          </h4>
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-[12.5px] border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 px-3 font-medium">Date</th>
                  <th className="py-2 px-3 font-medium">Étape</th>
                  <th className="py-2 px-3 font-medium">Document joint</th>
                  <th className="py-2 px-3 font-medium">Responsable / Commentaire</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {etapesHistorique.map((etape) => {
                  const resp = state.utilisateurs.find((u) => u.id === etape.responsableId);
                  return (
                    <tr key={etape.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 tabular-nums text-slate-600 dark:text-slate-400">
                        {formatDateFR(etape.date)}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                        {etape.etape}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                        {etape.document ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-[#0071D7] dark:text-[#38A4F8]">
                            <FileDown size={13} />
                            {etape.document}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {resp ? `${resp.prenom} ${resp.nom}` : 'Agent'}
                        </span>
                        {etape.commentaire && (
                          <span className="text-slate-500 block text-[11.5px] dark:text-slate-400">
                            {etape.commentaire}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Actions & Formulaires si non clos */}
        {!dossier.clos && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            {/* Raccourcis courriers pré-remplis A4 */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-orange-50/70 border border-orange-200/80 dark:bg-orange-950/20 dark:border-orange-900/40">
              <div>
                <div className="text-[13px] font-semibold text-orange-950 dark:text-orange-200">
                  Courriers administratifs pré-remplis (Format A4)
                </div>
                <div className="text-[11.5px] text-orange-800 dark:text-orange-300">
                  Modèles génériques à faire valider par la directrice ou l&apos;huissier
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft={<FileText size={14} />}
                  onClick={() => onOpenLetter('SOMMATION')}
                >
                  Sommation A4
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft={<ShieldAlert size={14} />}
                  onClick={() => onOpenLetter('MISE_EN_DEMEURE')}
                >
                  Mise en demeure A4
                </Button>
              </div>
            </div>

            {/* Passer à l'étape suivante */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 dark:border-slate-800 dark:bg-slate-900/50">
              <h5 className="text-[13px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ArrowRight size={15} className="text-[#0071D7] dark:text-[#38A4F8]" />
                Enregistrer le passage à l&apos;étape suivante
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Étape visée"
                  value={prochaineEtape}
                  onChange={(e) => setProchaineEtape(e.target.value as EtapeImpaye)}
                  options={[
                    { value: 'SOMMATION', label: '2. Sommation de payer' },
                    { value: 'MISE_EN_DEMEURE', label: '3. Mise en demeure' },
                    { value: 'HUISSIER', label: '4. Transmission Huissier' },
                    { value: 'ISSUE', label: '5. Constat issue finale' },
                  ]}
                />
                {isApiConfigured() ? (
                  <p className="self-center text-[12px] text-amber-700 dark:text-amber-300">
                    Les frais de procédure restent simulés et ne seront pas enregistrés par l’API.
                  </p>
                ) : (
                  <Input
                    label="Frais de procédure engagés (FCFA)"
                    type="number"
                    placeholder="0 (débours huissier, etc.)"
                    value={fraisActe}
                    onChange={(e) => setFraisActe(e.target.value === '' ? '' : Number(e.target.value))}
                    helper="Frais à la charge du propriétaire"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Document / Référence de l'acte"
                  placeholder="ex: Acte_Huissier_Sommation.pdf"
                  value={documentActe}
                  onChange={(e) => setDocumentActe(e.target.value)}
                />
                <Input
                  label="Commentaire de transmission"
                  placeholder="ex: Signifié par Maître Koffi à Bonoua"
                  value={commentaireActe}
                  onChange={(e) => setCommentaireActe(e.target.value)}
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleAvancer}
                  disabled={
                    (prochaineEtape === 'SOMMATION' || prochaineEtape === 'HUISSIER') &&
                    !isDirectrice
                  }
                >
                  Valider l&apos;étape {prochaineEtape}
                </Button>
              </div>
            </div>

            {/* Clôture / Issue choisie par le propriétaire */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h5 className="text-[13px] font-semibold text-slate-900 dark:text-white">
                Clôture du dossier (Décision / Issue du propriétaire)
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Issue arrêtée par le propriétaire"
                  value={issueChoisie}
                  onChange={(e) => setIssueChoisie(e.target.value as IssueImpaye)}
                  options={[
                    {
                      value: 'EXPULSION_SANS_RECOUVREMENT',
                      label: 'Expulsion sans recouvrement des arriérés',
                    },
                    {
                      value: 'POURSUITE_EN_JUSTICE',
                      label: 'Poursuite judiciaire pour recouvrement forcé',
                    },
                    {
                      value: 'REGLEMENT',
                      label: 'Règlement amiable / dette soldée',
                    },
                  ]}
                />
                <Input
                  label="Commentaire de clôture"
                  placeholder="ex: Ordonnance d'expulsion obtenue"
                  value={commentaireCloture}
                  onChange={(e) => setCommentaireCloture(e.target.value)}
                />
              </div>
              <div className="flex justify-end pt-1">
                <Button variant="accent" size="sm" onClick={handleCloturer}>
                  Clôturer définitivement le dossier
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
