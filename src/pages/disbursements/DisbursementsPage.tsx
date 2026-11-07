import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { computeOwnerStatement } from '@/services/disbursementService';
import { propertyImage } from '@/data/media';
import {
  calculerFraisAgence,
  calculerMontantAVerser,
} from '@/utils/financialCalculations';
import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, FileText, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { ModePaiement } from '@/types';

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
  const [correctMotif, setCorrectMotif] = useState('');

  useEffect(() => {
    genererVersementsMois(mois, annee);
  }, [mois, annee]);

  const versements = state.versements.filter(
    (v) => v.moisConcerne === mois && v.anneeConcernee === annee
  );
  const aVerser = versements.filter((v) => v.statut === 'A_VERSER');
  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';
  const cloture = state.moisClotures.find((c) => c.mois === mois && c.annee === annee);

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

  // Exemple CDC
  const demoFrais = calculerFraisAgence(615000, 10, false);
  const demoNet = calculerMontantAVerser(615000, demoFrais, 58000);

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
              onClick={() => {
                const r = cloturerMois(mois, annee);
                if (!r.success) toast.error(r.message);
                else toast.success('Mois clôturé · chiffres figés');
              }}
              disabled={Boolean(cloture)}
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
              À verser avant le 15
            </div>
            <p className="mt-0.5 text-[13px] text-orange-800 dark:text-orange-200">
              {aVerser.length} versement(s) · total{' '}
              <span className="tabular-nums font-semibold">
                {formatFCFA(aVerser.reduce((s, v) => s + v.montantAVerser, 0))}
              </span>
              . RAMIA GROUP : 0 % de frais, aucun versement.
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
                  <RechartsTooltip
                    formatter={(val) => [`${Number(val || 0).toLocaleString('fr-FR')} FCFA`, '']}
                  />
                  <Legend />
                  <Bar dataKey="aVerser" name="À verser" fill="#FC5A0F" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="verse" name="Versé" fill="#0071D7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <CardTitle className="text-[15px] font-semibold">Contrôle CDC</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 p-4 text-[13px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Loyers</span>
              <span className="tabular-nums font-medium">{formatFCFA(615000)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Frais 10 %</span>
              <span className="tabular-nums font-medium">{formatFCFA(demoFrais)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Travaux</span>
              <span className="tabular-nums font-medium">{formatFCFA(58000)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
              <span className="font-semibold">Net à verser</span>
              <span className="tabular-nums font-semibold text-[#0071D7]">
                {formatFCFA(demoNet)}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">615 000 − 61 500 − 58 000 = 495 500</p>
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
                  <th className="px-4 py-3" />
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
                      <td className="px-4 py-2.5">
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

      {cloture && (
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const r = corrigerMoisCloture(mois, annee, correctMotif);
                if (!r.success) toast.error(r.message);
                else {
                  toast.success('Correction tracée au journal');
                  setCorrectMotif('');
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

      <Modal
        isOpen={relevePropId != null}
        onClose={() => setRelevePropId(null)}
        title="Relevé propriétaire"
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setRelevePropId(null)}>
              Fermer
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              Imprimer A4
            </Button>
          </>
        }
      >
        {releveOwner && (
          <div id="releve-print" className="space-y-6 bg-white p-2 text-[13px] dark:bg-slate-900">
            <div className="flex justify-between border-b border-slate-200 pb-4 dark:border-slate-700">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0071D7]">
                  Relevé de gestion
                </div>
                <div className="text-[18px] font-semibold">{state.config.nomAgence}</div>
                <div className="text-slate-500">{state.config.localite}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold">
                  {`${releveOwner.prenom || ''} ${releveOwner.nom}`.trim()}
                </div>
                <div className="text-slate-500">{formatMoisAnnee(mois, annee)}</div>
              </div>
            </div>

            {releveProps.map((prop) => {
              const st = computeOwnerStatement({
                proprietaire: releveOwner,
                propriete: prop,
                mois,
                annee,
                logements: state.logements,
                baux: state.baux,
                echeances: state.echeances,
                travaux: state.travaux,
                mandats: state.mandats,
                dateRef,
              });
              return (
                <div key={prop.id} className="space-y-2">
                  <div className="flex items-center gap-3">
                    <img
                      src={propertyImage(prop.id)}
                      alt=""
                      className="h-12 w-16 rounded-lg object-cover"
                    />
                    <div className="font-semibold">{prop.nom}</div>
                  </div>
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="text-left text-slate-500">
                        <th className="py-1">Logement</th>
                        <th className="py-1 text-right">Attendu</th>
                        <th className="py-1 text-right">Encaissé</th>
                        <th className="py-1 text-right">Reste</th>
                      </tr>
                    </thead>
                    <tbody>
                      {st.lignes.map((l) => (
                        <tr key={l.logementId} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="py-1.5">{l.designation}</td>
                          <td className="py-1.5 text-right tabular-nums">{formatFCFA(l.loyerAttendu)}</td>
                          <td className="py-1.5 text-right tabular-nums">{formatFCFA(l.loyerEncaisse)}</td>
                          <td className="py-1.5 text-right tabular-nums">{formatFCFA(l.resteDu)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-4">
                    <div>
                      <div className="text-[11px] text-slate-500">Total encaissé</div>
                      <div className="text-right tabular-nums font-semibold">
                        {formatFCFA(st.loyersEncaisses)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        Frais ({st.tauxApplique} %)
                      </div>
                      <div className="text-right tabular-nums font-semibold">
                        {formatFCFA(st.fraisAgence)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Travaux</div>
                      <div className="text-right tabular-nums font-semibold">
                        {formatFCFA(st.montantTravaux)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">À verser</div>
                      <div className="text-right tabular-nums font-semibold text-[#0071D7]">
                        {formatFCFA(st.montantAVerser)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex justify-between pt-8 text-[12px] text-slate-500">
              <div>Document établi par {state.config.nomAgence}</div>
              <div className="text-right">
                Signature / cachet
                <div className="mt-8 h-10 w-40 border-b border-dashed border-slate-300" />
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
