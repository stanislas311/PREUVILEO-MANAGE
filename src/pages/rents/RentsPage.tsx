import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PaymentDrawer } from '@/components/modals/PaymentDrawer';
import { QuittancePreview } from '@/components/rents/QuittancePreview';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee, estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';
import type { Quittance, StatutEcheance } from '@/types';
import {
  ChevronLeft,
  ChevronRight,
  Wallet,
  FileText,
  Ban,
  Table2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { STATUT_BADGE, STATUT_LABEL, shiftMonth, type TabId } from './rentsPageModel';

export const RentsPage: React.FC = () => {
  const {
    state,
    ensureMonthOpen,
    annulerPaiement,
    annulerQuittance,
    genererDuplicataQuittance,
    chargerPaiements,
    chargerEcheances,
  } = useAppStore();

  const dateRef = state.config.dateReferenceSimulation;
  const [y0, m0] = dateRef.split('-').map(Number);
  const [mois, setMois] = useState(m0);
  const [annee, setAnnee] = useState(y0);
  const [tab, setTab] = useState<TabId>('mois');
  const [showPayment, setShowPayment] = useState(false);
  const [selectedQuittance, setSelectedQuittance] = useState<Quittance | null>(null);
  const [quittanceToCancel, setQuittanceToCancel] = useState<Quittance | null>(null);
  const [cancelPaymentId, setCancelPaymentId] = useState<number | null>(null);
  const [cancelMotif, setCancelMotif] = useState('');
  const [cancelQuittanceId, setCancelQuittanceId] = useState<number | null>(null);
  const [cancelQMotif, setCancelQMotif] = useState('');

  useEffect(() => {
    void chargerPaiements().catch((error: unknown) =>
      toast.error(error instanceof Error ? error.message : 'Chargement des paiements impossible')
    );
    void chargerEcheances().catch((error: unknown) =>
      toast.error(error instanceof Error ? error.message : 'Chargement des échéances impossible')
    );
  }, [chargerPaiements, chargerEcheances]);

  const echeancesMois = useMemo(
    () => state.echeances.filter((e) => e.mois === mois && e.annee === annee),
    [state.echeances, mois, annee]
  );

  const rows = useMemo(() => {
    return echeancesMois
      .map((e) => {
        const bail = state.baux.find((b) => b.id === e.bailId);
        const logement = bail
          ? state.logements.find((l) => l.id === bail.logementId)
          : undefined;
        const propriete = logement
          ? state.proprietes.find((p) => p.id === logement.proprieteId)
          : undefined;
        const locataire = bail
          ? state.locataires.find((l) => l.id === bail.locataireId)
          : undefined;
        return { e, bail, logement, propriete, locataire };
      })
      .filter((r) => r.logement && r.propriete)
      .sort((a, b) => {
        const pa = a.propriete!.nom.localeCompare(b.propriete!.nom);
        if (pa !== 0) return pa;
        return a.logement!.designation.localeCompare(b.logement!.designation);
      });
  }, [echeancesMois, state.baux, state.logements, state.proprietes, state.locataires]);

  const ringData = useMemo(() => {
    const counts: Record<StatutEcheance, number> = {
      SOLDEE: 0,
      PARTIELLE: 0,
      IMPAYEE: 0,
      A_ECHOIR: 0,
    };
    for (const e of echeancesMois) counts[e.statut] += 1;
    return [
      { name: 'Soldées', value: counts.SOLDEE, color: '#16A34A' },
      { name: 'Partielles', value: counts.PARTIELLE, color: '#F59E0B' },
      { name: 'Impayées', value: counts.IMPAYEE, color: '#DC2626' },
      { name: 'À échoir', value: counts.A_ECHOIR, color: '#94A3B8' },
    ].filter((d) => d.value > 0);
  }, [echeancesMois]);

  const totals = useMemo(() => {
    const attendu = echeancesMois.reduce((s, e) => s + e.montant, 0);
    const encaisse = echeancesMois.reduce((s, e) => s + e.montantPaye, 0);
    const reste = echeancesMois.reduce((s, e) => s + e.resteDu, 0);
    return { attendu, encaisse, reste };
  }, [echeancesMois]);

  const quittancesSorted = useMemo(
    () => [...state.quittances].sort((a, b) => b.numero - a.numero),
    [state.quittances]
  );

  React.useEffect(() => {
    ensureMonthOpen(mois, annee);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mois, annee]);

  const navigate = (delta: number) => {
    const next = shiftMonth(mois, annee, delta);
    ensureMonthOpen(next.mois, next.annee);
    setMois(next.mois);
    setAnnee(next.annee);
  };

  const handleCancelPayment = async () => {
    if (cancelPaymentId == null) return;
    const res = await annulerPaiement(cancelPaymentId, cancelMotif);
    if (!res.success) {
      toast.error(res.message || 'Annulation impossible');
      return;
    }
    toast.success('Paiement annulé');
    setCancelPaymentId(null);
    setCancelMotif('');
  };

  const handleCancelQuittance = async () => {
    if (cancelQuittanceId == null) return;
    const res = await annulerQuittance(cancelQuittanceId, cancelQMotif);
    if (!res.success) {
      toast.error(res.message || 'Annulation impossible');
      return;
    }
    toast.success('Quittance marquée annulée (numéro conservé)');
    setCancelQuittanceId(null);
    setCancelQMotif('');
    setSelectedQuittance(
      quittanceToCancel?.id === cancelQuittanceId
        ? { ...quittanceToCancel, annulee: true, motifAnnulation: cancelQMotif }
        : null
    );
    setQuittanceToCancel(null);
  };

  const closeCancelQuittance = () => {
    setCancelQuittanceId(null);
    setCancelQMotif('');
    setSelectedQuittance(quittanceToCancel);
    setQuittanceToCancel(null);
  };

  return (
    <div className="rentila-page">
      <PageHeader
        title="Loyers & Encaissements"
        subtitle={`${rows.length} logements`}
        actions={
          <Button
            variant="accent"
            size="sm"
            iconLeft={<Wallet size={15} />}
            onClick={() => setShowPayment(true)}
          >
            Enregistrer un paiement
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Mois précédent"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="min-w-[140px] text-center text-[13px] font-semibold text-slate-900 dark:text-white">
            {formatMoisAnnee(mois, annee)}
          </div>
          <button
            type="button"
            onClick={() => navigate(1)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Mois suivant"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {(
            [
              { id: 'mois' as const, label: 'Vue du mois', icon: Table2 },
              { id: 'quittances' as const, label: 'Quittances', icon: FileText },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors',
                tab === t.id
                  ? 'bg-[#0071D7] text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              )}
            >
              <t.icon size={13} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs + anneau */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 flex flex-col">
          <CardContent className="grid flex-1 grid-cols-1 divide-y divide-slate-100 p-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800">
            {[
              ['Attendu', totals.attendu, 'text-slate-900 dark:text-white'],
              ['Encaissé', totals.encaisse, 'text-emerald-600 dark:text-emerald-400'],
              [
                'Reste dû',
                totals.reste,
                totals.reste > 0
                  ? 'text-[#FC5A0F] dark:text-orange-400'
                  : 'text-emerald-600 dark:text-emerald-400',
              ],
            ].map(([label, val, color]) => {
              const numVal = Number(val) || 0;
              const numStr = Math.round(numVal)
                .toString()
                .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
              const charLen = numStr.length;
              const fontSize =
                charLen <= 6
                  ? 'clamp(1.85rem, 20cqw, 3rem)'
                  : charLen <= 8
                    ? 'clamp(1.7rem, 18cqw, 2.75rem)'
                    : charLen <= 10
                      ? 'clamp(1.45rem, 14.8cqw, 2.25rem)'
                      : 'clamp(1.2rem, 12.2cqw, 1.85rem)';

              return (
                <div
                  key={String(label)}
                  className="rent-kpi-cell flex flex-col justify-between p-4 sm:px-4 sm:py-5"
                >
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {label}
                  </div>
                  <div
                    className={cn(
                      'rent-kpi-amount flex flex-1 items-center justify-end gap-1.5 pt-2',
                      color
                    )}
                    style={{ fontSize }}
                    data-amount
                  >
                    <span>{numStr}</span>
                    <span className="text-[0.42em] font-semibold tracking-normal opacity-80">
                      FCFA
                    </span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="border-b border-slate-100 pb-2 dark:border-slate-800">
            <CardTitle className="text-[14px] font-semibold">États du mois</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="h-[100px] w-[100px] shrink-0">
              {ringData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
                  Vide
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ringData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={28}
                      outerRadius={42}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {ringData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <ChartTooltip
                      formatter={(value, name) => {
                        const count = Number(value || 0);
                        return [
                          `${count} échéance${count > 1 ? 's' : ''}`,
                          name ?? '',
                        ];
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="space-y-1 text-[12px] text-slate-600 dark:text-slate-400">
              {ringData.map((d) => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                  {d.name} ({d.value})
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {tab === 'mois' && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            {rows.length === 0 ? (
              <div className="px-4 py-12 text-center text-[13px] text-slate-400">
                Aucune échéance pour {formatMoisAnnee(mois, annee)}.
              </div>
            ) : (
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                    <th className="px-4 py-3 font-medium">Propriété / Logement</th>
                    <th className="px-4 py-3 font-medium">Locataire</th>
                    <th className="px-4 py-3 text-right font-medium">Loyer dû</th>
                    <th className="px-4 py-3 font-medium">État</th>
                    <th className="px-4 py-3 text-right font-medium">Reste dû</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map(({ e, logement, propriete, locataire }) => {
                    const retard =
                      estEnRetard(e, dateRef) && e.statut !== 'SOLDEE'
                        ? joursDeRetard(e, dateRef)
                        : 0;
                    return (
                      <tr
                        key={e.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900 dark:text-white">
                            {logement!.designation}
                          </div>
                          <div className="text-[12px] text-slate-500">{propriete!.nom}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                          {locataire
                            ? `${locataire.prenom} ${locataire.nom}`
                            : 'Non renseigné'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                          {formatFCFA(e.montant)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={STATUT_BADGE[e.statut]}>
                              {STATUT_LABEL[e.statut]}
                            </Badge>
                            {retard > 0 && (
                              <Badge variant="retard">{retard}j</Badge>
                            )}
                          </div>
                        </td>
                        <td
                          className={cn(
                            'px-4 py-2.5 text-right tabular-nums font-semibold',
                            e.resteDu > 0 ? 'text-[#FC5A0F]' : 'text-emerald-600'
                          )}
                        >
                          {formatFCFA(e.resteDu)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'quittances' && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            {quittancesSorted.length === 0 ? (
              <div className="px-4 py-12 text-center text-[13px] text-slate-400">
                Aucune quittance émise.
              </div>
            ) : (
              <table className="w-full min-w-[700px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                    <th className="px-4 py-3 font-medium">N°</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Locataire</th>
                    <th className="px-4 py-3 font-medium">Période</th>
                    <th className="px-4 py-3 text-right font-medium">Montant</th>
                    <th className="px-4 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {quittancesSorted.map((q) => {
                    const loc = state.locataires.find((l) => l.id === q.locataireId);
                    const paiement = state.paiements.find((p) => p.id === q.paiementId);
                    return (
                      <tr key={q.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatNumeroQuittance(q.numero)}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-600">
                          {q.dateEmission.split('-').reverse().join('/')}
                        </td>
                        <td className="px-4 py-2.5">
                          {loc ? `${loc.prenom} ${loc.nom}` : 'Non renseigné'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{q.periodeCouverte}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                          {formatFCFA(q.montant)}
                        </td>
                        <td className="px-4 py-2.5">
                          {q.annulee ? (
                            <Badge variant="destructive">Annulée</Badge>
                          ) : q.estDuplicata ? (
                            <Badge variant="neutre">Duplicata</Badge>
                          ) : (
                            <Badge variant="solde">Émise</Badge>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedQuittance(q)}
                            >
                              Voir
                            </Button>
                            {paiement && !paiement.annule && (
                              <Button
                                variant="ghost"
                                size="sm"
                                iconLeft={<Ban size={13} />}
                                onClick={() => {
                                  setCancelPaymentId(paiement.id);
                                  setCancelMotif('');
                                }}
                              >
                                Annuler paiement
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      <PaymentDrawer open={showPayment} onOpenChange={setShowPayment} />

      {selectedQuittance && (
          <QuittancePreview
            quittance={selectedQuittance}
            locataire={state.locataires.find((l) => l.id === selectedQuittance.locataireId)}
            logement={state.logements.find((l) => l.id === selectedQuittance.logementId)}
            proprietaire={state.proprietaires.find(
              (p) => p.id === selectedQuittance.proprietaireId
            )}
            agence={state.config}
            motifDefault={(() => {
              const periode = selectedQuittance.periodeCouverte.toLocaleLowerCase('fr-FR');
              const articlePeriode = /^[aeiouàâäéèêëïîôöùûü]/i.test(periode) ? "d'" : 'de ';
              const logement = state.logements.find(
                (item) => item.id === selectedQuittance.logementId
              );
              const propriete = logement
                ? state.proprietes.find((item) => item.id === logement.proprieteId)
                : undefined;
              return `Loyer ${articlePeriode}${periode}, ${
                propriete?.nom ?? ''
              }, ${logement?.designation ?? ''}`;
            })()}
            onDuplicata={() => {
              void genererDuplicataQuittance(selectedQuittance.id)
                .then(() => {
                  setSelectedQuittance({ ...selectedQuittance, estDuplicata: true });
                  toast.success('Duplicata enregistré');
                })
                .catch((error: unknown) =>
                  toast.error(error instanceof Error ? error.message : 'Génération du duplicata impossible')
                );
            }}
            onAnnuler={() => {
              setQuittanceToCancel(selectedQuittance);
              setSelectedQuittance(null);
              setCancelQuittanceId(selectedQuittance.id);
              setCancelQMotif('');
            }}
            onClose={() => setSelectedQuittance(null)}
          />
      )}

      <Modal
        isOpen={cancelPaymentId != null}
        onClose={() => setCancelPaymentId(null)}
        title="Annuler le paiement"
        subtitle="Un motif est obligatoire. Les échéances retrouvent leur état initial."
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelPaymentId(null)}>
              Fermer
            </Button>
            <Button variant="destructive" onClick={handleCancelPayment}>
              Confirmer l’annulation
            </Button>
          </>
        }
      >
        <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
          Motif
        </label>
        <Input
          value={cancelMotif}
          onChange={(e) => setCancelMotif(e.target.value)}
          placeholder="Ex. Erreur de montant / doublon confirmé"
        />
      </Modal>

      <Modal
        isOpen={cancelQuittanceId != null}
        onClose={closeCancelQuittance}
        title="Annuler la quittance"
        subtitle="Le numéro est conservé et marqué ANNULÉE"
        footer={
          <>
            <Button variant="outline" onClick={closeCancelQuittance}>
              Fermer
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelQuittance}
              disabled={!cancelQMotif.trim()}
            >
              Marquer annulée
            </Button>
          </>
        }
      >
        <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
          Motif
        </label>
        <Input
          value={cancelQMotif}
          onChange={(e) => setCancelQMotif(e.target.value)}
          placeholder="Motif d’annulation"
          required
        />
      </Modal>
    </div>
  );
};
