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
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { QuittancePreview } from '@/components/rents/QuittancePreview';
import { useAppStore } from '@/store/useAppStore';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import {
  CONFIG_PIECES_IDENTITE,
  getConfigurationPieceIdentite,
  validerPieceIdentite,
} from '@/services/identityDocumentService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { validerRepartitionFraisEntree } from '@/utils/financialCalculations';
import type { Bail, Locataire, Logement, Quittance } from '@/types';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Key,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';

interface UnitAttributionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLogementId?: number;
  defaultCandidatId?: number;
}

type TenantMode = 'CANDIDAT' | 'EXISTANT' | 'NOUVEAU';

interface AttributionResult {
  bail: Bail;
  logement: Logement;
  locataire: Locataire;
  quittances: Quittance[];
}

const STEPS = [
  { id: 1, label: 'Locataire' },
  { id: 2, label: 'Bail' },
  { id: 3, label: 'Confirmation' },
];

function nextMonthStart(date: string): string {
  const [year, month] = date.split('-').map(Number);
  const first = new Date(Date.UTC(year, month, 1));
  return `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

function computeDateSortie(dateEntree: string, dureeMois: number): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateEntree) || dureeMois < 1) return undefined;
  const [year, month] = dateEntree.split('-').map(Number);
  const end = new Date(Date.UTC(year, month - 1 + dureeMois, 0));
  return `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}-${String(
    end.getUTCDate()
  ).padStart(2, '0')}`;
}

function formatNom(prenom: string, nom: string): string {
  return `${prenom} ${nom}`.trim();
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
  const [nouveauLocataire, setNouveauLocataire] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    telephoneSecondaire: '',
    typeIdentite: 'CNI',
    numeroIdentite: '',
    dateExpirationPiece: '',
    dateDelivrancePiece: '',
    profession: '',
  });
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
    setNouveauLocataire({
      nom: '',
      prenom: '',
      telephone: '',
      telephoneSecondaire: '',
      typeIdentite: 'CNI',
      numeroIdentite: '',
      dateExpirationPiece: '',
      dateDelivrancePiece: '',
      profession: '',
    });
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

  const configPiece = getConfigurationPieceIdentite(nouveauLocataire.typeIdentite);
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

  const handleSubmit = () => {
    if (!confirmation) {
      toast.error("Confirmez explicitement l'attribution.");
      return;
    }
    const pieceAttribution = validationPiece.ok ? validationPiece.data : null;
    if (tenantMode === 'NOUVEAU' && !pieceAttribution) {
      if (!validationPiece.ok) setErreursPiece(validationPiece.erreurs);
      toast.error('Vérifiez les informations de la pièce d’identité.');
      return;
    }
    const result = attribuerLogement({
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
                ? `${selectedLogement.designation} · ${selectedPropriete?.nom ?? 'Propriété'}`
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
                    <dd className="mt-1 font-semibold">#{result.bail.id} · entrée {formatDateFR(result.bail.dateEntree)}</dd>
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
              <div className="space-y-5">
                <Select
                  label="Logement vacant"
                  value={logementId}
                  onChange={(event) => setLogementId(Number(event.target.value))}
                  options={vacantUnits.map((unit) => ({
                    value: unit.id,
                    label: `${unit.designation} · ${formatFCFA(unit.loyerMensuel)}`,
                  }))}
                  helper={
                    selectedProprietaire
                      ? `${selectedProprietaire.estRamiaGroup ? 'Propriété de RAMIA GROUP' : selectedProprietaire.nom} · ${selectedPropriete?.localite ?? ''}`
                      : undefined
                  }
                />

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CANDIDAT' as const, label: 'Candidat accepté', icon: <Users size={14} /> },
                    { id: 'EXISTANT' as const, label: 'Locataire existant', icon: <Search size={14} /> },
                    { id: 'NOUVEAU' as const, label: 'Nouveau locataire', icon: <UserPlus size={14} /> },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setTenantMode(mode.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[12px] font-medium ${
                        tenantMode === mode.id
                          ? 'border-[#0071D7] bg-[#0071D7] text-white'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {mode.icon}
                      {mode.label}
                    </button>
                  ))}
                </div>

                {tenantMode === 'CANDIDAT' && (
                  <div className="space-y-2">
                    {candidatsDisponibles.length ? (
                      candidatsDisponibles.map((candidat) => (
                        <label
                          key={candidat.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[13px] ${
                            candidatId === candidat.id
                              ? 'border-[#0071D7] bg-[#0071D7]/5'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="candidatAttribution"
                            checked={candidatId === candidat.id}
                            onChange={() => setCandidatId(candidat.id)}
                            className="mt-0.5"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2 font-semibold">
                              {formatNom(candidat.prenom, candidat.nom)}
                              <Badge variant="actif">Accord</Badge>
                            </span>
                            <span className="mt-0.5 block text-[12px] text-slate-500">
                              {candidat.telephone} · visite {formatDateFR(candidat.dateVisite)} à {candidat.heureVisite}
                            </span>
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="rounded-xl border border-dashed border-slate-200 p-4 text-[13px] text-slate-500 dark:border-slate-700">
                        Aucun candidat accepté pour ce logement. Choisissez un locataire existant ou créez-en un.
                      </p>
                    )}
                  </div>
                )}

                {tenantMode === 'EXISTANT' && (
                  <div className="space-y-3">
                    <Input
                      label="Rechercher un locataire"
                      value={rechercheLocataire}
                      onChange={(event) => setRechercheLocataire(event.target.value)}
                      placeholder="Nom, code ou téléphone"
                      prefixIcon={<Search size={14} />}
                    />
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {locatairesDisponibles.length ? (
                        locatairesDisponibles.map((locataire) => (
                          <label
                            key={locataire.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[13px] ${
                              locataireId === locataire.id
                                ? 'border-[#0071D7] bg-[#0071D7]/5'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name="locataireAttribution"
                              checked={locataireId === locataire.id}
                              onChange={() => setLocataireId(locataire.id)}
                              className="mt-0.5"
                            />
                            <span>
                              <span className="block font-semibold">
                                {formatNom(locataire.prenom, locataire.nom)}
                              </span>
                              <span className="text-[12px] text-slate-500">
                                {locataire.code} · {locataire.telephone}
                              </span>
                            </span>
                          </label>
                        ))
                      ) : (
                        <p className="rounded-xl border border-dashed border-slate-200 p-4 text-[13px] text-slate-500 dark:border-slate-700">
                          Aucun locataire sans bail actif ne correspond à la recherche.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {tenantMode === 'NOUVEAU' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Nom"
                      value={nouveauLocataire.nom}
                      onChange={(event) =>
                        setNouveauLocataire({ ...nouveauLocataire, nom: event.target.value })
                      }
                      required
                    />
                    <Input
                      label="Prénom"
                      value={nouveauLocataire.prenom}
                      onChange={(event) =>
                        setNouveauLocataire({ ...nouveauLocataire, prenom: event.target.value })
                      }
                      required
                    />
                    <Input
                      label="Téléphone"
                      type="tel"
                      value={nouveauLocataire.telephone}
                      onChange={(event) =>
                        setNouveauLocataire({ ...nouveauLocataire, telephone: event.target.value })
                      }
                      required
                    />
                    <Input
                      label="Téléphone secondaire"
                      value={nouveauLocataire.telephoneSecondaire}
                      onChange={(event) =>
                        setNouveauLocataire({
                          ...nouveauLocataire,
                          telephoneSecondaire: event.target.value,
                        })
                      }
                    />
                    <Select
                      label="Type de pièce d'identité"
                      value={nouveauLocataire.typeIdentite}
                      onChange={(event) => {
                        setNouveauLocataire({
                          ...nouveauLocataire,
                          typeIdentite: event.target.value,
                        });
                        setErreursPiece({});
                      }}
                      options={[
                        { value: 'CNI', label: CONFIG_PIECES_IDENTITE.CNI.label },
                        { value: 'Passeport', label: CONFIG_PIECES_IDENTITE.Passeport.label },
                        {
                          value: 'Attestation',
                          label: CONFIG_PIECES_IDENTITE.Attestation.label,
                        },
                      ]}
                      error={erreursPiece.typeIdentite}
                    />
                    <Input
                      label={configPiece.numeroLabel}
                      value={nouveauLocataire.numeroIdentite}
                      onChange={(event) => {
                        setNouveauLocataire({
                          ...nouveauLocataire,
                          numeroIdentite: event.target.value,
                        });
                        setErreursPiece((precedent) => ({ ...precedent, numeroIdentite: '' }));
                      }}
                      placeholder={configPiece.numeroPlaceholder}
                      helper={configPiece.numeroHelper}
                      error={erreursPiece.numeroIdentite}
                    />
                    {configPiece.dateField === 'dateExpirationPiece' && (
                      <Input
                        label={configPiece.dateLabel}
                        type="date"
                        value={nouveauLocataire.dateExpirationPiece}
                        onChange={(event) => {
                          setNouveauLocataire({
                            ...nouveauLocataire,
                            dateExpirationPiece: event.target.value,
                          });
                          setErreursPiece((precedent) => ({
                            ...precedent,
                            dateExpirationPiece: '',
                          }));
                        }}
                        helper={configPiece.dateHelper}
                        error={erreursPiece.dateExpirationPiece}
                      />
                    )}
                    {configPiece.dateField === 'dateDelivrancePiece' && (
                      <Input
                        label={configPiece.dateLabel}
                        type="date"
                        value={nouveauLocataire.dateDelivrancePiece}
                        onChange={(event) => {
                          setNouveauLocataire({
                            ...nouveauLocataire,
                            dateDelivrancePiece: event.target.value,
                          });
                          setErreursPiece((precedent) => ({
                            ...precedent,
                            dateDelivrancePiece: '',
                          }));
                        }}
                        helper={configPiece.dateHelper}
                        error={erreursPiece.dateDelivrancePiece}
                      />
                    )}
                    <Input
                      label="Profession"
                      value={nouveauLocataire.profession}
                      onChange={(event) =>
                        setNouveauLocataire({ ...nouveauLocataire, profession: event.target.value })
                      }
                    />
                  </div>
                )}
              </div>
            ) : step === 2 ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Date d'entrée"
                    type="date"
                    value={dateEntree}
                    onChange={(event) => setDateEntree(event.target.value)}
                    required
                  />
                  <Input
                    label="Durée (mois)"
                    type="number"
                    min={1}
                    max={120}
                    value={dureeMois}
                    onChange={(event) => setDureeMois(Number(event.target.value))}
                    helper={dateSortie ? `Fin prévue : ${formatDateFR(dateSortie)}` : undefined}
                  />
                  <Input
                    label="Loyer mensuel (FCFA)"
                    type="number"
                    min={1}
                    step={1000}
                    value={loyerConvenu}
                    onChange={(event) => setLoyerConvenu(Number(event.target.value))}
                    required
                  />
                  <Input
                    label="Frais d'entrée (FCFA)"
                    type="number"
                    min={0}
                    step={1000}
                    value={fraisEntree}
                    onChange={(event) => setFraisEntree(Number(event.target.value))}
                  />
                  <Input
                    label="Mois de caution"
                    type="number"
                    min={0}
                    max={12}
                    value={moisCaution}
                    onChange={(event) => setMoisCaution(Number(event.target.value))}
                    helper={`Montant : ${formatFCFA(montantCaution)}`}
                  />
                  <Input
                    label="Mois d'avance"
                    type="number"
                    min={0}
                    max={12}
                    value={moisAvance}
                    onChange={(event) => setMoisAvance(Number(event.target.value))}
                    helper={`Montant : ${formatFCFA(montantAvance)}`}
                  />
                </div>

                <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <legend className="px-1 text-[12px] font-medium text-slate-700 dark:text-slate-300">
                    Versement à l&apos;entrée
                  </legend>
                  <div className="space-y-2">
                    <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                      <input
                        type="radio"
                        name="modeVersementAttribution"
                        checked={modeVersementEntree === 'COMBINE'}
                        onChange={() => setModeVersementEntree('COMBINE')}
                      />
                      Un seul versement caution + avance (une quittance)
                    </label>
                    <label className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                      <input
                        type="radio"
                        name="modeVersementAttribution"
                        checked={modeVersementEntree === 'SEPARE'}
                        onChange={() => setModeVersementEntree('SEPARE')}
                      />
                      Versements séparés (une quittance par versement)
                    </label>
                  </div>
                </fieldset>

                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold">Répartition des frais d&apos;entrée</div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNombreParties(2)}
                        className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
                          nombreParties === 2
                            ? 'border-[#0071D7] bg-[#0071D7] text-white'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        2 parties
                      </button>
                      <button
                        type="button"
                        onClick={() => setNombreParties(3)}
                        className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
                          nombreParties === 3
                            ? 'border-[#0071D7] bg-[#0071D7] text-white'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        3 parties
                      </button>
                    </div>
                  </div>
                  <div className={`mt-3 grid gap-3 ${nombreParties === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                    <Input
                      label="Part démarcheur"
                      type="number"
                      value={partDemarcheur}
                      onChange={(event) => setPartDemarcheur(Number(event.target.value))}
                    />
                    <Input
                      label="Part propriétaire"
                      type="number"
                      value={partProprietaire}
                      onChange={(event) => setPartProprietaire(Number(event.target.value))}
                    />
                    {nombreParties === 3 && (
                      <Input
                        label="Part entreprise"
                        type="number"
                        value={partEntreprise}
                        onChange={(event) => setPartEntreprise(Number(event.target.value))}
                      />
                    )}
                  </div>
                  <p className={`mt-2 text-[12px] font-medium ${validationFrais.valide ? 'text-emerald-700' : 'text-red-600'}`}>
                    {validationFrais.valide
                      ? `Répartition conforme (${formatFCFA(fraisEntree)}).`
                      : validationFrais.message}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">Récapitulatif</div>
                  <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                    <div><dt className="text-slate-500">Logement</dt><dd className="font-medium">{selectedLogement?.designation}</dd></div>
                    <div><dt className="text-slate-500">Propriété</dt><dd className="font-medium">{selectedPropriete?.nom}</dd></div>
                    <div><dt className="text-slate-500">Locataire</dt><dd className="font-medium">{tenantLabel}</dd></div>
                    <div><dt className="text-slate-500">Entrée / fin</dt><dd className="font-medium">{formatDateFR(dateEntree)} · {dateSortie ? formatDateFR(dateSortie) : 'indéterminée'}</dd></div>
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
