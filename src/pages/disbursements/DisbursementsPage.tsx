import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ReleveProprietairePreview } from '@/components/disbursements/ReleveProprietairePreview';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { ModePaiement } from '@/types';
import { getVersementReminder } from '@/services/lot3AccountingService';
import { computeMonthlyDisbursementSummary } from '@/services/disbursementService';

export const DisbursementsPage: React.FC = () => {
  const {
    state,
    genererVersementsMois,
    validerVersement,
    cloturerMois,
    corrigerMoisCloture,
  } = useAppStore();

  const dateRef = state.config.dateReferenceSimulation;
  const [y, m] = dateRef.split('-').map(Number);
  const [mois, setMois] = useState(m);
  const [annee, setAnnee] = useState(y);
  const [validateId, setValidateId] = useState<number | null>(null);
  const [mode, setMode] = useState<ModePaiement | 'VIREMENT'>('MOBILE_MONEY');
  const [reference, setReference] = useState('');
  const [dateVersement, setDateVersement] = useState(dateRef);
  const [relevePropId, setRelevePropId] = useState<number | null>(null);
  const [isClotureModalOpen, setIsClotureModalOpen] = useState(false);
  const [correctMotif, setCorrectMotif] = useState('');
  const [correctAttendu, setCorrectAttendu] = useState('');
  const [correctEncaisse, setCorrectEncaisse] = useState('');
  const [correctReste, setCorrectReste] = useState('');

  useEffect(() => {
    genererVersementsMois(mois, annee);
  }, [mois, annee]);

  const versements = state.versements.filter(
    (v) => v.moisConcerne === mois && v.anneeConcernee === annee
  );
  const aVerser = versements.filter((v) => v.statut === 'A_VERSER');
  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';
  const cloture = state.moisClotures.find((c) => c.mois === mois && c.annee === annee);
  const reminder = aVerser.length
    ? getVersementReminder(
        aVerser[0].statut,
        aVerser[0].datePrevisionnelle,
        dateRef
      )
    : null;

  // Synthèse financière dynamique calculée à partir des données réelles du mois
  const summary = useMemo(
    () =>
      computeMonthlyDisbursementSummary({
        mois,
        annee,
        proprietaires: state.proprietaires,
        proprietes: state.proprietes,
        logements: state.logements,
        baux: state.baux,
        echeances: state.echeances,
        travaux: state.travaux,
        mandats: state.mandats,
        dateRef,
      }),
    [
      mois,
      annee,
      state.proprietaires,
      state.proprietes,
      state.logements,
      state.baux,
      state.echeances,
      state.travaux,
      state.mandats,
      dateRef,
    ]
  );

  const totalRestantAVerser = useMemo(
    () => aVerser.reduce((s, v) => s + v.montantAVerser, 0),
    [aVerser]
  );

  const chartByOwner = useMemo(() => {
    const map = new Map<number, { name: string; aVerser: number; verse: number }>();
    for (const v of versements) {
      const owner = state.proprietaires.find((p) => p.id === v.proprietaireId);
      const name = owner
        ? `${owner.prenom || ''} ${owner.nom}`.trim()
        : `Prop #${v.proprietaireId}`;
      const cur = map.get(v.proprietaireId) || { name, aVerser: 0, verse: 0 };
      if (v.statut === 'A_VERSER') cur.aVerser += v.montantAVerser;
      else cur.verse += v.montantAVerser;
      map.set(v.proprietaireId, cur);
    }
    return Array.from(map.values());
  }, [versements, state.proprietaires]);

  const handleValidate = () => {
    if (validateId == null) return;
    const res = validerVersement(validateId, {
      dateVersement,
      mode,
      reference: reference || undefined,
    });
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success('Versement marqué comme versé');
    setValidateId(null);
  };

  const releveOwner = relevePropId
    ? state.proprietaires.find((p) => p.id === relevePropId)
    : null;
  const releveProps = releveOwner
    ? state.proprietes.filter((p) => p.proprietaireId === releveOwner.id && !p.archive)
    : [];

  return (
    <div className="rentila-page">
      <PageHeader
        title="Versements propriétaires"
        subtitle={`${formatMoisAnnee(mois, annee)} · ${aVerser.length} à verser avant le 15`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<Lock size={14} />}
              onClick={() => setIsClotureModalOpen(true)}
              disabled={Boolean(cloture) || !isDirectrice}
              title={!isDirectrice ? 'Réservé à la directrice' : undefined}
            >
              {cloture ? 'Mois clôturé' : 'Clôturer le mois'}
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={() => genererVersementsMois(mois, annee)}
            >
              Actualiser
            </Button>
          </>
        }
      />

      <div className="flex items-center gap-1 self-start rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
          onClick={() => {
            let mo = mois - 1;
            let ye = annee;
            if (mo < 1) {
              mo = 12;
              ye -= 1;
            }
            setMois(mo);
            setAnnee(ye);
          }}
          aria-label="Mois précédent"
        >
          <ChevronLeft size={16} />
        </button>
        <div className="min-w-[140px] text-center text-[13px] font-semibold">
          {formatMoisAnnee(mois, annee)}
        </div>
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
          onClick={() => {
            let mo = mois + 1;
            let ye = annee;
            if (mo > 12) {
              mo = 1;
              ye += 1;
            }
            setMois(mo);
            setAnnee(ye);
          }}
          aria-label="Mois suivant"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {aVerser.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 dark:border-orange-900 dark:bg-orange-950/30">
          <CalendarClock className="mt-0.5 shrink-0 text-[#FC5A0F]" size={18} />
          <div>
            <div className="text-[14px] font-semibold text-[#FC5A0F]">
              {reminder?.label ?? 'À verser avant le 15'}
            </div>
            <p className="mt-0.5 text-[13px] text-orange-800 dark:text-orange-200">
              {aVerser.length} versement(s) · total{' '}
              <span className="tabular-nums font-semibold">
                {formatFCFA(aVerser.reduce((s, v) => s + v.montantAVerser, 0))}
              </span>
              . Échéance : {aVerser[0].datePrevisionnelle.split('-').reverse().join('/')}.
              {' '}RAMIA GROUP : 0 % de frais, aucun versement.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="text-[15px] font-semibold">
              Par propriétaire
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[220px] p-4">
            {chartByOwner.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[13px] text-slate-400">
                Aucun versement ce mois
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartByOwner}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" fontSize={11} tickLine={false} />
                  <YAxis
                    fontSize={11}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <ChartTooltip
                    formatter={(val) => `${Number(val || 0).toLocaleString('fr-FR')} FCFA`}
                  />
                  <Legend />
                  <Bar dataKey="aVerser" name="À verser" fill="#FC5A0F" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="verse" name="Versé" fill="#0071D7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Synthèse financière dynamique du mois */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="text-[15px] font-semibold">
              Synthèse financière
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 p-4 text-[13px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Loyers encaissés</span>
              <span className="tabular-nums font-medium text-slate-900 dark:text-white">
                {formatFCFA(summary.totalLoyersEncaisses)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Frais d&apos;agence</span>
              <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                − {formatFCFA(summary.totalFraisAgence)}
              </span>
            </div>
            {summary.totalTravaux > 0 ? (
              <div className="flex justify-between">
                <span className="text-slate-500">Travaux déduits</span>
                <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  − {formatFCFA(summary.totalTravaux)}
                </span>
              </div>
            ) : (
              <div className="flex justify-between text-slate-400">
                <span>Travaux déduits</span>
                <span className="tabular-nums">0 FCFA</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">Net total à verser</span>
              <span className="tabular-nums font-bold text-[#FC5A0F]">
                {formatFCFA(summary.totalNetAVerser)}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {summary.nbVersements} versement(s) calculé(s) pour le mois
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {versements.length === 0 ? (
            <div className="px-4 py-12 text-center text-[13px] text-slate-400">
              Aucun versement. Cliquez Actualiser ou clôturez le mois.
            </div>
          ) : (
            <table className="w-full min-w-[800px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">Propriétaire / Bien</th>
                  <th className="px-4 py-3 text-right font-medium">Encaissé</th>
                  <th className="px-4 py-3 text-right font-medium">Frais (taux)</th>
                  <th className="px-4 py-3 text-right font-medium">Travaux</th>
                  <th className="px-4 py-3 text-right font-medium">À verser</th>
                  <th className="px-4 py-3 font-medium">Échéance</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {versements.map((v) => {
                  const owner = state.proprietaires.find((p) => p.id === v.proprietaireId);
                  const prop = state.proprietes.find((p) => p.id === v.proprieteId);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {owner ? `${owner.prenom || ''} ${owner.nom}`.trim() : '—'}
                        </div>
                        <div className="text-[12px] text-slate-500">{prop?.nom}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatFCFA(v.loyersEncaisses)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatFCFA(v.fraisAgence)}
                        <span className="ml-1 text-[11px] text-slate-400">
                          ({v.tauxApplique} %)
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatFCFA(v.montantTravaux)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#FC5A0F]">
                        {formatFCFA(v.montantAVerser)}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-600">
                        {v.datePrevisionnelle.split('-').reverse().join('/')}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={v.statut === 'A_VERSER' ? 'a_verser' : 'verse'}>
                          {v.statut === 'A_VERSER' ? 'À verser' : 'Versé'}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft={<FileText size={13} />}
                            onClick={() => setRelevePropId(v.proprietaireId)}
                          >
                            Relevé
                          </Button>
                          {v.statut === 'A_VERSER' && (
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft={<CheckCircle2 size={13} />}
                              disabled={!isDirectrice}
                              onClick={() => {
                                setValidateId(v.id);
                                setDateVersement(dateRef);
                                setReference('');
                              }}
                            >
                              Verser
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

      {cloture && isDirectrice && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-3 p-4">
            <div className="flex-1 text-[13px] text-slate-600">
              Mois clôturé le {cloture.dateCloture.split('-').reverse().join('/')} · totaux figés
              attendu {formatFCFA(cloture.totauxFiges.attendu)} / encaissé{' '}
              {formatFCFA(cloture.totauxFiges.encaisse)}. Correction ultérieure possible (journal).
            </div>
            <Input
              className="max-w-xs"
              placeholder="Motif de correction"
              value={correctMotif}
              onChange={(e) => setCorrectMotif(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Total attendu corrigé"
              placeholder="Attendu"
              className="max-w-[120px]"
              value={correctAttendu || String(cloture.totauxFiges.attendu)}
              onChange={(e) => setCorrectAttendu(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Total encaissé corrigé"
              placeholder="Encaissé"
              className="max-w-[120px]"
              value={correctEncaisse || String(cloture.totauxFiges.encaisse)}
              onChange={(e) => setCorrectEncaisse(e.target.value)}
            />
            <Input
              type="number"
              aria-label="Reste corrigé"
              placeholder="Reste"
              className="max-w-[120px]"
              value={correctReste || String(cloture.totauxFiges.reste)}
              onChange={(e) => setCorrectReste(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!correctMotif.trim()) {
                  toast.error('Le motif de correction est obligatoire après clôture.');
                  return;
                }
                const r = corrigerMoisCloture(mois, annee, correctMotif.trim(), {
                  attendu: Number(correctAttendu || cloture.totauxFiges.attendu),
                  encaisse: Number(correctEncaisse || cloture.totauxFiges.encaisse),
                  reste: Number(correctReste || cloture.totauxFiges.reste),
                });
                if (!r.success) toast.error(r.message);
                else {
                  toast.success('Correction tracée au journal');
                  setCorrectMotif('');
                  setCorrectAttendu('');
                  setCorrectEncaisse('');
                  setCorrectReste('');
                }
              }}
            >
              Tracer une correction
            </Button>
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={validateId != null}
        onClose={() => setValidateId(null)}
        title="Enregistrer le versement"
        subtitle="Réservé à la directrice"
        footer={
          <>
            <Button variant="outline" onClick={() => setValidateId(null)}>
              Annuler
            </Button>
            <Button variant="accent" onClick={handleValidate}>
              Confirmer versé
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Date"
            type="date"
            value={dateVersement}
            onChange={(e) => setDateVersement(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2">
            {(['ESPECES', 'MOBILE_MONEY', 'VIREMENT'] as const).map((mOpt) => (
              <button
                key={mOpt}
                type="button"
                onClick={() => setMode(mOpt)}
                className={cn(
                  'rounded-lg border px-2 py-2 text-[12px] font-medium',
                  mode === mOpt
                    ? 'border-[#0071D7] bg-[#0071D7]/10 text-[#0071D7]'
                    : 'border-slate-200'
                )}
              >
                {mOpt === 'ESPECES' ? 'Espèces' : mOpt === 'MOBILE_MONEY' ? 'Mobile Money' : 'Virement'}
              </button>
            ))}
          </div>
          <Input
            label="Référence"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="N° virement / transaction"
          />
        </div>
      </Modal>

      {/* Aperçu Relevé Propriétaire A4 (Point A.2, A.3, A.4) */}
      {relevePropId != null && releveOwner && (
        <ReleveProprietairePreview
          proprietaire={releveOwner}
          mois={mois}
          annee={annee}
          proprietes={releveProps}
          isCloture={Boolean(cloture)}
          onClose={() => setRelevePropId(null)}
        />
      )}

      {/* Fenêtre de confirmation de clôture du mois (Tâche 4.b) */}
      <Modal
        isOpen={isClotureModalOpen}
        onClose={() => setIsClotureModalOpen(false)}
        title={`Clôturer le mois de ${formatMoisAnnee(mois, annee)}`}
        subtitle="Validation comptable officielle · Totaux figés"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsClotureModalOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="accent"
              iconLeft={<Lock size={14} />}
              onClick={() => {
                const r = cloturerMois(mois, annee);
                if (!r.success) {
                  toast.error(r.message);
                } else {
                  toast.success(`Mois de ${formatMoisAnnee(mois, annee)} clôturé avec succès`);
                  setIsClotureModalOpen(false);
                }
              }}
            >
              Confirmer la clôture
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-[13px]">
          {/* Moment propice de clôture */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" size={16} />
              <p className="leading-relaxed">
                <span className="font-semibold">Quand clôturer ?</span> La clôture d&apos;un mois s&apos;effectue une fois les versements du mois enregistrés (généralement avant le 15 du mois suivant).
              </p>
            </div>
          </div>

          {/* Avertissement si versements restants */}
          {aVerser.length > 0 ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" size={16} />
                <div>
                  <div className="font-semibold text-amber-900 dark:text-amber-100">
                    Avertissement : versements non encore enregistrés
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed">
                    Attention : il reste actuellement <span className="font-bold">{aVerser.length} versement(s) non enregistré(s)</span> pour ce mois, pour un montant de <span className="font-bold tabular-nums">{formatFCFA(totalRestantAVerser)}</span>.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" size={16} />
                <p className="text-[12px] leading-relaxed">
                  Tous les versements du mois ont déjà été enregistrés et validés.
                </p>
              </div>
            </div>
          )}

          {/* Résumé du mois */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Résumé financier du mois ({formatMoisAnnee(mois, annee)})
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Loyers encaissés</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-white">
                  {formatFCFA(summary.totalLoyersEncaisses)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Frais d&apos;agence</span>
                <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  − {formatFCFA(summary.totalFraisAgence)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Travaux déduits</span>
                <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {summary.totalTravaux > 0 ? `− ${formatFCFA(summary.totalTravaux)}` : '0 FCFA'}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
                <span className="font-semibold text-slate-900 dark:text-white">Total à verser</span>
                <span className="tabular-nums font-bold text-[#FC5A0F]">
                  {formatFCFA(summary.totalNetAVerser)}
                </span>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-[12px] dark:border-slate-800">
                <span className="text-slate-500">Versements restant à faire</span>
                <span className={cn(
                  "tabular-nums font-semibold",
                  aVerser.length > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                )}>
                  {aVerser.length} versement(s) restant(s) · {formatFCFA(totalRestantAVerser)}
                </span>
              </div>
            </div>
          </div>

          {/* Conséquence de la clôture */}
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">Conséquence :</span>{' '}
            Les chiffres du mois seront définitivement figés pour la comptabilité. Une correction restera possible ensuite mais sera obligatoirement justifiée par un motif et tracée au journal d&apos;audit.
          </div>
        </div>
      </Modal>
    </div>
  );
};
