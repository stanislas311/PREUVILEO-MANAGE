import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/card';
import { UnitModalForm } from '@/components/modals/UnitModalForm';
import { UnitAttributionDrawer } from '@/components/modals/UnitAttributionDrawer';
import { UnitLiberationDrawer } from '@/components/modals/UnitLiberationDrawer';
import { PropertyPhotosPanel } from '@/components/properties/PropertyPhotosPanel';
import { verifierDroit } from '@/utils/permissions';
import { formatFCFA } from '@/utils/currency';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { isApiConfigured } from '@/api/client';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Plus,
  Key,
  Zap,
  Droplet,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  LogOut,
} from 'lucide-react';

export const PropertyDetailPage: React.FC = () => {
  const {
    state,
    setActiveScreen,
    addLogement,
    chargerProprietaires,
    chargerProprietesEtLogements,
    chargerBaux,
    chargerLocataires,
  } = useAppStore();

  const propertyId = state.selectedPropertyId;
  const [isLoading, setIsLoading] = useState(isApiConfigured());
  const [loadError, setLoadError] = useState<string | null>(
    isApiConfigured() ? null : 'Connexion au service impossible. Contactez l’administrateur.'
  );
  useEffect(() => {
    if (!isApiConfigured()) return;
    void Promise.all([
      chargerProprietaires(),
      chargerProprietesEtLogements(),
      chargerBaux(),
      chargerLocataires(),
    ])
      .then(() => setLoadError(null))
      .catch(() => {
        const message = 'Impossible de charger les données de la propriété.';
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => setIsLoading(false));
  }, [chargerProprietaires, chargerProprietesEtLogements, chargerBaux, chargerLocataires]);
  const property = state.proprietes.find((p) => p.id === propertyId);
  const owner = property ? state.proprietaires.find((p) => p.id === property.proprietaireId) : null;

  const logements = state.logements.filter((l) => l.proprieteId === propertyId);

  // Modales
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showAttribution, setShowAttribution] = useState(false);
  const [selectedUnitForAttribution, setSelectedUnitForAttribution] = useState<number | undefined>();
  const [showLiberation, setShowLiberation] = useState(false);
  const [selectedUnitForLiberation, setSelectedUnitForLiberation] = useState<number | undefined>();

  const peutAttribuer = verifierDroit(state.currentUser, 'VACANTS', 'MODIFICATION');
  const peutLiberer = verifierDroit(state.currentUser, 'LOGEMENTS', 'MODIFICATION');

  if (isLoading) {
    return <div role="status" className="p-8 text-sm text-slate-500">Chargement de la propriété…</div>;
  }
  if (loadError) {
    return <div role="alert" className="p-8 text-sm text-red-600">{loadError}</div>;
  }
  if (!property) {
    return (
      <div className="p-8">
        <p className="text-sm text-slate-500 mb-4 dark:text-slate-400">
          {propertyId ? 'Propriété introuvable.' : 'Aucune propriété sélectionnée.'}
        </p>
        <Button variant="outline" onClick={() => setActiveScreen('owners')}>
          Retour aux propriétaires
        </Button>
      </div>
    );
  }

  const occupesCount = logements.filter(
    (l) => getStatutLogementDerive(l, state.baux) === 'OCCUPE'
  ).length;
  const vacantsCount = logements.filter(
    (l) => getStatutLogementDerive(l, state.baux) === 'VACANT'
  ).length;
  const loyerTotalPotentiel = logements.reduce((s, l) => s + l.loyerMensuel, 0);
  const occupancyRate = logements.length > 0 ? Math.round((occupesCount / logements.length) * 100) : 0;

  return (
    <div className="rentila-page">
      <nav className="flex items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400" aria-label="Breadcrumb">
        <button
          onClick={() => setActiveScreen('owners')}
          className="inline-flex items-center gap-1.5 font-medium text-[#0071D7] hover:text-[#005bb0] transition-colors dark:text-[#7DC4FB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Propriétaires</span>
        </button>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="truncate max-w-[200px]">
          {owner ? `${owner.nom} ${owner.prenom || ''}`.trim() : 'Propriétaire'}
        </span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="font-semibold text-slate-900 truncate max-w-[240px] dark:text-slate-100">
          {property.nom}
        </span>
      </nav>

      {/* 2. En-tête de la Propriété */}
      <Card className="rentila-card p-5 sm:p-6 border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              {property.photoUrl ? (
                <img src={property.photoUrl} alt={property.nom} className="h-full w-full object-cover" />
              ) : <div className="h-full w-full bg-slate-100 dark:bg-slate-800" aria-label="Aucune photo enregistrée" />}
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-semibold tracking-normal text-slate-900 dark:text-white">
                  {property.nom}
                </h1>
                {owner?.estRamiaGroup ? (
                  <Badge variant="actif">Patrimoine propre</Badge>
                ) : (
                  <Badge variant="neutre">Propriété de tiers</Badge>
                )}
                <span className="text-[12px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                  {property.code}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {property.localite} {property.adresse ? `, ${property.adresse}` : ''}, {' '}
                <span className="font-medium text-slate-700 dark:text-slate-200">{property.nombreLogements} logements prévus</span>{' '}
                ({logements.length} configurés)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bailleur :{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {owner?.nom} {owner?.prenom || ''}
                </span>{' '}
                <span className="text-slate-400 dark:text-slate-500">({owner?.telephone})</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch lg:self-auto justify-end">
            {verifierDroit(state.currentUser, 'LOGEMENTS', 'MODIFICATION') && (
              <Button
                variant="primary"
                iconLeft={<Plus className="h-4 w-4" />}
                onClick={() => setShowAddUnit(true)}
              >
                Ajouter un logement
              </Button>
            )}
          </div>
        </div>

        {/* 3. Indicateurs clés de la propriété */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 dark:bg-slate-800/60 dark:border-slate-700/80">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-[#0071D7] dark:text-[#7DC4FB]" />
              <span>Mandat de gestion</span>
            </div>
            <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              Non renseigné
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 dark:bg-slate-800/60 dark:border-slate-700/80">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1 dark:text-slate-400">
              <span>Taux d'occupation</span>
              <span className="text-emerald-600 font-bold dark:text-emerald-400">{occupancyRate}%</span>
            </div>
            <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              {occupesCount} / {logements.length} occupés
            </div>
            <div className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
              {vacantsCount} logement(s) vacant(s)
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 dark:bg-slate-800/60 dark:border-slate-700/80">
            <div className="text-xs font-medium text-slate-500 mb-1 dark:text-slate-400">Potentiel locatif mensuel</div>
            <div className="text-[15px] font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {formatFCFA(loyerTotalPotentiel)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">Somme des loyers hors charges</div>
          </div>
        </div>
      </Card>

      {/* 3bis. Photos de la propriété */}
      {isApiConfigured() && (
        <PropertyPhotosPanel
          proprieteId={property.id}
          canModify={verifierDroit(state.currentUser, 'LOGEMENTS', 'MODIFICATION')}
        />
      )}

      {/* 4. Logements de la propriété */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Logements ({logements.length})
        </h2>
      </div>

        <Card className="rentila-card overflow-hidden border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <th className="py-3 px-4">Porte / Réf.</th>
                  <th className="py-3 px-4">Typologie</th>
                  <th className="py-3 px-4 text-right">Loyer mensuel</th>
                  <th className="py-3 px-4">Occupation & Locataire</th>
                  <th className="py-3 px-4">Compteurs (CIE / Eau)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {logements.map((log) => {
                  const bailActif = state.baux.find((b) => b.logementId === log.id && b.statut === 'ACTIF');
                  const locataire = bailActif ? state.locataires.find((loc) => loc.id === bailActif.locataireId) : null;
                  const estOccupe = Boolean(bailActif && locataire);

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{log.designation}</div>
                        <div className="text-[12px] tabular-nums text-slate-600 dark:text-slate-400">{log.code}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{log.type}</div>
                        {log.description && (
                          <div className="text-xs text-slate-500 truncate max-w-[200px] dark:text-slate-400">
                            {log.description}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {formatFCFA(log.loyerMensuel)}
                      </td>

                      <td className="py-3.5 px-4">
                        {estOccupe && locataire ? (
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <Badge variant="actif">Occupé</Badge>
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {locataire.prenom} {locataire.nom}
                              </span>
                            </div>
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              Bail actif depuis {bailActif?.dateEntree}
                            </span>
                          </div>
                        ) : (
                          <Badge variant="neutre">Vacant</Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex flex-col gap-0.5">
                          {log.compteurElectricite ? (
                            <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                              <Zap className="h-3 w-3 shrink-0" />
                              <span className="tabular-nums">CIE : {log.compteurElectricite}</span>
                            </div>
                          ) : null}
                          {log.compteurEau ? (
                            <div className="flex items-center gap-1.5 text-sky-700 dark:text-sky-400 font-medium">
                              <Droplet className="h-3 w-3 shrink-0" />
                              <span className="tabular-nums">SOD : {log.compteurEau}</span>
                            </div>
                          ) : null}
                          {!log.compteurElectricite && !log.compteurEau && (
                            <span className="text-slate-400 dark:text-slate-500">Non renseignés</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {estOccupe && locataire ? (
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setActiveScreen('tenant_detail', { tenantId: locataire.id })}
                              iconRight={<ExternalLink className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />}
                            >
                              Dossier locataire
                            </Button>
                            {peutLiberer && (
                              <Button
                                variant="outline"
                                size="sm"
                                iconLeft={<LogOut className="h-3.5 w-3.5 text-[#0071D7] dark:text-[#7DC4FB]" />}
                                onClick={() => {
                                  setSelectedUnitForLiberation(log.id);
                                  setShowLiberation(true);
                                }}
                              >
                                Libérer le logement
                              </Button>
                            )}
                          </div>
                        ) : (
                          peutAttribuer && (
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft={<Key className="h-3.5 w-3.5 text-[#0071D7] dark:text-[#7DC4FB]" />}
                              onClick={() => {
                                setSelectedUnitForAttribution(log.id);
                                setShowAttribution(true);
                              }}
                            >
                              Attribuer le bail
                            </Button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {logements.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucun logement enregistré dans cette propriété pour le moment.
            </div>
          )}
        </Card>

      {/* Modale ajout logement */}
      {showAddUnit && (
        <UnitModalForm
          isOpen={showAddUnit}
          onClose={() => setShowAddUnit(false)}
          onSubmit={(data) => addLogement(data)}
          proprieteId={property.id}
          existingCount={logements.length}
        />
      )}

      <UnitAttributionDrawer
        open={showAttribution}
        onOpenChange={setShowAttribution}
        defaultLogementId={selectedUnitForAttribution}
      />

      <UnitLiberationDrawer
        open={showLiberation}
        onOpenChange={setShowLiberation}
        logementId={selectedUnitForLiberation}
        permission="LOGEMENTS"
      />

    </div>
  );
};
