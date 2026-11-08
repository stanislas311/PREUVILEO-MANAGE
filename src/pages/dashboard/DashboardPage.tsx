import React from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee, joursDeRetard } from '@/utils/dateUtils';
import { computeDashboardMetrics } from '@/utils/dashboardMetrics';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Gauge } from '@/components/ui/Gauge';
import { propertyImage } from '@/data/media';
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
  const { state, setActiveScreen, ensureMonthOpen } = useAppStore();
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
    : 'Clarisse N’Guessan';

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
            {moisCourantStr} · Bonoua
          </div>
          <h1 className="rentila-title">Bonjour, {prenom}</h1>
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
                  {m.totalProprietesTiers} tiers · {m.totalProprietesRamia} RAMIA ·{' '}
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
                  {m.logementsOccupes}/{m.totalLogements} lots · {m.bauxActifs} baux ·{' '}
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
                  {m.bauxActifs} baux actifs · {m.echeancesEnRetard} échéances en retard
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Jauges */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-around gap-4 p-5">
            <Gauge
              value={m.tauxOccupation}
              label="Taux d'occupation"
              sublabel={`${m.logementsOccupes} occupés / ${m.totalLogements}`}
              color="#0071D7"
            />
            <Gauge
              value={m.tauxRecouvrement}
              label="Taux de recouvrement"
              sublabel={moisCourantStr}
              color="#FC5A0F"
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <CardTitle className="text-[15px] font-semibold">
                Revenus & encaissements
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-slate-500">{moisCourantStr}</p>
            </div>
            <Badge variant={m.tauxRecouvrement >= 80 ? 'solde' : 'partiel'}>
              {m.tauxRecouvrement}%
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <div className="text-[12px] text-slate-500">Attendu</div>
                <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatFCFA(m.totalAttenduMois)}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-slate-500">Encaissé</div>
                <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-emerald-600">
                  {formatFCFA(m.totalEncaisseMois)}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-slate-500">Reste</div>
                <div
                  className={`mt-0.5 text-right text-[15px] font-semibold tabular-nums ${
                    m.totalResteMois > 0 ? 'text-[#FC5A0F]' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatFCFA(m.totalResteMois)}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-slate-500">À reverser (est.)</div>
                <div className="mt-0.5 text-right text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatFCFA(Math.round(m.totalEncaisseMois * 0.9))}
                </div>
              </div>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={m.serieMensuelle}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="mois" stroke="#64748B" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#64748B"
                    fontSize={11}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <RechartsTooltip
                    formatter={(val) => [
                      `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                      '',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="attendu"
                    name="Attendu"
                    fill="#CBD5E1"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="encaisse"
                    name="Encaissé"
                    fill="#0071D7"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="text-[15px] font-semibold">
              Statut des échéances
            </CardTitle>
            <p className="mt-0.5 text-[12px] text-slate-500">{moisCourantStr}</p>
          </CardHeader>
          <CardContent className="p-4">
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={m.echeancesParStatut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {m.echeancesParStatut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12px] text-slate-600 dark:text-slate-400">
              {m.echeancesParStatut.map((s) => (
                <span key={s.name} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.name} ({s.value})
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Impayés par ancienneté */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
          <CardTitle className="text-[15px] font-semibold">
            Impayés par ancienneté
          </CardTitle>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Montants restant dus selon le nombre de jours de retard
          </p>
        </CardHeader>
        <CardContent className="h-[220px] p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={[
                Object.fromEntries([
                  ['name', 'Reste dû'],
                  ...m.impayesParAnciennete.map((b) => [b.name, b.montant]),
                ]) as Record<string, string | number>,
              ]}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} />
              <YAxis
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                width={48}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <RechartsTooltip
                formatter={(val, name) => [
                  `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                  String(name),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {m.impayesParAnciennete.map((entry) => (
                <Bar
                  key={entry.name}
                  dataKey={entry.name}
                  stackId="impayes"
                  fill={entry.color}
                  radius={entry.name === m.impayesParAnciennete.at(-1)?.name ? [6, 6, 0, 0] : 0}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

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
            {state.proprietes.slice(0, 3).map((prop) => {
              const units = state.logements.filter((l) => l.proprieteId === prop.id);
              const occupied = units.filter((l) => l.statut === 'OCCUPE').length;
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
                      src={propertyImage(prop.id)}
                      alt={prop.nom}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <div className="truncate text-[14px] font-semibold text-slate-900 dark:text-white">
                      {prop.nom}
                    </div>
                    <div className="mt-0.5 text-[12px] text-slate-500">
                      {prop.localite} · {occupied}/{units.length} occupés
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
