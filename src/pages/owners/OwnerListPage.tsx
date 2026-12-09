import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/card';
import { OwnerModalForm } from '@/components/modals/OwnerModalForm';
import { PropertyDrawer } from '@/components/modals/PropertyDrawer';
import { MandatFormModal } from '@/components/modals/MandatFormModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { Search, Plus, Building2, Phone, ChevronRight } from 'lucide-react';
import { verifierDroit } from '@/utils/permissions';
import { isApiConfigured } from '@/api/client';
import type { Mandat } from '@/types';
import { toast } from 'sonner';

export const OwnerListPage: React.FC = () => {
  const {
    state,
    setActiveScreen,
    addProprietaire,
    addMandat,
    chargerProprietaires,
    chargerProprietesEtLogements,
    chargerMandats,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [filterLocalite, setFilterLocalite] = useState('TOUS');
  const [filterPatrimoine, setFilterPatrimoine] = useState('TOUS');
  const [isLoading, setIsLoading] = useState(isApiConfigured());
  const [loadError, setLoadError] = useState<string | null>(
    isApiConfigured() ? null : 'Connexion au service impossible. Contactez l’administrateur.'
  );

  const [showAddOwner, setShowAddOwner] = useState(false);
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [mandatContext, setMandatContext] = useState<{
    proprieteId: number;
    proprietaireId: number;
    mandat: Mandat | null;
  } | null>(null);

  useEffect(() => {
    if (!isApiConfigured()) return;
    void Promise.all([
      chargerProprietaires(),
      chargerProprietesEtLogements(),
      chargerMandats(),
    ])
      .then(() => setLoadError(null))
      .catch(() => {
        const message = 'Impossible de charger les propriétaires et propriétés.';
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => setIsLoading(false));
  }, [chargerProprietaires, chargerProprietesEtLogements, chargerMandats]);

  const peutModifierProprietaires = verifierDroit(
    state.currentUser,
    'PROPRIETAIRES',
    'MODIFICATION'
  );

  const localites = Array.from(
    new Set(state.proprietes.map((p) => p.localite).filter(Boolean))
  );

  const filteredOwners = state.proprietaires.filter((p) => {
    if (p.archive) return false;

    const fullName = `${p.nom} ${p.prenom || ''}`.toLowerCase();
    const matchesSearch =
      fullName.includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.telephone.includes(search);

    const matchesPatrimoine =
      filterPatrimoine === 'TOUS' ||
      (filterPatrimoine === 'PROPRE' && p.estRamiaGroup) ||
      (filterPatrimoine === 'TIERS' && !p.estRamiaGroup);

    const ownerProps = state.proprietes.filter((pr) => pr.proprietaireId === p.id);
    const matchesLocalite =
      filterLocalite === 'TOUS' ||
      ownerProps.some((pr) => pr.localite === filterLocalite);

    return matchesSearch && matchesPatrimoine && matchesLocalite;
  });

  const totalLogementsCount = state.logements.length;

  return (
    <div className="rentila-page">
      <PageHeader
        title="Propriétaires & Mandats"
        subtitle={isLoading ? 'Chargement des données…' : `${state.proprietaires.filter((p) => !p.archive).length} propriétaires, ${state.proprietes.length} biens, ${totalLogementsCount} lots`}
        actions={
          <>
            {peutModifierProprietaires && (
              <Button
                variant="outline"
                size="sm"
                iconLeft={<Building2 size={15} />}
                onClick={() => setShowAddProperty(true)}
              >
                Nouvelle propriété
              </Button>
            )}
            <Button
              variant="accent"
              size="sm"
              iconLeft={<Plus size={15} />}
              onClick={() => {
                setShowAddOwner(true);
              }}
            >
              Nouveau propriétaire
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {state.proprietes.slice(-4).map((prop) => {
          const units = state.logements.filter((l) => l.proprieteId === prop.id);
          return (
            <button
              key={prop.id}
              type="button"
              onClick={() => setActiveScreen('property_detail', { propertyId: prop.id })}
              className="overflow-hidden rounded-xl border border-slate-200/70 bg-white text-left shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="aspect-[16/10] overflow-hidden">
                {prop.photoUrl ? (
                  <img src={prop.photoUrl} alt={prop.nom} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-100 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    Aucune photo
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <div className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                  {prop.nom}
                </div>
                <div className="text-[12px] text-slate-500">
                  {prop.localite}, {units.length} lots
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-3.5">
          <div className="relative min-w-[240px] flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Rechercher par nom, téléphone, code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0071D7] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#0071D7] dark:focus:bg-slate-900"
            />
          </div>

          <select
            value={filterLocalite}
            onChange={(e) => setFilterLocalite(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="TOUS">Toutes les localités</option>
            {localites.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={filterPatrimoine}
            onChange={(e) => setFilterPatrimoine(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="TOUS">Tous les patrimoines</option>
            <option value="TIERS">Propriétaires tiers (Mandats)</option>
            <option value="PROPRE">Patrimoine propre</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[13px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="px-5 py-3">Propriétaire</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Patrimoine</th>
                  <th className="px-5 py-3">Mandat de gestion</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredOwners.map((owner) => {
                  const properties = state.proprietes.filter((p) => p.proprietaireId === owner.id);
                  const propertyIds = properties.map((p) => p.id);
                  const unitsCount = state.logements.filter((l) =>
                    propertyIds.includes(l.proprieteId)
                  ).length;
                  return (
                    <tr
                      key={owner.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-sm font-medium text-slate-900 dark:text-white">
                          {owner.nom} {owner.prenom || ''}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs font-normal text-slate-400">{owner.code}</span>
                          {owner.estRamiaGroup ? (
                            <span className="rounded px-1.5 py-0.5 text-[12px] font-medium text-[#0071D7] bg-blue-50 border border-blue-200/60 dark:border-blue-800 dark:bg-blue-950/50 dark:text-sky-300">
                              Patrimoine propre
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              Tiers
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-[13px] text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <Phone size={13} className="text-slate-400" />
                          <span>{owner.telephone}</span>
                        </div>
                        {owner.coordonneesPaiement && (
                          <div className="mt-0.5 max-w-[200px] truncate text-[12px] text-slate-400">
                            {owner.coordonneesPaiement}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                          {properties.length}{' '}
                          {properties.length > 1 ? 'propriétés' : 'propriété'}
                        </div>
                        <div className="text-[12px] text-slate-500 dark:text-slate-400">
                          {unitsCount} logements au total
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-[12px] text-slate-500">
                        {owner.estRamiaGroup ? (
                          'Patrimoine propre'
                        ) : properties.length === 0 ? (
                          'Aucune propriété'
                        ) : (
                          <div className="flex flex-col items-start gap-1.5">
                            {properties.map((propriete) => {
                              const mandat = state.mandats.find(
                                (m) => m.proprieteId === propriete.id && m.actif
                              ) ?? null;
                              return (
                                <div key={propriete.id} className="flex flex-wrap items-center gap-1.5">
                                  <span>
                                    {propriete.nom} : {mandat
                                      ? `mandat #${mandat.id} · ${mandat.tauxCommission} %`
                                      : 'aucun mandat'}
                                  </span>
                                  {peutModifierProprietaires && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMandatContext({
                                          proprieteId: propriete.id,
                                          proprietaireId: owner.id,
                                          mandat,
                                        })
                                      }
                                      className="font-medium text-[#0071D7] hover:underline dark:text-[#7DC4FB]"
                                    >
                                      {mandat ? 'Gérer le contrat' : 'Créer le mandat'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {properties.length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              iconRight={<ChevronRight size={13} />}
                              onClick={() => {
                                setActiveScreen('property_detail', {
                                  propertyId: properties[0].id,
                                });
                              }}
                              className="h-8 shrink-0 border-blue-200 bg-blue-50/50 px-3 text-xs text-[#0071D7] hover:bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40 dark:text-sky-300 dark:hover:bg-blue-950/70"
                            >
                              Voir les biens
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {isLoading && (
              <div role="status" className="py-12 text-center text-sm text-slate-500">
                Chargement des propriétaires et propriétés…
              </div>
            )}
            {!isLoading && loadError && (
              <div role="alert" className="py-12 text-center text-sm text-red-600">
                {loadError}
              </div>
            )}
            {!isLoading && !loadError && filteredOwners.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                {state.proprietaires.length === 0
                  ? 'Aucun propriétaire enregistré.'
                  : 'Aucun propriétaire ne correspond à votre recherche.'}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {showAddOwner && (
        <OwnerModalForm
          isOpen={showAddOwner}
          onClose={() => setShowAddOwner(false)}
          onSubmit={async (data) => {
            await addProprietaire(data);
          }}
        />
      )}

      {showAddProperty && (
        <PropertyDrawer
          open={showAddProperty}
          onOpenChange={setShowAddProperty}
          onRequestNewOwner={() => {
            setShowAddOwner(true);
          }}
        />
      )}

      {mandatContext && (
        <MandatFormModal
          isOpen
          onClose={() => setMandatContext(null)}
          onSubmit={async (data) => addMandat(data)}
          proprietaires={state.proprietaires}
          proprietes={state.proprietes.filter(
            (p) => p.proprietaireId === mandatContext.proprietaireId
          )}
          defaultProprieteId={mandatContext.proprieteId}
          mandat={mandatContext.mandat}
          canModify={peutModifierProprietaires}
        />
      )}

    </div>
  );
};
