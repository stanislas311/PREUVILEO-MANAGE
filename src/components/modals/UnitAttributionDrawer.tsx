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
import { QuittancePreview } from '@/components/rents/QuittancePreview';
import { useAppStore } from '@/store/useAppStore';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { validerPieceIdentite } from '@/services/identityDocumentService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { validerRepartitionFraisEntree } from '@/utils/financialCalculations';
import type { Quittance } from '@/types';
import { ArrowRight, CheckCircle2, ExternalLink, Key } from 'lucide-react';
import {
  computeDateSortie,
  emptyNouveauLocataire,
  formatNom,
  nextMonthStart,
  STEPS,
  type AttributionResult,
  type NouveauLocataireForm,
  type TenantMode,
} from './unitAttribution/attributionModel';
import { AttributionTenantStep } from './unitAttribution/AttributionTenantStep';
import { AttributionLeaseStep } from './unitAttribution/AttributionLeaseStep';

interface UnitAttributionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLogementId?: number;
  defaultCandidatId?: number;
}


export const UnitAttributionDrawer: React.FC<UnitAttributionDrawerProps> = ({
  open,
  onOpenChange,
  defaultLogementId,
  defaultCandidatId,
}) => {
  const { state, attribuerLogement, setActiveScreen } = useAppStore();
  const [step, setStep] = useState(1);
  const [result, setResult] = useState<AttributionResult | null>(null);
  const [quittancePreview, setQuittancePreview] = useState<Quittance | null>(null);
  const [tenantMode, setTenantMode] = useState<TenantMode>('CANDIDAT');
  const [logementId, setLogementId] = useState<number>(0);
  const [candidatId, setCandidatId] = useState<number>(0);
  const [locataireId, setLocataireId] = useState<number>(0);
  const [rechercheLocataire, setRechercheLocataire] = useState('');
  const [nouveauLocataire, setNouveauLocataire] = useState<NouveauLocataireForm>(
    emptyNouveauLocataire
  );
  const [erreursPiece, setErreursPiece] = useState<Record<string, string>>({});
  const [dateEntree, setDateEntree] = useState(
    nextMonthStart(state.config.dateReferenceSimulation)
  );
  const [dureeMois, setDureeMois] = useState(12);
  const [loyerConvenu, setLoyerConvenu] = useState(60000);
  const [moisCaution, setMoisCaution] = useState(2);
  const [moisAvance, setMoisAvance] = useState(2);
  const [fraisEntree, setFraisEntree] = useState(60000);
  const [modeVersementEntree, setModeVersementEntree] = useState<'COMBINE' | 'SEPARE'>(
    'COMBINE'
  );
  const [nombreParties, setNombreParties] = useState<2 | 3>(2);
  const [partDemarcheur, setPartDemarcheur] = useState(30000);
  const [partProprietaire, setPartProprietaire] = useState(30000);
  const [partEntreprise, setPartEntreprise] = useState(0);
  const [confirmation, setConfirmation] = useState(false);
  const [soumission, setSoumission] = useState(false);

  const peutAttribuer = verifierDroit(state.currentUser, 'VACANTS', 'MODIFICATION');
  const vacantUnits = useMemo(
    () =>
      state.logements.filter(
        (unit) =>
          estProprieteAutorisee(state.currentUser, unit.proprieteId) &&
          getStatutLogementDerive(unit, state.baux) === 'VACANT'
      ),
    [state.logements, state.baux, state.currentUser]
  );
  const selectedLogement = state.logements.find((unit) => unit.id === logementId);
  const selectedPropriete = selectedLogement
    ? state.proprietes.find((propriete) => propriete.id === selectedLogement.proprieteId)
    : undefined;
  const selectedProprietaire = selectedPropriete
    ? state.proprietaires.find((owner) => owner.id === selectedPropriete.proprietaireId)
    : undefined;
  const candidatsDisponibles = state.candidats.filter(
    (candidat) =>
      candidat.logementViseId === logementId &&
      candidat.statutVisite === 'ACCEPTEE' &&
      !candidat.transformeEnLocataire
  );
  const locatairesDisponibles = state.locataires.filter(
    (locataire) =>
      !state.baux.some(
        (bail) => bail.locataireId === locataire.id && bail.statut === 'ACTIF'
      ) &&
      `${locataire.prenom} ${locataire.nom} ${locataire.code} ${locataire.telephone}`
        .toLocaleLowerCase('fr-FR')
        .includes(rechercheLocataire.trim().toLocaleLowerCase('fr-FR'))
  );
  const selectedCandidat = state.candidats.find((candidat) => candidat.id === candidatId);
  const selectedLocataire = state.locataires.find(
    (locataire) => locataire.id === locataireId
  );
  const dateSortie = computeDateSortie(dateEntree, dureeMois);
  const montantCaution = loyerConvenu * moisCaution;
  const montantAvance = loyerConvenu * moisAvance;
  const validationFrais = validerRepartitionFraisEntree(
    fraisEntree,
    partDemarcheur,
    partProprietaire,
    nombreParties === 3 ? partEntreprise : undefined
  );

  useEffect(() => {
    if (!open) return;
    const initialUnitId =
      defaultLogementId ??
      vacantUnits[0]?.id ??
      0;
    const unit = state.logements.find((item) => item.id === initialUnitId);
    const initialCandidat =
      defaultCandidatId ??
      state.candidats.find(
        (candidat) =>
          candidat.logementViseId === initialUnitId &&
          candidat.statutVisite === 'ACCEPTEE' &&
          !candidat.transformeEnLocataire
      )?.id ??
      0;
    setStep(1);
    setResult(null);
    setQuittancePreview(null);
    setLogementId(initialUnitId);
    setCandidatId(initialCandidat);
    setTenantMode(initialCandidat ? 'CANDIDAT' : 'NOUVEAU');
    setLocataireId(0);
    setRechercheLocataire('');
    setNouveauLocataire(emptyNouveauLocataire());
    setErreursPiece({});
    setDateEntree(nextMonthStart(state.config.dateReferenceSimulation));
    setDureeMois(12);
    setLoyerConvenu(unit?.loyerMensuel ?? 60000);
    setMoisCaution(2);
    setMoisAvance(2);
    setFraisEntree(unit?.loyerMensuel ?? 60000);
    setModeVersementEntree('COMBINE');
    setNombreParties(2);
    setPartDemarcheur(Math.floor((unit?.loyerMensuel ?? 60000) / 2));
    setPartProprietaire((unit?.loyerMensuel ?? 60000) - Math.floor((unit?.loyerMensuel ?? 60000) / 2));
    setPartEntreprise(0);
    setConfirmation(false);
    setSoumission(false);
  }, [open, defaultLogementId, defaultCandidatId]);

  useEffect(() => {
    if (!selectedLogement) return;
    setLoyerConvenu(selectedLogement.loyerMensuel);
    setFraisEntree(selectedLogement.loyerMensuel);
    setCandidatId(
      state.candidats.find(
        (candidat) =>
          candidat.logementViseId === selectedLogement.id &&
          candidat.statutVisite === 'ACCEPTEE' &&
          !candidat.transformeEnLocataire
      )?.id ?? 0
    );
  }, [logementId]);

  useEffect(() => {
    if (nombreParties === 2) {
      const moitie = Math.floor(fraisEntree / 2);
      setPartDemarcheur(moitie);
      setPartProprietaire(fraisEntree - moitie);
      setPartEntreprise(0);
    } else {
      const tiers = Math.floor(fraisEntree / 3);
      setPartDemarcheur(tiers);
      setPartProprietaire(tiers);
      setPartEntreprise(fraisEntree - tiers * 2);
    }
  }, [fraisEntree, nombreParties]);

  const validationPiece = useMemo(
    () => validerPieceIdentite(nouveauLocataire),
    [nouveauLocataire]
  );

  const canContinueFromTenant =
    logementId > 0 &&
    ((tenantMode === 'CANDIDAT' && candidatId > 0) ||
      (tenantMode === 'EXISTANT' && locataireId > 0) ||
      (tenantMode === 'NOUVEAU' &&
        Boolean(nouveauLocataire.nom.trim()) &&
        Boolean(nouveauLocataire.prenom.trim()) &&
        Boolean(nouveauLocataire.telephone.trim()) &&
        validationPiece.ok));

  const canContinueFromLease =
    Boolean(dateEntree) &&
    dureeMois > 0 &&
    loyerConvenu > 0 &&
    moisCaution >= 0 &&
    moisAvance >= 0 &&
    fraisEntree >= 0 &&
    validationFrais.valide;

  const handleNext = () => {
    if (step === 1 && !canContinueFromTenant) {
      const renseignementsLocataireRemplis =
        Boolean(nouveauLocataire.nom.trim()) &&
        Boolean(nouveauLocataire.prenom.trim()) &&
        Boolean(nouveauLocataire.telephone.trim());
      if (logementId > 0 && tenantMode === 'NOUVEAU' && renseignementsLocataireRemplis && !validationPiece.ok) {
        setErreursPiece(validationPiece.erreurs);
        toast.error('Vérifiez les informations de la pièce d’identité.');
        return;
      }
      toast.error('Sélectionnez un logement et un locataire.');
      return;
    }
    if (step === 2 && !canContinueFromLease) {
      toast.error(validationFrais.message ?? 'Vérifiez les conditions du bail.');
      return;
    }
    setStep((current) => Math.min(3, current + 1));
  };

  const handleSubmit = async () => {
    if (!confirmation || soumission) {
      if (!confirmation) toast.error("Confirmez explicitement l'attribution.");
      return;
    }
    const pieceAttribution = validationPiece.ok ? validationPiece.data : null;
    if (tenantMode === 'NOUVEAU' && !pieceAttribution) {
      if (!validationPiece.ok) setErreursPiece(validationPiece.erreurs);
      toast.error('Vérifiez les informations de la pièce d’identité.');
      return;
    }
    setSoumission(true);
    try {
      const result = await attribuerLogement({
        logementId,
        candidatId: tenantMode === 'CANDIDAT' ? candidatId : undefined,
        locataireId: tenantMode === 'EXISTANT' ? locataireId : undefined,
        nouveauLocataire:
          tenantMode === 'NOUVEAU' && pieceAttribution
            ? {
                nom: nouveauLocataire.nom,
                prenom: nouveauLocataire.prenom,
                telephone: nouveauLocataire.telephone,
                telephoneSecondaire: nouveauLocataire.telephoneSecondaire || undefined,
                typeIdentite: pieceAttribution.typeIdentite,
                numeroIdentite: pieceAttribution.numeroIdentite,
                dateExpirationPiece: pieceAttribution.dateExpirationPiece,
                dateDelivrancePiece: pieceAttribution.dateDelivrancePiece,
                profession: nouveauLocataire.profession || undefined,
              }
            : undefined,
        bail: {
          dateEntree,
          dateSortie,
          loyerConvenu,
          moisCaution,
          montantCaution,
          moisAvance,
          montantAvance,
          fraisEntree,
        },
        modeVersementEntree,
        fraisEntreeSplit: {
          nombreParties,
          partDemarcheur,
          partProprietaire,
          partEntreprise: nombreParties === 3 ? partEntreprise : undefined,
        },
      });
      if (!result.success) {
        toast.error(result.message ?? "L'attribution n'a pas pu être enregistrée.");
        return;
      }
      setResult({
        bail: result.bail,
        logement: result.logement,
        locataire: result.locataire,
        quittances: result.quittances,
      });
      setStep(4);
      toast.success('Logement attribué ; bail, caution et quittances créés.');
    } finally {
      setSoumission(false);
    }
  };

  const openTenantFile = () => {
    if (!result) return;
    onOpenChange(false);
    setActiveScreen('tenant_detail', { tenantId: result.locataire.id });
  };

  const tenantLabel =
    tenantMode === 'CANDIDAT'
      ? selectedCandidat
        ? formatNom(selectedCandidat.prenom, selectedCandidat.nom)
        : 'Aucun candidat sélectionné'
      : tenantMode === 'EXISTANT'
        ? selectedLocataire
          ? formatNom(selectedLocataire.prenom, selectedLocataire.nom)
          : 'Aucun locataire sélectionné'
        : formatNom(nouveauLocataire.prenom, nouveauLocataire.nom) || 'Nouveau locataire';

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Attribuer un logement</SheetTitle>
            <SheetDescription>
              {selectedLogement
                ? `${selectedLogement.designation}, ${selectedPropriete?.nom ?? 'Propriété'}`
                : 'Sélectionnez un logement vacant et son futur locataire.'}
            </SheetDescription>
            <div className="flex flex-wrap gap-2 pt-2">
              {STEPS.map((item) => (
                <span
                  key={item.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    step === item.id
                      ? 'bg-[#0071D7] text-white'
                      : step > item.id
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {step > item.id ? <CheckCircle2 size={12} /> : <span>{item.id}</span>}
                  {item.label}
                </span>
              ))}
            </div>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {!peutAttribuer ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                Vous n&apos;avez pas le droit de modifier les vacants et candidats.
              </div>
            ) : step === 4 && result ? (
              <div className="space-y-5">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 size={20} /> Logement attribué
                  </div>
                  <p className="mt-1 text-[13px] text-emerald-700 dark:text-emerald-300">
                    Le bail est actif et le logement n&apos;apparaît plus dans les vacants.
                  </p>
                </div>
                <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <dt className="text-slate-500">Locataire</dt>
                    <dd className="mt-1 font-semibold">
                      {formatNom(result.locataire.prenom, result.locataire.nom)} ({result.locataire.code})
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <dt className="text-slate-500">Logement</dt>
                    <dd className="mt-1 font-semibold">{result.logement.designation}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <dt className="text-slate-500">Bail</dt>
                    <dd className="mt-1 font-semibold">#{result.bail.id}, entrée {formatDateFR(result.bail.dateEntree)}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <dt className="text-slate-500">Caution / avance</dt>
                    <dd className="mt-1 font-semibold">
                      {formatFCFA(result.bail.montantCaution)} / {formatFCFA(result.bail.montantAvance)}
                    </dd>
                  </div>
                </dl>
                <div className="rounded-xl border border-slate-200 p-3 text-[12px] dark:border-slate-700">
                  <div className="font-medium text-slate-700 dark:text-slate-200">Quittances d&apos;entrée</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {result.quittances.length ? (
                      result.quittances.map((quittance) => (
                        <button
                          key={quittance.id}
                          type="button"
                          onClick={() => setQuittancePreview(quittance)}
                          className="rounded-full bg-[#0071D7]/10 px-2 py-1 font-medium text-[#0071D7] hover:bg-[#0071D7]/20"
                        >
                          N° {quittance.numero.toString().padStart(7, '0')}
                        </button>
                      ))
                    ) : (
                      <span className="text-slate-500">Aucune quittance émise.</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" iconLeft={<ExternalLink size={14} />} onClick={openTenantFile}>
                    Ouvrir le dossier locataire
                  </Button>
                  {result.quittances[0] && (
                    <Button
                      variant="outline"
                      onClick={() => setQuittancePreview(result.quittances[0])}
                    >
                      Voir la quittance
                    </Button>
                  )}
                </div>
              </div>
            ) : step === 1 ? (
              <AttributionTenantStep
                vacantUnits={vacantUnits}
                logementId={logementId}
                setLogementId={setLogementId}
                selectedProprietaire={selectedProprietaire}
                selectedPropriete={selectedPropriete}
                tenantMode={tenantMode}
                setTenantMode={setTenantMode}
                candidatsDisponibles={candidatsDisponibles}
                candidatId={candidatId}
                setCandidatId={setCandidatId}
                locatairesDisponibles={locatairesDisponibles}
                rechercheLocataire={rechercheLocataire}
                setRechercheLocataire={setRechercheLocataire}
                locataireId={locataireId}
                setLocataireId={setLocataireId}
                nouveauLocataire={nouveauLocataire}
                setNouveauLocataire={setNouveauLocataire}
                erreursPiece={erreursPiece}
                setErreursPiece={setErreursPiece}
              />
            ) : step === 2 ? (
              <AttributionLeaseStep
                dateEntree={dateEntree}
                setDateEntree={setDateEntree}
                dureeMois={dureeMois}
                setDureeMois={setDureeMois}
                loyerConvenu={loyerConvenu}
                setLoyerConvenu={setLoyerConvenu}
                fraisEntree={fraisEntree}
                setFraisEntree={setFraisEntree}
                moisCaution={moisCaution}
                setMoisCaution={setMoisCaution}
                moisAvance={moisAvance}
                setMoisAvance={setMoisAvance}
                dateSortie={dateSortie}
                montantCaution={montantCaution}
                montantAvance={montantAvance}
                modeVersementEntree={modeVersementEntree}
                setModeVersementEntree={setModeVersementEntree}
                nombreParties={nombreParties}
                setNombreParties={setNombreParties}
                partDemarcheur={partDemarcheur}
                setPartDemarcheur={setPartDemarcheur}
                partProprietaire={partProprietaire}
                setPartProprietaire={setPartProprietaire}
                partEntreprise={partEntreprise}
                setPartEntreprise={setPartEntreprise}
                validationFrais={validationFrais}
              />
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">Récapitulatif</div>
                  <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                    <div><dt className="text-slate-500">Logement</dt><dd className="font-medium">{selectedLogement?.designation}</dd></div>
                    <div><dt className="text-slate-500">Propriété</dt><dd className="font-medium">{selectedPropriete?.nom}</dd></div>
                    <div><dt className="text-slate-500">Locataire</dt><dd className="font-medium">{tenantLabel}</dd></div>
                    <div><dt className="text-slate-500">Entrée / fin</dt><dd className="font-medium">{formatDateFR(dateEntree)}, {dateSortie ? formatDateFR(dateSortie) : 'indéterminée'}</dd></div>
                    <div><dt className="text-slate-500">Loyer</dt><dd className="font-medium tabular-nums">{formatFCFA(loyerConvenu)}</dd></div>
                    <div><dt className="text-slate-500">Caution / avance</dt><dd className="font-medium tabular-nums">{formatFCFA(montantCaution)} / {formatFCFA(montantAvance)}</dd></div>
                    <div><dt className="text-slate-500">Frais d&apos;entrée</dt><dd className="font-medium tabular-nums">{formatFCFA(fraisEntree)}</dd></div>
                    <div><dt className="text-slate-500">Versement</dt><dd className="font-medium">{modeVersementEntree === 'COMBINE' ? 'Combiné' : 'Séparé'}</dd></div>
                  </dl>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 text-[12px] dark:border-slate-700">
                  <div className="font-medium">Répartition des frais d&apos;entrée</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 tabular-nums text-slate-600 dark:text-slate-300">
                    <span>Démarcheur : {formatFCFA(partDemarcheur)}</span>
                    <span>Propriétaire : {formatFCFA(partProprietaire)}</span>
                    {nombreParties === 3 && <span>Entreprise : {formatFCFA(partEntreprise)}</span>}
                  </div>
                </div>
                <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={confirmation}
                    onChange={(event) => setConfirmation(event.target.checked)}
                    className="mt-0.5"
                  />
                  Je confirme l&apos;attribution du logement, la création du bail et l&apos;émission des quittances d&apos;entrée.
                </label>
              </div>
            )}
          </div>

          <SheetFooter>
            {step === 4 ? (
              <Button variant="primary" onClick={() => onOpenChange(false)}>
                Fermer
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => (step === 1 ? onOpenChange(false) : setStep((current) => current - 1))}
                >
                  {step === 1 ? 'Annuler' : 'Retour'}
                </Button>
                {step < 3 ? (
                  <Button
                    variant="primary"
                    onClick={handleNext}
                    disabled={step === 1 ? !canContinueFromTenant : !canContinueFromLease}
                    iconRight={<ArrowRight size={14} />}
                  >
                    Continuer
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={handleSubmit}
                    disabled={!confirmation}
                    loading={soumission}
                    iconLeft={<Key size={14} />}
                  >
                    Confirmer l&apos;attribution
                  </Button>
                )}
              </>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {quittancePreview && result && (
        <QuittancePreview
          quittance={quittancePreview}
          locataire={result.locataire}
          logement={result.logement}
          proprietaire={selectedProprietaire}
          agence={state.config}
          onClose={() => setQuittancePreview(null)}
        />
      )}
    </>
  );
};
