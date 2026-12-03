import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, MapPin, Phone, Plus, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { UnitAttributionDrawer } from '@/components/modals/UnitAttributionDrawer';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { propertyImage } from '@/data/media';
import type { Candidat, Logement, StatutVisite } from '@/types';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { estProprieteAutorisee } from '@/utils/permissions';
import { isApiConfigured } from '@/api/client';

const STATUT_VISITE_LABEL: Record<StatutVisite, string> = {
  PLANIFIEE: 'Planifiée',
  EFFECTUEE: 'Effectuée',
  ANNULEE: 'Annulée',
  ACCEPTEE: 'Accord',
};

interface AttributionTarget {
  candidatId?: number;
  logementId: number;
}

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
    ajouterCandidat,
    modifierStatutVisite,
    encaisserFraisVisite,
  } = useAppStore();
  const [apiVacants, setApiVacants] = useState<Logement[]>([]);
  const [apiLoaded, setApiLoaded] = useState(!isApiConfigured());
  const dateVisiteParDefaut = isApiConfigured()
    ? new Date().toISOString().slice(0, 10)
    : state.config.dateReferenceSimulation;
  const dateReferenceVacance = isApiConfigured()
    ? new Date().toISOString().slice(0, 10)
    : state.config.dateReferenceSimulation;

  useEffect(() => {
    if (!isApiConfigured()) return;
    void chargerVacants()
      .then(setApiVacants)
      .catch((error: unknown) =>
        toast.error(error instanceof Error ? error.message : 'Chargement des logements vacants impossible')
      )
      .finally(() => setApiLoaded(true));
  }, [chargerVacants]);
  const accessibleUnits = state.logements.filter((unit) =>
    estProprieteAutorisee(state.currentUser, unit.proprieteId)
  );
  const vacantUnits = isApiConfigured()
    ? apiVacants
    : accessibleUnits.filter((unit) => getStatutLogementDerive(unit, state.baux) === 'VACANT');
  const accessibleCandidates = (isApiConfigured() && !apiLoaded ? [] : state.candidats).filter((candidateItem) => {
    const unit = state.logements.find((item) => item.id === candidateItem.logementViseId);
    return Boolean(unit && estProprieteAutorisee(state.currentUser, unit.proprieteId));
  });
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [feeTarget, setFeeTarget] = useState<Candidat | null>(null);
  const [feeAmount, setFeeAmount] = useState(5000);
  const [feeMode, setFeeMode] = useState<'ESPECES' | 'MOBILE_MONEY'>('ESPECES');
  const [attributionTarget, setAttributionTarget] = useState<AttributionTarget | null>(null);
  const [candidate, setCandidate] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    logementViseId: vacantUnits[0]?.id ?? 0,
    dateVisite: dateVisiteParDefaut,
    heureVisite: '10:00',
    canalContact: 'WHATSAPP' as 'APPEL' | 'WHATSAPP',
    agentId: state.currentUser?.id ?? 1,
  });

  const vacancyCards = useMemo(
    () =>
      vacantUnits.map((unit) => {
        const property = state.proprietes.find((item) => item.id === unit.proprieteId);
        const owner = property
          ? state.proprietaires.find((item) => item.id === property.proprietaireId)
          : undefined;
        const candidatsEnCours = state.candidats.filter(
          (item) => item.logementViseId === unit.id && !item.transformeEnLocataire
        ).length;
        return {
          unit,
          property,
          owner,
          candidatsEnCours,
          days: daysVacant(unit.dateLiberation, dateReferenceVacance),
        };
      }),
    [
      vacantUnits,
      state.proprietes,
      state.proprietaires,
      state.candidats,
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
      agentId: state.currentUser?.id ?? 1,
    });
    setShowVisitForm(false);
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

  const collectFee = () => {
    if (!feeTarget) return;
    const result = encaisserFraisVisite(feeTarget.id, Number(feeAmount), feeMode);
    if (!result.success) {
      toast.error(result.message ?? 'L’encaissement a échoué.');
      return;
    }
    toast.success(`Frais de visite encaissés : ${formatFCFA(result.encaissement?.montant ?? 0)}.`);
    setFeeTarget(null);
  };

  const openVisitForm = (logementViseId?: number) => {
    setCandidate((current) => ({
      ...current,
      logementViseId: logementViseId ?? current.logementViseId,
    }));
    setShowVisitForm(true);
  };

  const openAttribution = (logementId: number, candidatId?: number) => {
    setAttributionTarget({ logementId, candidatId });
  };

  return (
    <div className="rentila-page space-y-5">
      <PageHeader
        title="Vacants & candidats"
        subtitle={!apiLoaded && isApiConfigured()
          ? 'Chargement des logements vacants…'
          : `${vacantUnits.length} logement${vacantUnits.length > 1 ? 's' : ''} vacant${vacantUnits.length > 1 ? 's' : ''} · visites, accord et transformation en bail`}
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

      {isApiConfigured() && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Les logements vacants et la création de visites utilisent l’API. La liste et la modification des candidats, les frais de visite et leur conversion en bail ne sont pas disponibles côté serveur.
        </div>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Logements vacants</h2>
          <span className="text-[12px] text-slate-500">Loyers et durée depuis la libération</span>
        </div>
        {vacancyCards.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {vacancyCards.map(({ unit, property, owner, candidatsEnCours, days }) => (
              <Card key={unit.id} className="overflow-hidden">
                <img
                  src={property?.photoUrl || propertyImage(unit.proprieteId)}
                  alt={`Logement ${unit.designation}`}
                  className="h-40 w-full object-cover"
                />
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-semibold">{unit.designation} · {unit.type}</div>
                      <div className="mt-1 flex items-center gap-1 text-[12px] text-slate-500">
                        <MapPin size={13} /> {property?.nom ?? 'Propriété'} · {property?.localite ?? 'Localité'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {owner?.estRamiaGroup
                          ? 'Propriété de RAMIA GROUP'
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
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <UserRound size={12} /> {candidatsEnCours} candidat{candidatsEnCours > 1 ? 's' : ''} en cours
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
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      onClick={() => openAttribution(unit.id)}
                      disabled={isApiConfigured()}
                      title={isApiConfigured() ? 'L’attribution/libération API du logement n’est pas encore prise en charge' : undefined}
                    >
                      <UserRound size={14} className="mr-1" /> Attribuer
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card><CardContent className="p-5"><EmptyState title="Aucun logement vacant" description={isApiConfigured() ? 'Aucun logement vacant n’a été retourné par l’API.' : 'Tous les logements sont marqués occupés ou en travaux.'} /></CardContent></Card>
        )}
      </section>

      <Card>
        <CardHeader><CardTitle>Demandes et suivi des visites</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {accessibleCandidates.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-[12px]">
                <thead><tr className="border-b text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Candidat</th><th className="py-2 pr-3">Contact</th>
                  <th className="py-2 pr-3">Logement · date</th><th className="py-2 pr-3">Agent</th>
                  <th className="py-2 pr-3">Suivi</th><th className="py-2 text-right">Actions</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {accessibleCandidates.map((item) => {
                    const unit = state.logements.find((logement) => logement.id === item.logementViseId);
                    const agent = state.utilisateurs.find((user) => user.id === item.agentId);
                    const encaissement = state.encaissementsVisites.find((fee) => fee.id === item.encaissementVisiteId);
                    return (
                      <tr key={item.id}>
                        <td className="py-3 pr-3 font-semibold">{item.prenom} {item.nom}</td>
                        <td className="py-3 pr-3">
                          <div className="inline-flex items-center gap-1"><Phone size={12} /> {item.telephone}</div>
                          <div className="mt-1 text-slate-500">{item.canalContact === 'WHATSAPP' ? 'WhatsApp' : 'Appel'}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <div>{unit?.designation ?? 'Logement archivé'}</div>
                          <div className="mt-1 inline-flex items-center gap-1 text-slate-500"><Clock3 size={12} /> {formatDateFR(item.dateVisite)} · {item.heureVisite}</div>
                        </td>
                        <td className="py-3 pr-3">{agent ? `${agent.prenom} ${agent.nom}` : 'Non affecté'}</td>
                        <td className="py-3 pr-3">
                          <select
                            aria-label={`Statut visite ${item.prenom} ${item.nom}`}
                            value={item.statutVisite}
                            disabled={item.transformeEnLocataire || isApiConfigured()}
                            onChange={(event) => {
                              const result = modifierStatutVisite(item.id, event.target.value as StatutVisite);
                              if (!result.success) toast.error(result.message ?? 'Le statut de visite n’a pas changé.');
                            }}
                            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[12px] dark:border-slate-700 dark:bg-slate-900"
                          >
                            {Object.entries(STATUT_VISITE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                          {encaissement && <div className="mt-1 tabular-nums text-[11px] text-emerald-600">Frais encaissés · {formatFCFA(encaissement.montant)}</div>}
                          {item.transformeEnLocataire && <div className="mt-1 text-[11px] text-blue-600">Locataire créé</div>}
                        </td>
                        <td className="py-3 text-right">
                          {item.statutVisite === 'ACCEPTEE' && !item.transformeEnLocataire && (
                            <div className="flex flex-wrap justify-end gap-2">
                              {!item.encaissementVisiteId && (
                                <Button size="sm" variant="outline" onClick={() => setFeeTarget(item)}>
                                  Encaisser frais
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="primary"
                                iconLeft={<UserRound size={14} />}
                                onClick={() => openAttribution(item.logementViseId, item.id)}
                                disabled={isApiConfigured()}
                                title={isApiConfigured() ? 'La conversion du candidat en bail n’est pas encore prise en charge' : undefined}
                              >
                                Attribuer ce logement à ce candidat
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Aucune demande de visite" description="Planifiez une visite pour suivre un candidat et son accord." />
          )}
        </CardContent>
      </Card>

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
                  <span className="ml-2 text-slate-500">{property?.nom} · {derivedStatus === 'EN_TRAVAUX' ? 'En travaux' : vacant ? 'Vacant' : 'Occupé'}</span>
                </div>
                {vacant && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openAttribution(unit.id)}
                    disabled={isApiConfigured()}
                    title={isApiConfigured() ? 'L’attribution/libération API du logement n’est pas encore prise en charge' : undefined}
                  >
                    Attribuer
                  </Button>
                )}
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
          <Select label="Logement vacant" value={candidate.logementViseId} onChange={(event) => setCandidate({ ...candidate, logementViseId: Number(event.target.value) })} options={vacantUnits.map((unit) => ({ value: unit.id, label: `${unit.designation} · ${formatFCFA(unit.loyerMensuel)}` }))} />
          <Input label="Date" type="date" value={candidate.dateVisite} onChange={(event) => setCandidate({ ...candidate, dateVisite: event.target.value })} required />
          <Input label="Heure" type="time" value={candidate.heureVisite} onChange={(event) => setCandidate({ ...candidate, heureVisite: event.target.value })} required />
          <Select label="Canal de contact" value={candidate.canalContact} onChange={(event) => setCandidate({ ...candidate, canalContact: event.target.value as 'APPEL' | 'WHATSAPP' })} options={[{ value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'APPEL', label: 'Appel' }]} />
          {isApiConfigured() ? (
            <p className="self-center text-[12px] text-slate-500">
              L’API affecte la visite au compte connecté.
            </p>
          ) : state.currentUser?.role.nom !== 'Agent' && (
            <Select label="Agent" value={candidate.agentId} onChange={(event) => setCandidate({ ...candidate, agentId: Number(event.target.value) })} options={state.utilisateurs.filter((user) => user.role.nom === 'Agent').map((user) => ({ value: user.id, label: `${user.prenom} ${user.nom}` }))} />
          )}
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(feeTarget)}
        onClose={() => setFeeTarget(null)}
        title="Encaisser les frais de visite"
        subtitle={feeTarget ? `${feeTarget.prenom} ${feeTarget.nom} · accord obtenu` : undefined}
        footer={<><Button variant="secondary" onClick={() => setFeeTarget(null)}>Annuler</Button><Button variant="primary" onClick={collectFee}>Confirmer l’encaissement</Button></>}
      >
        <form onSubmit={(event) => { event.preventDefault(); collectFee(); }} className="space-y-4">
          <Input label="Montant encaissé (FCFA)" type="number" min={1} step={1} value={feeAmount} onChange={(event) => setFeeAmount(Number(event.target.value))} required />
          <Select label="Mode de paiement" value={feeMode} onChange={(event) => setFeeMode(event.target.value as 'ESPECES' | 'MOBILE_MONEY')} options={[{ value: 'ESPECES', label: 'Espèces' }, { value: 'MOBILE_MONEY', label: 'Mobile Money' }]} />
        </form>
      </Modal>

      <UnitAttributionDrawer
        open={Boolean(attributionTarget)}
        onOpenChange={(open) => {
          if (!open) setAttributionTarget(null);
        }}
        defaultLogementId={attributionTarget?.logementId}
        defaultCandidatId={attributionTarget?.candidatId}
      />
    </div>
  );
};
