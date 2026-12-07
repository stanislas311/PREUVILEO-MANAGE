import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAppStore } from '@/store/useAppStore';
import { travauxImputesSurCaution } from '@/services/lot3AccountingService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import type { Bail, Caution, Logement, Travaux } from '@/types';
import type { ImpayesSortieSummary } from '@/services/unitLifecycleService';
import { AlertTriangle, CheckCircle2, Key, Wrench } from 'lucide-react';

interface UnitLiberationDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logementId?: number;
  permission?: 'LOGEMENTS' | 'LOCATAIRES';
}

interface LiberationResult {
  bail: Bail;
  logement: Logement;
  caution?: Caution;
  montantRestitue: number;
  travauxDeduits: number;
  travauxRemiseEnEtat?: Travaux;
  impayesSortie: ImpayesSortieSummary;
  alerteImpayes?: string;
}

export const UnitLiberationDrawer: React.FC<UnitLiberationDrawerProps> = ({
  open,
  onOpenChange,
  logementId,
  permission = 'LOCATAIRES',
}) => {
  const { state, libererLogement } = useAppStore();
  const [dateSortie, setDateSortie] = useState(state.config.dateReferenceSimulation);
  const [loyerDemande, setLoyerDemande] = useState(0);
  const [observations, setObservations] = useState(
    'Logement rendu en bon état, clés restituées.'
  );
  const [travauxMontant, setTravauxMontant] = useState(0);
  const [travauxDescription, setTravauxDescription] = useState(
    'Travaux de remise en état constatés à la sortie'
  );
  const [accordProprietaire, setAccordProprietaire] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [soumission, setSoumission] = useState(false);
  const [impayesReconnus, setImpayesReconnus] = useState(false);
  const [result, setResult] = useState<LiberationResult | null>(null);

  const logement = state.logements.find((item) => item.id === logementId);
  const bail = state.baux.find(
    (item) => item.logementId === logementId && item.statut === 'ACTIF'
  );
  const propriete = logement
    ? state.proprietes.find((item) => item.id === logement.proprieteId)
    : undefined;
  const locataire = bail
    ? state.locataires.find((item) => item.id === bail.locataireId)
    : undefined;
  const caution = bail
    ? state.cautions.find((item) => item.bailId === bail.id)
    : undefined;
  const peutLiberer =
    verifierDroit(state.currentUser, permission, 'MODIFICATION') &&
    Boolean(logement && estProprieteAutorisee(state.currentUser, logement.proprieteId));

  const impayes = useMemo(() => {
    if (!bail) return { existe: false, nombreEcheances: 0, montantTotal: 0 };
    const echeances = state.echeances.filter(
      (echeance) =>
        echeance.bailId === bail.id &&
        echeance.statut !== 'SOLDEE' &&
        echeance.resteDu > 0
    );
    return {
      existe: echeances.length > 0,
      nombreEcheances: echeances.length,
      montantTotal: echeances.reduce((sum, echeance) => sum + echeance.resteDu, 0),
    };
  }, [bail, state.echeances]);

  const travauxExistants = bail
    ? travauxImputesSurCaution(state.travaux, bail.id)
    : 0;
  const totalTravaux = travauxExistants + Math.max(0, travauxMontant);
  const montantCaution = caution?.montantVerse ?? bail?.montantCaution ?? 0;
  const restitutionEstimee = Math.max(0, montantCaution - totalTravaux);

  useEffect(() => {
    if (!open) return;
    setDateSortie(state.config.dateReferenceSimulation);
    setLoyerDemande(logement?.loyerMensuel ?? 0);
    setObservations('Logement rendu en bon état, clés restituées.');
    setTravauxMontant(0);
    setTravauxDescription('Travaux de remise en état constatés à la sortie');
    setAccordProprietaire(false);
    setConfirmation(false);
    setImpayesReconnus(false);
    setResult(null);
    setSoumission(false);
  }, [open, logementId]);

  const dateValide =
    Boolean(dateSortie) &&
    (!bail || dateSortie >= bail.dateEntree) &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateSortie);
  const montantsValides =
    Number.isSafeInteger(loyerDemande) &&
    loyerDemande >= 0 &&
    Number.isSafeInteger(travauxMontant) &&
    travauxMontant >= 0;
  const travauxValides =
    travauxMontant === 0 ||
    (accordProprietaire && Boolean(travauxDescription.trim()));
  const confirmationValide =
    confirmation && (!impayes.existe || impayesReconnus);

  const handleSubmit = async () => {
    if (!logement || !bail) {
      toast.error('Aucun bail actif à libérer pour ce logement.');
      return;
    }
    if (soumission) return;
    if (!dateValide) {
      toast.error('La date de sortie doit être valide et postérieure à l’entrée.');
      return;
    }
    if (!montantsValides) {
      toast.error('Les montants doivent être des entiers positifs ou nuls.');
      return;
    }
    if (!travauxValides) {
      toast.error("Renseignez les travaux et confirmez l'accord du propriétaire.");
      return;
    }
    if (!confirmationValide) {
      toast.error(
        impayes.existe
          ? "Confirmez la libération et la prise de connaissance des impayés."
          : 'Confirmez explicitement la libération.'
      );
      return;
    }

    setSoumission(true);
    try {
      const liberation = await libererLogement({
        logementId: logement.id,
        dateSortie,
        loyerDemande,
        travauxRemiseEnEtat:
          travauxMontant > 0
            ? {
                description: travauxDescription,
                montant: travauxMontant,
                date: dateSortie,
                accordProprietaire,
                justificatifs: ['État des lieux de sortie'],
              }
            : undefined,
        etatDesLieuxSortie: {
          date: dateSortie,
          observations: observations.trim(),
        },
      });

      if (!liberation.success) {
        toast.error(liberation.message ?? "La libération n'a pas pu être enregistrée.");
        return;
      }

      setResult({
        bail: liberation.bail,
        logement: liberation.logement,
        caution: liberation.caution,
        montantRestitue: liberation.montantRestitue,
        travauxDeduits: liberation.travauxDeduits,
        travauxRemiseEnEtat: liberation.travauxRemiseEnEtat,
        impayesSortie: liberation.impayesSortie,
        alerteImpayes: liberation.alerteImpayes,
      });
      toast.success('Logement libéré ; le bail est clôturé et le logement devient vacant.');
    } finally {
      setSoumission(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Libérer le logement</SheetTitle>
          <SheetDescription>
            {result
              ? `${result.logement.designation}, ${propriete?.nom ?? 'Propriété'}, libéré le ${formatDateFR(result.logement.dateLiberation ?? dateSortie)}`
              : logement && bail
                ? `${logement.designation}, ${propriete?.nom ?? 'Propriété'}, ${locataire ? `${locataire.prenom} ${locataire.nom}` : 'Locataire'}`
                : 'Aucun bail actif sélectionné.'}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {result ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-[15px] font-semibold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 size={20} /> Logement libéré
                </div>
                <p className="mt-1 text-[13px] text-emerald-700 dark:text-emerald-300">
                  Le bail #{result.bail.id} est clôturé. Le logement est vacant depuis le{' '}
                  {formatDateFR(result.logement.dateLiberation ?? dateSortie)}.
                </p>
              </div>
              <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                  <dt className="text-slate-500">Caution restituée</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-emerald-700">
                    {formatFCFA(result.montantRestitue)}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                  <dt className="text-slate-500">Travaux déduits</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{formatFCFA(result.travauxDeduits)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                  <dt className="text-slate-500">Loyer demandé</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{formatFCFA(result.logement.loyerMensuel)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                  <dt className="text-slate-500">Impayés signalés</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {result.impayesSortie.existe
                      ? `${formatFCFA(result.impayesSortie.montantTotal)} (${result.impayesSortie.nombreEcheances})`
                      : 'Aucun'}
                  </dd>
                </div>
              </dl>
              {result.impayesSortie.existe && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    Les impayés restent suivis dans le dossier locataire et la page Impayés. Aucun blocage n&apos;a été appliqué.
                  </span>
                </div>
              )}
              <p className="text-[12px] text-slate-500">
                L&apos;état des lieux de sortie et la restitution ont été consignés au journal.
              </p>
            </div>
          ) : !peutLiberer ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              Vous n&apos;avez pas le droit de libérer ce logement.
            </div>
          ) : !logement || !bail ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-[13px] text-slate-500 dark:border-slate-700">
              Aucun bail actif n&apos;est rattaché à ce logement.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Date de sortie"
                  type="date"
                  min={bail.dateEntree}
                  value={dateSortie}
                  onChange={(event) => setDateSortie(event.target.value)}
                  required
                />
                <Input
                  label="Nouveau loyer demandé (FCFA)"
                  type="number"
                  min={0}
                  step={1000}
                  value={loyerDemande}
                  onChange={(event) => setLoyerDemande(Number(event.target.value))}
                  helper="Loyer affiché sur la prochaine attribution."
                />
              </div>

              <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300">
                État des lieux de sortie
                <textarea
                  className="mt-1.5 min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] font-normal text-slate-800 outline-none focus:border-[#0071D7] focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  value={observations}
                  onChange={(event) => setObservations(event.target.value)}
                  placeholder="Observations contradictoires, compteurs, clés..."
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center gap-2 text-[13px] font-semibold">
                  <Wrench size={15} className="text-[#0071D7]" />
                  Travaux de remise en état
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Montant à déduire (FCFA)"
                    type="number"
                    min={0}
                    step={1000}
                    value={travauxMontant}
                    onChange={(event) => setTravauxMontant(Number(event.target.value))}
                  />
                  <Input
                    label="Description"
                    value={travauxDescription}
                    onChange={(event) => setTravauxDescription(event.target.value)}
                    disabled={travauxMontant <= 0}
                  />
                </div>
                {travauxMontant > 0 && (
                  <label className="mt-3 flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={accordProprietaire}
                      onChange={(event) => setAccordProprietaire(event.target.checked)}
                      className="mt-0.5"
                    />
                    Accord du propriétaire obtenu pour ces travaux.
                  </label>
                )}
                {travauxExistants > 0 && (
                  <p className="mt-2 text-[12px] text-slate-500">
                    Travaux de remise en état déjà rattachés au bail : {formatFCFA(travauxExistants)}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/40">
                <div className="text-[13px] font-semibold">Récapitulatif de restitution</div>
                <dl className="mt-2 space-y-1.5 text-[12px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Caution versée</dt>
                    <dd className="font-medium tabular-nums">{formatFCFA(montantCaution)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Travaux déduits</dt>
                    <dd className="font-medium tabular-nums">{formatFCFA(totalTravaux)}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-slate-200 pt-1.5 dark:border-slate-700">
                    <dt className="font-medium">Montant à restituer</dt>
                    <dd className="font-semibold tabular-nums text-emerald-700">{formatFCFA(restitutionEstimee)}</dd>
                  </div>
                </dl>
              </div>

              {impayes.existe && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold">Impayés à la sortie</div>
                      <p className="mt-1">
                        {impayes.nombreEcheances} échéance(s) pour {formatFCFA(impayes.montantTotal)}. Ils restent suivis dans le dossier locataire et la page Impayés ; la libération n&apos;est pas bloquée.
                      </p>
                    </div>
                  </div>
                  <label className="mt-2 flex items-start gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={impayesReconnus}
                      onChange={(event) => setImpayesReconnus(event.target.checked)}
                      className="mt-0.5"
                    />
                    J&apos;ai pris connaissance des impayés.
                  </label>
                </div>
              )}

              <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-[12px] text-slate-700 dark:border-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={confirmation}
                  onChange={(event) => setConfirmation(event.target.checked)}
                  className="mt-0.5"
                />
                Je confirme la libération du logement, la clôture du bail et la restitution de la caution selon le récapitulatif.
              </label>
            </div>
          )}
        </div>

        <SheetFooter>
          {result ? (
            <Button variant="primary" onClick={() => onOpenChange(false)}>
              Fermer
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button
                variant="primary"
                onClick={handleSubmit}
                disabled={
                  !peutLiberer ||
                  !logement ||
                  !bail ||
                  !dateValide ||
                  !montantsValides ||
                  !travauxValides ||
                  !confirmationValide
                }
                loading={soumission}
                iconLeft={<Key size={14} />}
              >
                Confirmer la libération
              </Button>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
