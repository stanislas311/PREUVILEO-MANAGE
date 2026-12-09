import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, MapPin, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import type { Candidat, Logement } from '@/types';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { estProprieteAutorisee } from '@/utils/permissions';
import { isApiConfigured } from '@/api/client';
import { UnitAttributionDrawer } from '@/components/modals/UnitAttributionDrawer';

function daysVacant(dateLiberation: string | undefined, reference: string): number {
  if (!dateLiberation) return 0;
  const start = new Date(`${dateLiberation}T00:00:00Z`).getTime();
  const end = new Date(`${reference}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

export const VacanciesPage: React.FC = () => {
  const {
    state,
    chargerVacants,
    chargerProprietaires,
    chargerProprietesEtLogements,
    chargerBaux,
    ajouterCandidat,
    modifierStatutVisite,
    encaisserFraisVisite,
  } = useAppStore();
  const [apiVacants, setApiVacants] = useState<Logement[]>([]);
  const [apiLoaded, setApiLoaded] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const dateVisiteParDefaut = isApiConfigured()
    ? new Date().toISOString().slice(0, 10)
    : state.config.dateReferenceSimulation;
  const dateReferenceVacance = isApiConfigured()
    ? new Date().toISOString().slice(0, 10)
    : state.config.dateReferenceSimulation;

  useEffect(() => {
    if (!isApiConfigured()) return;
    void Promise.all([
      chargerVacants().then(setApiVacants),
      chargerProprietaires(),
      chargerProprietesEtLogements(),
      chargerBaux(),
    ])
      .then(() => setApiError(null))
      .catch(() => {
        const message = 'Impossible de charger les logements vacants.';
        setApiError(message);
        toast.error(message);
      })
      .finally(() => setApiLoaded(true));
  }, [chargerVacants, chargerProprietaires, chargerProprietesEtLogements, chargerBaux]);
  const accessibleUnits = state.logements.filter((unit) =>
    estProprieteAutorisee(state.currentUser, unit.proprieteId)
  );
  const vacantUnits = isApiConfigured() ? apiVacants : [];
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [feeCandidate, setFeeCandidate] = useState<Candidat | null>(null);
  const [feeAmount, setFeeAmount] = useState('5000');
  const [feeMode, setFeeMode] = useState<'ESPECES' | 'MOBILE_MONEY'>('ESPECES');
  const [attributionCandidat, setAttributionCandidat] = useState<Candidat | null>(null);
  const [candidate, setCandidate] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    logementViseId: vacantUnits[0]?.id ?? 0,
    dateVisite: dateVisiteParDefaut,
    heureVisite: '10:00',
    canalContact: 'WHATSAPP' as 'APPEL' | 'WHATSAPP',
    agentId: state.currentUser?.id ?? 0,
  });

  const vacancyCards = useMemo(
    () =>
      vacantUnits.map((unit) => {
        const property = state.proprietes.find((item) => item.id === unit.proprieteId);
        const owner = property
          ? state.proprietaires.find((item) => item.id === property.proprietaireId)
          : undefined;
        return {
          unit,
          property,
          owner,
          days: daysVacant(unit.dateLiberation, dateReferenceVacance),
        };
      }),
    [
      vacantUnits,
      state.proprietes,
      state.proprietaires,
      dateReferenceVacance,
    ]
  );

  const resetVisitForm = () => {
    setCandidate({
      nom: '',
      prenom: '',
      telephone: '',
      logementViseId: vacantUnits[0]?.id ?? 0,
      dateVisite: dateVisiteParDefaut,
      heureVisite: '10:00',
      canalContact: 'WHATSAPP',
      agentId: state.currentUser?.id ?? 0,
    });
    setShowVisitForm(false);
  };

  const unitLabelForCandidate = (candidat: Candidat): string => {
    const unit = state.logements.find((item) => item.id === candidat.logementViseId);
    return unit ? `${unit.designation}, ${unit.code}` : `Logement #${candidat.logementViseId}`;
  };

  const handleStatusChange = async (candidat: Candidat, statutVisite: Candidat['statutVisite']) => {
    const result = await modifierStatutVisite(candidat.id, statutVisite);
    if (result.success) {
      toast.success('Le statut de la visite a été mis à jour.');
    } else {
      toast.error(result.message ?? 'La mise à jour du statut a échoué.');
    }
  };

  const handleFeeSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!feeCandidate) return;
    const montant = Number(feeAmount);
    if (!Number.isSafeInteger(montant) || montant <= 0) {
      toast.error('Le montant des frais de visite est invalide.');
      return;
    }
    const result = await encaisserFraisVisite(feeCandidate.id, montant, feeMode);
    if (result.success) {
      toast.success('Les frais de visite ont été encaissés.');
      setFeeCandidate(null);
    } else {
      toast.error(result.message ?? 'L’encaissement a échoué.');
    }
  };

  const closeAttributionDrawer = (open: boolean) => {
    if (open) return;
    setAttributionCandidat(null);
    if (isApiConfigured()) {
      void chargerVacants()
        .then(setApiVacants)
        .catch(() => toast.error('Impossible de rafraîchir les logements vacants.'));
    }
  };
  const createVisit = async () => {
    const result = await ajouterCandidat(candidate);
    if (!result.success) {
      toast.error(result.message ?? 'La visite n’a pas pu être planifiée.');
      return;
    }
    toast.success('Demande de visite planifiée.');
    resetVisitForm();
  };

  const openVisitForm = (logementViseId?: number) => {
    setCandidate((current) => ({
      ...current,
      logementViseId: logementViseId ?? current.logementViseId,
    }));
    setShowVisitForm(true);
  };

  return (
    <div className="rentila-page space-y-5">
      <PageHeader
        title="Vacants & candidats"
        subtitle={!apiLoaded && isApiConfigured()
          ? 'Chargement des logements vacants…'
          : `${vacantUnits.length} logement${vacantUnits.length > 1 ? 's' : ''} vacant${vacantUnits.length > 1 ? 's' : ''}`}
        actions={
          <Button
            variant="accent"
            size="sm"
            iconLeft={<Plus size={15} />}
            onClick={() => openVisitForm()}
            disabled={!vacantUnits.length}
          >
            Planifier une visite
          </Button>
        }
      />

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Logements vacants</h2>
          <span className="text-[12px] text-slate-500">Loyers et durée depuis la libération</span>
        </div>
        {apiError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {apiError}
          </div>
        ) : !apiLoaded ? (
          <div role="status" className="py-12 text-center text-sm text-slate-500">Chargement des logements vacants…</div>
        ) : vacancyCards.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {vacancyCards.map(({ unit, property, owner, days }) => (
              <Card key={unit.id} className="overflow-hidden">
                {property?.photoUrl ? (
                  <img src={property.photoUrl} alt={`Logement ${unit.designation}`} className="h-40 w-full object-cover" />
                ) : <div className="h-40 bg-slate-100 dark:bg-slate-800" aria-label="Aucune photo enregistrée" />}
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-semibold">{unit.designation}, {unit.type}</div>
                      <div className="mt-1 flex items-center gap-1 text-[12px] text-slate-500">
                        <MapPin size={13} /> {property?.nom ?? 'Propriété'}, {property?.localite ?? 'Localité'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {owner?.estRamiaGroup
                          ? 'Patrimoine propre'
                          : `Propriétaire : ${owner ? `${owner.nom} ${owner.prenom || ''}`.trim() : 'non renseigné'}`}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      Vacant
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                      <div className="text-slate-500">Loyer demandé</div>
                      <div className="mt-1 font-semibold tabular-nums">{formatFCFA(unit.loyerMensuel)}</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                      <div className="text-slate-500">Durée de vacance</div>
                      <div className="mt-1 font-semibold">{days} jours</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><CalendarDays size={13} /> Libéré le</span>
                    <span>{unit.dateLiberation ? formatDateFR(unit.dateLiberation) : 'Date non renseignée'}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => openVisitForm(unit.id)}
                    >
                      <CalendarDays size={14} className="mr-1" /> Planifier une visite
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card><CardContent className="p-5"><EmptyState title="Aucun logement vacant" description={isApiConfigured() ? 'Aucun logement vacant pour le moment.' : 'Tous les logements sont marqués occupés ou en travaux.'} /></CardContent></Card>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Candidats</h2>
          <span className="text-[12px] text-slate-500">Visites planifiées et suite du dossier</span>
        </div>
        {state.candidats.length ? (
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="min-w-full text-left text-[12px]">
                <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Candidat</th>
                    <th className="px-3 py-2.5 font-medium">Logement</th>
                    <th className="px-3 py-2.5 font-medium">Visite</th>
                    <th className="px-3 py-2.5 font-medium">Statut</th>
                    <th className="px-3 py-2.5 font-medium">Frais</th>
                    <th className="px-3 py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {state.candidats.map((candidat) => {
                    const fraisPayes = candidat.encaissementVisiteId != null;
                    return (
                      <tr key={candidat.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-3 py-2.5">
                          <div className="font-medium">{candidat.prenom} {candidat.nom}</div>
                          <div className="text-slate-500">{candidat.telephone}</div>
                        </td>
                        <td className="px-3 py-2.5">{unitLabelForCandidate(candidat)}</td>
                        <td className="px-3 py-2.5">
                          <div>{formatDateFR(candidat.dateVisite)}</div>
                          <div className="text-slate-500">{candidat.heureVisite}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Select
                            value={candidat.statutVisite}
                            onChange={(event) => void handleStatusChange(candidat, event.target.value as Candidat['statutVisite'])}
                            options={[
                              { value: 'PLANIFIEE', label: 'Planifiée' },
                              { value: 'EFFECTUEE', label: 'Effectuée' },
                              { value: 'ACCEPTEE', label: 'Acceptée' },
                              { value: 'ANNULEE', label: 'Annulée' },
                            ]}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={fraisPayes ? 'text-emerald-700' : 'text-slate-500'}>
                            {fraisPayes ? 'Encaissés' : 'Non encaissés'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={fraisPayes || candidat.statutVisite !== 'ACCEPTEE' || candidat.transformeEnLocataire}
                              onClick={() => {
                                setFeeAmount('5000');
                                setFeeMode('ESPECES');
                                setFeeCandidate(candidat);
                              }}
                            >
                              {fraisPayes ? 'Frais encaissés' : 'Encaisser frais'}
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={!fraisPayes || candidat.statutVisite !== 'ACCEPTEE' || candidat.transformeEnLocataire}
                              onClick={() => setAttributionCandidat(candidat)}
                            >
                              {candidat.transformeEnLocataire ? 'Transformé' : 'Transformer'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ) : (
          <Card><CardContent className="p-5"><EmptyState title="Aucun candidat" description="Planifiez une visite pour suivre un candidat." /></CardContent></Card>
        )}
      </section>

      <Card>
        <CardHeader><CardTitle>État des logements</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {accessibleUnits.map((unit) => {
            const property = state.proprietes.find((item) => item.id === unit.proprieteId);
            const derivedStatus = getStatutLogementDerive(unit, state.baux);
            const vacant = derivedStatus === 'VACANT';
            return (
              <div key={unit.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                <div className="text-[12px]">
                  <span className="font-semibold">{unit.designation}</span>
                  <span className="ml-2 text-slate-500">{property?.nom}, {derivedStatus === 'EN_TRAVAUX' ? 'En travaux' : vacant ? 'Vacant' : 'Occupé'}</span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Modal
        isOpen={showVisitForm}
        onClose={resetVisitForm}
        title="Planifier une visite"
        subtitle="Les coordonnées du candidat, l’agent et le logement sont conservés dans le journal."
        footer={
          <>
            <Button variant="secondary" onClick={resetVisitForm}>Annuler</Button>
            <Button variant="primary" type="submit" form="visit-request-form">Enregistrer la visite</Button>
          </>
        }
      >
        <form id="visit-request-form" onSubmit={(event) => { event.preventDefault(); createVisit(); }} className="grid gap-4 sm:grid-cols-2">
          <Input label="Nom" value={candidate.nom} onChange={(event) => setCandidate({ ...candidate, nom: event.target.value })} required />
          <Input label="Prénom" value={candidate.prenom} onChange={(event) => setCandidate({ ...candidate, prenom: event.target.value })} required />
          <Input label="Téléphone" type="tel" value={candidate.telephone} onChange={(event) => setCandidate({ ...candidate, telephone: event.target.value })} required />
          <Select label="Logement vacant" value={candidate.logementViseId} onChange={(event) => setCandidate({ ...candidate, logementViseId: Number(event.target.value) })} options={vacantUnits.map((unit) => ({ value: unit.id, label: `${unit.designation}, ${formatFCFA(unit.loyerMensuel)}` }))} />
          <Input label="Date" type="date" value={candidate.dateVisite} onChange={(event) => setCandidate({ ...candidate, dateVisite: event.target.value })} required />
          <Input label="Heure" type="time" value={candidate.heureVisite} onChange={(event) => setCandidate({ ...candidate, heureVisite: event.target.value })} required />
          <Select label="Canal de contact" value={candidate.canalContact} onChange={(event) => setCandidate({ ...candidate, canalContact: event.target.value as 'APPEL' | 'WHATSAPP' })} options={[{ value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'APPEL', label: 'Appel' }]} />
          {isApiConfigured() ? (
            <p className="self-center text-[12px] text-slate-500">
              La visite sera enregistrée sous votre compte.
            </p>
          ) : state.currentUser?.role.nom !== 'Agent' && (
            <Select label="Agent" value={candidate.agentId} onChange={(event) => setCandidate({ ...candidate, agentId: Number(event.target.value) })} options={state.utilisateurs.filter((user) => user.role.nom === 'Agent').map((user) => ({ value: user.id, label: `${user.prenom} ${user.nom}` }))} />
          )}
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(feeCandidate)}
        onClose={() => setFeeCandidate(null)}
        title="Encaisser les frais de visite"
        subtitle={feeCandidate ? `${feeCandidate.prenom} ${feeCandidate.nom}, ${unitLabelForCandidate(feeCandidate)}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFeeCandidate(null)}>Annuler</Button>
            <Button variant="primary" type="submit" form="visit-fee-form">Encaisser</Button>
          </>
        }
      >
        <form id="visit-fee-form" onSubmit={handleFeeSubmit} className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Montant"
            type="number"
            min={1}
            step={1}
            value={feeAmount}
            onChange={(event) => setFeeAmount(event.target.value)}
            required
          />
          <Select
            label="Mode"
            value={feeMode}
            onChange={(event) => setFeeMode(event.target.value as 'ESPECES' | 'MOBILE_MONEY')}
            options={[
              { value: 'ESPECES', label: 'Espèces' },
              { value: 'MOBILE_MONEY', label: 'Mobile Money' },
            ]}
          />
        </form>
      </Modal>

      <UnitAttributionDrawer
        open={Boolean(attributionCandidat)}
        onOpenChange={closeAttributionDrawer}
        defaultLogementId={attributionCandidat?.logementViseId}
        defaultCandidatId={attributionCandidat?.id}
      />

    </div>
  );
};