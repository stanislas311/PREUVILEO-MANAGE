import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { RentRevisionModal } from '@/components/modals/RentRevisionModal';
import { InspectionModal } from '@/components/modals/InspectionModal';
import { TenantModalForm } from '@/components/modals/TenantModalForm';
import { LeaseCreateModal } from '@/components/modals/LeaseCreateModal';
import { UnitLiberationDrawer } from '@/components/modals/UnitLiberationDrawer';
import { QuittancePreview } from '@/components/rents/QuittancePreview';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR, formatMoisAnnee, estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { cn } from '@/lib/utils';
import { numberToFrenchWords } from '@/utils/numberToWords';
import {
  ArrowLeft,
  Phone,
  Home,
  Shield,
  FileText,
  TrendingUp,
  Clock,
  Camera,
  Edit,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { EtatDesLieux, Quittance } from '@/types';
import { travauxImputesSurCaution } from '@/services/lot3AccountingService';
import { verifierDroit } from '@/utils/permissions';
import { getConfigurationPieceIdentite } from '@/services/identityDocumentService';
import { toast } from 'sonner';

export const TenantDetailPage: React.FC = () => {
  const { state, setActiveScreen, updateLocataire, restituerCaution, addBail } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;
  const dateParts = dateRef.split('-');
  const moisRef = parseInt(dateParts[1], 10);
  const anneeRef = parseInt(dateParts[0], 10);
  const moisCourantStr = formatMoisAnnee(moisRef, anneeRef);

  const tenantId = state.selectedTenantId || (state.locataires[0]?.id ?? 1);
  const tenant = state.locataires.find((l) => l.id === tenantId);

  const bail = tenant
    ? state.baux.find((b) => b.locataireId === tenant.id && b.statut === 'ACTIF')
    : null;
  const logement = bail ? state.logements.find((l) => l.id === bail.logementId) : null;
  const propriete = logement
    ? state.proprietes.find((p) => p.id === logement.proprieteId)
    : null;

  const echeances = bail
    ? state.echeances.filter((e) => e.bailId === bail.id).sort((a, b) => b.id - a.id)
    : [];

  const echeanceMoisCourant = echeances.find((e) => e.mois === moisRef && e.annee === anneeRef);

  const [inspections, setInspections] = useState<EtatDesLieux[]>([
    {
      id: 1,
      bailId: bail?.id || 1,
      type: 'ENTREE',
      date: bail?.dateEntree || '2026-01-01',
      observations:
        'Logement propre, serrures révisées. Index CIE : 1420 kWh, SODECI : 315 m³.',
      photos: ['/photos/edl-1.jpg', '/photos/edl-2.jpg'],
      responsableId: 1,
    },
  ]);

  const [activeTab, setActiveTab] = useState<'echeances' | 'etats_lieux' | 'documents'>(
    'echeances'
  );
  const [showEditTenant, setShowEditTenant] = useState(false);
  const [showRentRevision, setShowRentRevision] = useState(false);
  const [showInspection, setShowInspection] = useState(false);
  const [showCreateLease, setShowCreateLease] = useState(false);
  const [showLiberation, setShowLiberation] = useState(false);
  const [liberationLogementId, setLiberationLogementId] = useState<number | undefined>();
  const [restitutionMsg, setRestitutionMsg] = useState<string | null>(null);
  const [restitutionPreview, setRestitutionPreview] = useState<Quittance | null>(null);

  const caution = bail
    ? state.cautions.find((c) => c.bailId === bail.id)
    : undefined;
  const travauxSortie = caution
    ? travauxImputesSurCaution(state.travaux, caution.bailId)
    : 0;
  const avancesBail = bail
    ? state.avances.filter((a) => a.bailId === bail.id)
    : [];
  const soldeAvances = avancesBail.reduce((s, a) => s + a.montant, 0);

  if (!tenant) {
    return (
      <div className="rentila-page">
        <p className="text-sm text-slate-500">Locataire introuvable.</p>
        <Button variant="outline" onClick={() => setActiveScreen('tenants')}>
          Retour à la liste
        </Button>
      </div>
    );
  }

  const pieceIdentite = getConfigurationPieceIdentite(tenant.typeIdentite);

  const handleApplyRentRevision = (nouveauLoyer: number, dateEffet: string, motif: string) => {
    if (!bail) return;
    bail.loyerConvenu = nouveauLoyer;
    toast.success(
      `Loyer révisé à ${formatFCFA(nouveauLoyer)} à compter du ${dateEffet} (${motif}). Les échéances antérieures restent inchangées.`
    );
  };

  const handleAddInspection = (newEdl: Omit<EtatDesLieux, 'id' | 'photos'>) => {
    setInspections([
      {
        ...newEdl,
        id: Date.now(),
        photos: ['/photos/edl-sample1.jpg', '/photos/edl-sample2.jpg'],
      },
      ...inspections,
    ]);
  };

  const tabs = [
    { id: 'echeances' as const, label: `Échéances (${echeances.length})` },
    { id: 'etats_lieux' as const, label: `États des lieux (${inspections.length})` },
    { id: 'documents' as const, label: 'Documents' },
  ];

  return (
    <div className="rentila-page">
      <nav className="flex items-center gap-2 text-[13px] text-slate-500" aria-label="Fil d'Ariane">
        <button
          type="button"
          onClick={() => setActiveScreen('tenants')}
          className="inline-flex items-center gap-1.5 font-medium text-[#0071D7] hover:underline"
        >
          <ArrowLeft size={14} />
          Locataires
        </button>
        <ChevronRight size={12} className="text-slate-400" />
        <span className="font-medium text-slate-900 dark:text-white">
          {tenant.nom} {tenant.prenom}
        </span>
      </nav>

      <section className="rentila-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="rentila-title">
                {tenant.nom} {tenant.prenom}
              </h1>
              <span className="rounded-full bg-[#0071D7]/10 px-2 py-0.5 text-[12px] font-medium text-[#0071D7]">
                {tenant.code}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Phone size={14} className="text-slate-400" />
                {tenant.telephone}
                {tenant.telephoneSecondaire ? ` · ${tenant.telephoneSecondaire}` : ''}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shield size={14} className="text-slate-400" />
                {pieceIdentite.label} : {tenant.numeroIdentite}
                {tenant.dateExpirationPiece
                  ? ` · Expire le ${formatDateFR(tenant.dateExpirationPiece)}`
                  : ''}
                {tenant.dateDelivrancePiece
                  ? ` · Délivrée le ${formatDateFR(tenant.dateDelivrancePiece)}`
                  : ''}
              </span>
              {tenant.profession && (
                <span>
                  Profession · <strong className="text-slate-700 dark:text-slate-200">{tenant.profession}</strong>
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              iconLeft={<Edit size={15} />}
              onClick={() => setShowEditTenant(true)}
            >
              Modifier
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<TrendingUp size={15} />}
              onClick={() => setActiveScreen('rents')}
            >
              Enregistrer un paiement
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_1fr] lg:items-start">
        <div className="flex flex-col gap-4">
          <section className="rentila-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                  <Home size={14} />
                </span>
                Contrat de bail
              </div>
              {bail ? <Badge variant="actif">Actif</Badge> : <Badge variant="neutre">Aucun</Badge>}
            </div>

            {bail && logement && propriete ? (
              <div className="space-y-3 text-[13px]">
                <div>
                  <div className="text-[11px] text-slate-500">Logement</div>
                  <div className="font-medium text-slate-900 dark:text-white">
                    {logement.designation} ({logement.type})
                  </div>
                  <div className="text-[12px] text-slate-500">
                    {propriete.nom} · {propriete.localite}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] text-slate-500">Loyer</div>
                    <div className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatFCFA(bail.loyerConvenu)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Échéance</div>
                    <div className="font-medium text-slate-900 dark:text-white">Le 10 du mois</div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Période</div>
                  <div className="text-slate-700 dark:text-slate-300">
                    Entrée : {formatDateFR(bail.dateEntree)}
                    {bail.dateSortie ? ` · Fin : ${formatDateFR(bail.dateSortie)}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowRentRevision(true)}
                    className="text-[12px] font-medium text-[#0071D7] hover:underline"
                  >
                    Modifier le loyer →
                  </button>
                  {verifierDroit(state.currentUser, 'LOCATAIRES', 'MODIFICATION') && (
                    <Button
                      size="sm"
                      variant="outline"
                      iconLeft={<LogOut size={14} />}
                      onClick={() => {
                        setLiberationLogementId(bail.logementId);
                        setShowLiberation(true);
                      }}
                    >
                      Libérer le logement
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[13px] text-slate-400">Aucun contrat actif.</p>
                <Button size="sm" variant="accent" onClick={() => setShowCreateLease(true)}>
                  Établir un bail
                </Button>
              </div>
            )}
          </section>

          {bail && (
            <section className="rentila-card p-4">
              <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                  <Shield size={14} />
                </span>
                Caution & avances
              </div>
              <div className="space-y-0 text-[13px]">
                {[
                  [
                    `Caution entrée (${bail.moisCaution} mois)`,
                    formatFCFA(caution?.montantVerse ?? bail.montantCaution),
                  ],
                  [
                    `Avances entrée (${bail.moisAvance} mois)`,
                    formatFCFA(bail.montantAvance),
                  ],
                  ['Avances issues de paiements', formatFCFA(soldeAvances)],
                  [
                    'Solde caution',
                    formatFCFA(
                      caution?.statut === 'ACTIVE'
                        ? caution.montantVerse
                        : caution?.montantRestitue ?? 0
                    ),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-2 border-b border-slate-100 py-2 last:border-0 dark:border-slate-800"
                  >
                    <span className="text-slate-500">{label}</span>
                    <strong className="tabular-nums font-semibold text-slate-900 dark:text-white">
                      {value}
                    </strong>
                  </div>
                ))}
                <div className="mt-2 text-[11px] text-slate-500">
                  Statut :{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {caution?.statut === 'ACTIVE'
                      ? 'Active'
                      : caution?.statut === 'RESTITUEE'
                        ? 'Restituée'
                        : caution?.statut === 'RESTITUEE_PARTIELLEMENT'
                          ? 'Restituée partiellement'
                          : '—'}
                  </span>
                </div>
                {caution?.statut === 'ACTIVE' && (
                  <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <div className="text-[12px] font-medium text-slate-700 dark:text-slate-200">
                      Restitution à la sortie
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Restitution = caution − travaux de remise en état
                    </p>
                    <label className="block text-[11px] text-slate-500">
                      Travaux de remise en état terminés et rattachés au bail
                    </label>
                    <div className="h-9 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-right text-[13px] tabular-nums dark:border-slate-600 dark:bg-slate-800">
                      {formatFCFA(travauxSortie)}
                    </div>
                    <div className="flex justify-between text-[12px]">
                      <span className="text-slate-500">À restituer</span>
                      <strong className="tabular-nums text-emerald-700">
                        {formatFCFA(
                          Math.max(
                            0,
                            (caution.montantVerse || 0) - travauxSortie
                          )
                        )}
                      </strong>
                    </div>
                    <button
                      type="button"
                      className="w-full rounded-lg bg-[#0071D7] px-3 py-2 text-[12px] font-medium text-white hover:bg-[#0062C0]"
                      onClick={() => {
                        const res = restituerCaution(caution.id);
                        if (!res.success) {
                          setRestitutionMsg(res.message || 'Échec');
                          return;
                        }
                        setRestitutionMsg(
                          `Reçu de restitution · ${formatFCFA(res.montantRestitue ?? 0)}`
                        );
                        if (bail && logement && propriete) {
                          const montant = res.montantRestitue ?? 0;
                          setRestitutionPreview({
                            id: -caution.id,
                            numero: 0,
                            paiementId: 0,
                            dateEmission: dateRef,
                            locataireId: tenant.id,
                            logementId: logement.id,
                            proprietaireId: propriete.proprietaireId,
                            periodeCouverte: 'Restitution de caution',
                            montant,
                            montantEnLettres: numberToFrenchWords(montant),
                            motif: `Restitution de caution · ${propriete.nom}, ${logement.designation}`,
                            modePaiement: 'ESPECES',
                            soldeRestantDu: 0,
                            annulee: false,
                            estDuplicata: false,
                          });
                        }
                      }}
                    >
                      Enregistrer la restitution
                    </button>
                    {restitutionMsg && (
                      <p className="text-[11px] font-medium text-emerald-700">{restitutionMsg}</p>
                    )}
                  </div>
                )}
                {caution && caution.statut !== 'ACTIVE' && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[12px] text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                    <div className="font-semibold">Reçu de restitution</div>
                    <div className="mt-1 flex justify-between">
                      <span>Montant restitué</span>
                      <span className="tabular-nums font-semibold">
                        {formatFCFA(caution.montantRestitue ?? 0)}
                      </span>
                    </div>
                    {(caution.montantTravauxDeduits ?? 0) > 0 && (
                      <div className="flex justify-between">
                        <span>Travaux déduits</span>
                        <span className="tabular-nums">
                          {formatFCFA(caution.montantTravauxDeduits)}
                        </span>
                      </div>
                    )}
                    {caution.dateRestitution && (
                      <div className="mt-1 text-[11px] opacity-80">
                        Le {formatDateFR(caution.dateRestitution)}
                      </div>
                    )}
                  </div>
                )}
                {avancesBail.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Historique avances
                    </div>
                    <ul className="space-y-1 text-[12px]">
                      {avancesBail.map((a) => (
                        <li key={a.id} className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>{formatDateFR(a.date)}</span>
                          <span className="tabular-nums font-medium">{formatFCFA(a.montant)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-[#0071D7]/20 bg-[#0071D7]/5 p-4 dark:bg-[#0071D7]/10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                <Clock size={15} className="text-[#0071D7]" />
                Situation · {moisCourantStr}
              </div>
              {echeanceMoisCourant &&
                (estEnRetard(echeanceMoisCourant, dateRef) &&
                echeanceMoisCourant.statut !== 'SOLDEE' ? (
                  <Badge variant="retard">
                    {joursDeRetard(echeanceMoisCourant, dateRef)}j retard
                  </Badge>
                ) : echeanceMoisCourant.statut === 'SOLDEE' ? (
                  <Badge variant="solde">Soldé</Badge>
                ) : echeanceMoisCourant.statut === 'PARTIELLE' ? (
                  <Badge variant="partiel">Partiel</Badge>
                ) : (
                  <Badge variant="a_echoir">À échoir</Badge>
                ))}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                ['Attendu', formatFCFA(echeanceMoisCourant?.montant ?? 0), 'text-slate-900 dark:text-white'],
                ['Encaissé', formatFCFA(echeanceMoisCourant?.montantPaye ?? 0), 'text-emerald-700'],
                [
                  'Reste',
                  formatFCFA(echeanceMoisCourant?.resteDu ?? 0),
                  echeanceMoisCourant && echeanceMoisCourant.resteDu > 0
                    ? 'text-red-600'
                    : 'text-emerald-700',
                ],
              ].map(([label, value, color]) => (
                <div key={label}>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {label}
                  </div>
                  <div className={cn('mt-0.5 text-[18px] font-semibold tabular-nums', color)}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'shrink-0 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors',
                  activeTab === tab.id
                    ? 'border-[#0071D7] text-[#0071D7]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'echeances' && (
            <div className="rentila-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40">
                      <th className="px-4 py-3">Période</th>
                      <th className="px-4 py-3">Limite</th>
                      <th className="px-4 py-3">Attendu</th>
                      <th className="px-4 py-3">Encaissé</th>
                      <th className="px-4 py-3">Reste</th>
                      <th className="px-4 py-3">Situation</th>
                      <th className="px-4 py-3 text-right">Quittance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {echeances.map((e) => {
                      const estRetard = e.statut !== 'SOLDEE' && estEnRetard(e, dateRef);
                      const jours = estRetard ? joursDeRetard(e, dateRef) : 0;
                      const paiementIdsEcheance = new Set(
                        state.affectations
                          .filter((a) => a.echeanceId === e.id)
                          .map((a) => a.paiementId)
                      );
                      const derniereQuittance = state.quittances
                        .filter(
                          (q) =>
                            paiementIdsEcheance.has(q.paiementId) &&
                            !q.annulee &&
                            state.paiements.some(
                              (p) => p.id === q.paiementId && !p.annule
                            )
                        )
                        .sort(
                          (a, b) =>
                            b.dateEmission.localeCompare(a.dateEmission) ||
                            b.numero - a.numero
                        )[0];

                      return (
                        <tr
                          key={e.id}
                          className="text-[13px] transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                            {formatMoisAnnee(e.mois, e.annee)}
                          </td>
                          <td className="px-4 py-3 text-slate-500">{formatDateFR(e.dateLimite)}</td>
                          <td className="px-4 py-3 font-medium tabular-nums">
                            {formatFCFA(e.montant)}
                          </td>
                          <td className="px-4 py-3 font-medium tabular-nums text-emerald-700">
                            {formatFCFA(e.montantPaye)}
                          </td>
                          <td
                            className={cn(
                              'px-4 py-3 font-medium tabular-nums',
                              e.resteDu > 0 ? 'text-red-600' : 'text-emerald-700'
                            )}
                          >
                            {formatFCFA(e.resteDu)}
                          </td>
                          <td className="px-4 py-3">
                            {estRetard ? (
                              <Badge variant="retard">{jours}j retard</Badge>
                            ) : e.statut === 'SOLDEE' ? (
                              <Badge variant="solde">Soldé</Badge>
                            ) : e.statut === 'PARTIELLE' ? (
                              <Badge variant="partiel">Partiel</Badge>
                            ) : (
                              <Badge variant="a_echoir">À échoir</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {derniereQuittance ? (
                              <span className="rounded-full bg-[#0071D7]/10 px-2 py-0.5 text-[12px] font-medium text-[#0071D7]">
                                N° {derniereQuittance.numero.toString().padStart(7, '0')}
                              </span>
                            ) : (
                              <span className="text-[12px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {echeances.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Aucune échéance pour ce contrat.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'etats_lieux' && (
            <section className="rentila-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="rentila-section-title">États des lieux</h3>
                {bail && logement && (
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<Camera size={15} />}
                    onClick={() => setShowInspection(true)}
                  >
                    Nouvel EDL
                  </Button>
                )}
              </div>
              <div className="space-y-3">
                {inspections.map((edl) => (
                  <div
                    key={edl.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
                          {edl.type === 'ENTREE' ? "Entrée" : 'Sortie'}
                        </span>
                        <Badge variant="actif">Le {formatDateFR(edl.date)}</Badge>
                      </div>
                      <span className="text-[12px] font-medium text-[#0071D7]">
                        Contradictoire signé
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300">
                      {edl.observations}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'documents' && (
            <section className="rentila-card p-5">
              <h3 className="rentila-section-title mb-4">Pièces & contrats</h3>
              <div className="space-y-2.5">
                {[
                  {
                    icon: <FileText size={18} className="text-[#0071D7]" />,
                    title: 'Contrat de bail',
                    meta: `Signé le ${bail?.dateEntree ?? '—'}`,
                  },
                  {
                    icon: <Shield size={18} className="text-[#0071D7]" />,
                    title: `Pièce d'identité (${pieceIdentite.label})`,
                    meta: [
                      `N° ${tenant.numeroIdentite}`,
                      tenant.dateExpirationPiece
                        ? `Expire le ${formatDateFR(tenant.dateExpirationPiece)}`
                        : null,
                      tenant.dateDelivrancePiece
                        ? `Délivrée le ${formatDateFR(tenant.dateDelivrancePiece)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  },
                ].map((doc) => (
                  <div
                    key={doc.title}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-3 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5">
                      {doc.icon}
                      <div>
                        <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-slate-400">{doc.meta}</div>
                      </div>
                    </div>
                    <span className="text-[12px] font-medium text-[#0071D7]">Archivé</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {showEditTenant && (
        <TenantModalForm
          isOpen={showEditTenant}
          onClose={() => setShowEditTenant(false)}
          onSubmit={(data) => updateLocataire(tenant.id, data)}
          initialData={tenant}
        />
      )}

      {showRentRevision && bail && (
        <RentRevisionModal
          isOpen={showRentRevision}
          onClose={() => setShowRentRevision(false)}
          onSubmit={handleApplyRentRevision}
          bail={bail}
          locataire={tenant}
          logement={logement || undefined}
        />
      )}

      {showCreateLease && (
        <LeaseCreateModal
          isOpen
          onClose={() => setShowCreateLease(false)}
          onSubmit={(payload) => addBail(payload)}
          locataires={state.locataires}
          logements={state.logements}
          proprietes={state.proprietes}
          baux={state.baux}
          defaultLocataireId={tenant.id}
        />
      )}

      {showInspection && bail && logement && (
        <InspectionModal
          isOpen={showInspection}
          onClose={() => setShowInspection(false)}
          onSubmit={handleAddInspection}
          bailId={bail.id}
          logementDesignation={logement.designation}
          locataireNom={`${tenant.nom} ${tenant.prenom}`}
        />
      )}
      <UnitLiberationDrawer
        open={showLiberation}
        onOpenChange={setShowLiberation}
        logementId={liberationLogementId}
        permission="LOCATAIRES"
      />
      {restitutionPreview && (
        <QuittancePreview
          quittance={restitutionPreview}
          locataire={tenant}
          logement={logement ?? undefined}
          proprietaire={
            propriete
              ? state.proprietaires.find((owner) => owner.id === propriete.proprietaireId)
              : undefined
          }
          agence={state.config}
          documentTitle="REÇU DE RESTITUTION DE CAUTION"
          hideNumber
          onClose={() => setRestitutionPreview(null)}
        />
      )}
    </div>
  );
};
