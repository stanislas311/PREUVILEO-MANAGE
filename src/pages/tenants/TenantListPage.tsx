import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/PageHeader';
import { TenantModalForm } from '@/components/modals/TenantModalForm';
import { LeaseCreateModal } from '@/components/modals/LeaseCreateModal';
import { formatFCFA } from '@/utils/currency';
import { Search, Plus, Phone } from 'lucide-react';
import { isApiConfigured } from '@/api/client';
import { toast } from 'sonner';

export const TenantListPage: React.FC = () => {
  const {
    state,
    addLocataire,
    addBail,
    chargerLocataires,
    chargerBaux,
    chargerProprietesEtLogements,
  } = useAppStore();
  const [isLoading, setIsLoading] = useState(isApiConfigured());
  const [loadError, setLoadError] = useState<string | null>(
    isApiConfigured() ? null : 'Connexion au service impossible. Contactez l’administrateur.'
  );
  useEffect(() => {
    if (!isApiConfigured()) return;
    void Promise.all([chargerLocataires(), chargerBaux(), chargerProprietesEtLogements()])
      .then(() => setLoadError(null))
      .catch(() => {
        const message = 'Impossible de charger les locataires et baux.';
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => setIsLoading(false));
  }, [chargerLocataires, chargerBaux, chargerProprietesEtLogements]);

  const [search, setSearch] = useState('');
  const [filterSituation, setFilterSituation] = useState('TOUS');
  const [showAddTenant, setShowAddTenant] = useState(false);
  const [leaseForTenant, setLeaseForTenant] = useState<number | null>(null);

  const filteredTenants = state.locataires.filter((loc) => {
    const fullName = `${loc.nom} ${loc.prenom}`.toLowerCase();
    const matchesSearch =
      fullName.includes(search.toLowerCase()) ||
      loc.code.toLowerCase().includes(search.toLowerCase()) ||
      loc.telephone.includes(search) ||
      (loc.profession && loc.profession.toLowerCase().includes(search.toLowerCase()));

    const bailActif = state.baux.some((b) => b.locataireId === loc.id && b.statut === 'ACTIF');
    const matchesSituation = filterSituation === 'TOUS' ||
      (filterSituation === 'SANS_BAIL' && !bailActif);
    return matchesSearch && matchesSituation;
  });

  return (
    <div className="rentila-page">
      <PageHeader
        title="Locataires"
        subtitle={isLoading ? 'Chargement des données…' : `${state.locataires.length} locataires, ${state.baux.filter((b) => b.statut === 'ACTIF').length} baux actifs`}
        actions={
          <Button
            variant="accent"
            size="sm"
            iconLeft={<Plus size={15} />}
            onClick={() => {
              setShowAddTenant(true);
            }}
          >
            Nouveau locataire
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-3.5">
          <div className="relative min-w-[240px] flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Rechercher par nom, téléphone, profession, code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0071D7] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <select
            value={filterSituation}
            onChange={(e) => setFilterSituation(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="TOUS">Toutes les situations</option>
            <option value="SANS_BAIL">Sans bail actif</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[13px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40">
                  <th className="px-5 py-3">Locataire</th>
                  <th className="px-5 py-3">Téléphone</th>
                  <th className="px-5 py-3">Logement</th>
                  <th className="px-5 py-3">Loyer</th>
                  <th className="px-5 py-3">Situation</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTenants.map((loc) => {
                  const bail = state.baux.find(
                    (b) => b.locataireId === loc.id && b.statut === 'ACTIF'
                  );
                  const logement = bail
                    ? state.logements.find((l) => l.id === bail.logementId)
                    : null;
                  const propriete = logement
                    ? state.proprietes.find((p) => p.id === logement.proprieteId)
                    : null;
                  return (
                    <tr
                      key={loc.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                          {loc.nom} {loc.prenom}
                        </div>
                        <div className="mt-0.5 text-[12px] text-slate-500">
                          {loc.profession || 'Profession non renseignée'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {loc.code}, {loc.typeIdentite} {loc.numeroIdentite}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[13px] text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Phone size={13} className="text-slate-400" />
                          {loc.telephone}
                        </div>
                        {loc.telephoneSecondaire && (
                          <div className="mt-0.5 text-[12px] text-slate-400">
                            {loc.telephoneSecondaire}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {logement && propriete ? (
                          <div>
                            <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                              {logement.designation}, {propriete.nom}
                            </div>
                            <div className="text-[12px] text-slate-500">
                              {propriete.localite} ({logement.type})
                            </div>
                          </div>
                        ) : (
                          <span className="text-[13px] italic text-slate-400">
                            Aucun logement
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {bail ? (
                          <span className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">
                            {formatFCFA(bail.loyerConvenu)}
                          </span>
                        ) : <span className="text-slate-400">Non renseigné</span>}
                      </td>
                      <td className="px-5 py-3.5">
                        {bail ? <Badge variant="neutre">{bail.statut === 'ACTIF' ? 'Bail actif' : bail.statut}</Badge> : <Badge variant="neutre">Sans bail</Badge>}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!bail && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              onClick={() => setLeaseForTenant(loc.id)}
                            >
                              Établir un bail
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
                Chargement des locataires et baux…
              </div>
            )}
            {!isLoading && loadError && (
              <div role="alert" className="py-12 text-center text-sm text-red-600">
                {loadError}
              </div>
            )}
            {!isLoading && !loadError && filteredTenants.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500">
                {state.locataires.length === 0
                  ? 'Aucun locataire enregistré.'
                  : 'Aucun locataire ne correspond à vos critères.'}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {showAddTenant && (
        <TenantModalForm
          isOpen={showAddTenant}
          onClose={() => setShowAddTenant(false)}
          onSubmit={async (data) => {
            await addLocataire(data);
          }}
        />
      )}

      {leaseForTenant != null && (
        <LeaseCreateModal
          isOpen
          onClose={() => setLeaseForTenant(null)}
          onSubmit={(payload) => addBail(payload)}
          locataires={state.locataires}
          logements={state.logements}
          proprietes={state.proprietes}
          baux={state.baux}
          defaultLocataireId={leaseForTenant}
        />
      )}
    </div>
  );
};
