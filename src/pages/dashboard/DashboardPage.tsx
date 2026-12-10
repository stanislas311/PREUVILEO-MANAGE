import React from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee, joursDeRetard } from '@/utils/dateUtils';
import { computeDashboardMetrics } from '@/utils/dashboardMetrics';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { ImpayesAncienneteCard } from '@/components/dashboard/ImpayesAncienneteCard';
import { RevenusEncaissementsCard } from '@/components/dashboard/RevenusEncaissementsCard';
import { StatutEcheancesCard } from '@/components/dashboard/StatutEcheancesCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Gauge } from '@/components/ui/Gauge';
import { propertyImage } from '@/data/media';
import { toast } from 'sonner';
import {
  Building2,
  Users,
  Home,
  AlertTriangle,
  ArrowRight,
  Clock,
  KeyRound,
  Wallet,
} from 'lucide-react';

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

const itemUp = {
  hidden: { opacity: 0, y: 12, scale: 0.96 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 380, damping: 28 },
  },
};

export const DashboardPage: React.FC = () => {
  const { state, setActiveScreen, ensureMonthOpen, creerSauvegarde, chargerPosteHote } =
    useAppStore();
  const [backupBusy, setBackupBusy] = React.useState(false);
  const isDirectrice = Boolean(state.currentUser?.role.protege);
  const hostStatus = state.hostStatus;
  const backupStale = React.useMemo(() => {
    if (!isDirectrice || !hostStatus) return false;
    if (!hostStatus.lastBackupAt) return true;
    const time = new Date(hostStatus.lastBackupAt).getTime();
    return !Number.isFinite(time) || Date.now() - time > 24 * 60 * 60 * 1000;
  }, [isDirectrice, hostStatus]);

  React.useEffect(() => {
    if (isDirectrice) void chargerPosteHote();
  }, [isDirectrice, chargerPosteHote]);

  const handleBackupNow = async () => {
    setBackupBusy(true);
    const result = await creerSauvegarde();
    setBackupBusy(false);
    if (result.success) {
      toast.success('Sauvegarde créée.');
    } else {
      toast.error(result.message ?? 'Impossible de créer la sauvegarde.');
    }
  };

  React.useEffect(() => {
    const [y, mo] = state.config.dateReferenceSimulation.split('-').map(Number);
    ensureMonthOpen(mo, y);
    // fonctions du store recréées à chaque render — ne pas les mettre en deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.config.dateReferenceSimulation]);
  const m = computeDashboardMetrics(state);
  const dateRef = state.config.dateReferenceSimulation;
  const moisCourantStr = formatMoisAnnee(m.moisRef, m.anneeRef);

  const prenom = state.currentUser
    ? `${state.currentUser.prenom} ${state.currentUser.nom}`.trim()
    : '';

  const echeancesEnRetard = state.echeances.filter(
    (e) =>
      e.statut !== 'SOLDEE' &&
      e.resteDu > 0 &&
      new Date(dateRef) > new Date(e.dateLimite)
  );

  return (
    <div className="rentila-page">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[13px] font-medium text-slate-500 dark:text-slate-400">
            {moisCourantStr}
            {state.config.localite ? `, ${state.config.localite}` : ''}
          </div>
          <h1 className="rentila-title">Bonjour{prenom ? `, ${prenom}` : ''}</h1>
        </div>
        <Button
          variant="accent"
          size="sm"
          iconLeft={<Wallet size={15} />}
          onClick={() => setActiveScreen('rents')}
          className="h-9 self-start sm:self-auto"
        >
          Encaisser un loyer
        </Button>
      </div>

      {backupStale && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                <AlertTriangle size={18} />
              </span>
              <div>
                <p className="text-[13.5px] font-semibold text-amber-900 dark:text-amber-200">
                  Aucune sauvegarde depuis hier. Sauvegardez maintenant.
                </p>
                <p className="text-[12.5px] text-amber-800 dark:text-amber-300">
                  Une sauvegarde récente protège vos données.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={backupBusy}
              onClick={() => void handleBackupNow()}
              className="self-start sm:self-auto"
            >
              Sauvegarder maintenant
            </Button>
          </div>
        </motion.div>
      )}

      {/* KPI */}
      <motion.div
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={itemUp}>
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                <Building2 size={20} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-slate-500">Propriétés</div>
                <div className="text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white">
                  {m.totalProprietes}
                </div>
                <div className="truncate text-[12px] text-slate-500">
                  {m.totalProprietesTiers} tiers, {m.totalProprietesRamia} agence, {' '}
                  {m.totalProprietaires} propriétaires
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemUp}>
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[#FC5A0F] dark:bg-orange-950/40">
                <KeyRound size={20} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-slate-500">Occupation</div>
                <div className="text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white">
                  {m.tauxOccupation}%
                </div>
                <div className="truncate text-[12px] text-slate-500">
                  {m.logementsOccupes}/{m.totalLogements} lots, {m.bauxActifs} baux, {' '}
                  {m.logementsVacants} vacants
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemUp}>
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-950/40">
                <Users size={20} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-slate-500">Locataires</div>
                <div className="text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white">
                  {m.totalLocataires}
                </div>
                <div className="truncate text-[12px] text-slate-500">
                  {m.bauxActifs} baux actifs
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Jauges */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex flex-wrap items-start justify-around gap-6 p-5 sm:flex-nowrap">
            <Gauge
              value={m.tauxOccupation}
              label={`Occupation ${m.tauxOccupation} %, ${m.logementsOccupes} lots occupés sur ${m.totalLogements}`}
              color="#0071D7"
              className="max-w-[230px] flex-1"
            />
            <Gauge
              value={m.tauxRecouvrement}
              label={`Recouvrement ${m.tauxRecouvrement} %, ${formatFCFA(m.totalEncaisseMois)} sur ${formatFCFA(m.totalAttenduMois)}`}
              sublabel={moisCourantStr}
              color="#FC5A0F"
              className="max-w-[230px] flex-1"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold">
              <AlertTriangle size={15} className="text-red-500" />
              À suivre
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4">
            <button
              type="button"
              onClick={() => setActiveScreen('arrears')}
              className="flex w-full items-center justify-between rounded-lg bg-red-50 px-3 py-2.5 text-left dark:bg-red-950/30"
            >
              <span className="text-[13px] font-medium text-red-700 dark:text-red-300">
                Échéances en retard
              </span>
              <span className="text-[18px] font-semibold tabular-nums text-red-600">
                {m.echeancesEnRetard}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveScreen('vacancies')}
              className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-left dark:bg-slate-800"
            >
              <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                Lots vacants
              </span>
              <span className="text-[18px] font-semibold tabular-nums text-slate-900 dark:text-white">
                {m.logementsVacants}
              </span>
            </button>
          </CardContent>
        </Card>
      </div>

      {/* Revenus + anneau */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <RevenusEncaissementsCard
          className="lg:col-span-7"
          moisCourant={moisCourantStr}
          totalAttenduMois={m.totalAttenduMois}
          totalEncaisseMois={m.totalEncaisseMois}
          totalResteMois={m.totalResteMois}
          tauxRecouvrement={m.tauxRecouvrement}
          serieMensuelle={m.serieMensuelle}
        />

        <StatutEcheancesCard
          className="lg:col-span-5"
          moisCourant={moisCourantStr}
          statuts={m.echeancesParStatut}
          retard={m.echeancesEnRetard}
          retardImpayees={m.echeancesEnRetardImpayees}
          retardPartielles={m.echeancesEnRetardPartielles}
        />
      </div>

      {/* Impayés par ancienneté */}
      <ImpayesAncienneteCard
        tranches={m.impayesParAnciennete}
        totalMontant={m.totalImpayesMontant}
        totalEcheances={m.totalImpayesEcheances}
        onSelectTranche={() => setActiveScreen('arrears')}
      />

      {/* Patrimoine + journal */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Patrimoine
            </h2>
            <button
              type="button"
              onClick={() => setActiveScreen('owners')}
              className="flex items-center gap-1 text-[13px] font-medium text-[#0071D7] hover:underline"
            >
              Voir tout <ArrowRight size={13} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {state.proprietes.slice(-3).map((prop) => {
              const units = state.logements.filter((l) => l.proprieteId === prop.id);
              const occupied = units.filter(
                (l) => getStatutLogementDerive(l, state.baux) === 'OCCUPE'
              ).length;
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() =>
                    setActiveScreen('property_detail', { propertyId: prop.id })
                  }
                  className="overflow-hidden rounded-xl border border-slate-200/70 bg-white text-left shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-soft dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <img
                      src={prop.photoUrl || propertyImage(prop.id)}
                      alt={prop.nom}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <div className="truncate text-[14px] font-semibold text-slate-900 dark:text-white">
                      {prop.nom}
                    </div>
                    <div className="mt-0.5 text-[12px] text-slate-500">
                      {prop.localite}, {occupied}/{units.length} occupés
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {echeancesEnRetard.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <CardTitle className="text-[15px] font-semibold">
                  Retards prioritaires
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setActiveScreen('arrears')}
                  className="text-[13px] font-medium text-[#0071D7] hover:underline"
                >
                  Impayés
                </button>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-left text-[13px]">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {echeancesEnRetard.slice(0, 4).map((e) => {
                      const bail = state.baux.find((b) => b.id === e.bailId);
                      const locataire = bail
                        ? state.locataires.find((l) => l.id === bail.locataireId)
                        : undefined;
                      const retardJours = joursDeRetard(e, dateRef);
                      return (
                        <tr
                          key={e.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                            {locataire
                              ? `${locataire.prenom} ${locataire.nom}`
                              : 'Locataire'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium tabular-nums text-red-600">
                            {formatFCFA(e.resteDu)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Badge variant="retard">{retardJours}j</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold">
              <Clock size={15} className="text-slate-400" />
              Journal
            </CardTitle>
            <button
              type="button"
              onClick={() => setActiveScreen('administration')}
              className="text-[13px] font-medium text-[#0071D7] hover:underline"
            >
              Tout
            </button>
          </CardHeader>
          <CardContent className="space-y-3 p-4">
            {state.journal.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 dark:border-slate-800"
              >
                <div className="flex items-center justify-between text-[12px] text-slate-500">
                  <span>{entry.utilisateurNom}</span>
                  <span className="tabular-nums">
                    {new Date(entry.dateHeure).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="mt-0.5 text-[13px] font-medium text-slate-800 dark:text-slate-200">
                  {entry.action}
                </div>
              </div>
            ))}
            {state.journal.length === 0 && (
              <div className="flex flex-col items-center gap-1 py-6 text-center text-[13px] text-slate-400">
                <Home size={16} />
                Aucune activité
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
