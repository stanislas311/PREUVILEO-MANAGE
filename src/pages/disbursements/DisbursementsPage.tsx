import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { ModePaiement } from '@/types';
import { isApiConfigured } from '@/api/client';

export const DisbursementsPage: React.FC = () => {
  const {
    state,
    actualiserVersementsMois,
    validerVersement,
    chargerProprietaires,
    chargerProprietesEtLogements,
  } = useAppStore();

  const dateRef = state.config.dateReferenceSimulation;
  const [y, m] = dateRef.split('-').map(Number);
  const previousMonth = m === 1 ? 12 : m - 1;
  const previousYear = m === 1 ? y - 1 : y;
  const [mois, setMois] = useState(previousMonth);
  const [annee, setAnnee] = useState(previousYear);
  const [validateId, setValidateId] = useState<number | null>(null);
  const [mode, setMode] = useState<ModePaiement | 'VIREMENT'>('MOBILE_MONEY');
  const [reference, setReference] = useState('');
  const [dateVersement, setDateVersement] = useState(dateRef);
  const [isLoading, setIsLoading] = useState(isApiConfigured());
  const [loadError, setLoadError] = useState<string | null>(
    isApiConfigured() ? null : 'Connexion au service impossible. Contactez l’administrateur.'
  );

  useEffect(() => {
    if (!isApiConfigured()) return;
    setIsLoading(true);
    void Promise.all([
      actualiserVersementsMois(mois, annee),
      chargerProprietaires(),
      chargerProprietesEtLogements(),
    ])
      .then(() => setLoadError(null))
      .catch(() => {
        const message = 'Connexion au service impossible. Contactez l’administrateur.';
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => setIsLoading(false));
  }, [mois, annee, actualiserVersementsMois, chargerProprietaires, chargerProprietesEtLogements]);

  const versements = state.versements.filter(
    (v) => v.moisConcerne === mois && v.anneeConcernee === annee
  );
  const aVerser = versements.filter((v) => v.statut === 'A_VERSER');
  const verses = versements.filter((v) => v.statut === 'VERSE');
  const isDirectrice = state.currentUser?.role.nom === 'Administrateur';
  const totalRestantAVerser = useMemo(
    () => aVerser.reduce((s, v) => s + v.montantAVerser, 0),
    [aVerser]
  );

  const totalDejaVerse = useMemo(
    () => verses.reduce((s, v) => s + v.montantAVerser, 0),
    [verses]
  );

  const handleValidate = async () => {
    if (validateId == null) return;
    const res = await validerVersement(validateId, {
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

  return (
    <div className="rentila-page space-y-6">
      {/* 1. En-tête de la page avec sélecteur de mois moderne et actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Versements propriétaires
          </h1>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
            Versements du mois par propriétaire
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sélecteur de mois & année */}
          <div className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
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
            <div className="min-w-[130px] text-center text-[13px] font-semibold text-slate-900 dark:text-white">
              {formatMoisAnnee(mois, annee)}
            </div>
            <button
              type="button"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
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

          <Button
            variant="secondary"
            size="sm"
            iconLeft={<RotateCcw size={14} />}
            onClick={() => {
              void actualiserVersementsMois(mois, annee)
                .then(() => toast.success('Données des versements actualisées'))
                .catch(() => toast.error('Actualisation impossible. Réessayez plus tard.'));
            }}
          >
            Actualiser
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p role="status" className="text-sm text-slate-500">Chargement des versements…</p>
      ) : loadError ? (
        <p role="alert" className="text-sm text-red-600">Impossible de charger les versements. {loadError}</p>
      ) : aVerser.length > 0 ? (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900 dark:border-orange-900 dark:bg-orange-950/30 dark:text-orange-200">
          {aVerser.length} versement(s) à effectuer pour un total de {formatFCFA(totalRestantAVerser)}
        </div>
      ) : verses.length > 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          Les {verses.length} versements sont marqués comme versés, pour un total de {formatFCFA(totalDejaVerse)}
        </div>
      ) : (
        <p className="text-sm text-slate-500">Aucun versement à effectuer pour ce mois.</p>
      )}

      {/* 5. Tableau moderne des versements propriétaires */}
      <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Détail des versements ({formatMoisAnnee(mois, annee)})
            </CardTitle>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Net à verser égal aux loyers encaissés, moins les frais d'agence et les travaux déductibles
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {versements.length} bénéficiaire(s)
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {versements.length === 0 ? (
            <div className="px-4 py-16 text-center text-[13px] text-slate-400 dark:text-slate-500">
              {isLoading
                ? 'Chargement des versements…'
                : loadError
                  ? 'Les versements ne peuvent pas être affichés.'
                  : 'Aucun versement à effectuer pour ce mois.'}
            </div>
          ) : (
            <table className="w-full min-w-[850px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-5 py-3.5">Bénéficiaire / Propriété</th>
                  <th className="px-4 py-3.5 text-right">Loyers encaissés</th>
                  <th className="px-4 py-3.5 text-right">Frais d'agence</th>
                  <th className="px-4 py-3.5 text-right">Travaux</th>
                  <th className="px-4 py-3.5 text-right font-bold text-[#FC5A0F]">Net à verser</th>
                  <th className="px-4 py-3.5">Échéance</th>
                  <th className="px-4 py-3.5">Statut</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {versements.map((v) => {
                  const owner = state.proprietaires.find((p) => p.id === v.proprietaireId);
                  const prop = state.proprietes.find((p) => p.id === v.proprieteId);
                  const initial = owner?.nom ? owner.nom.charAt(0).toUpperCase() : 'P';

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold dark:bg-slate-800 dark:text-slate-200">
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {owner ? `${owner.prenom || ''} ${owner.nom}`.trim() : `Propriétaire #${v.proprietaireId}`}
                            </div>
                            <div className="text-[12px] text-slate-500 dark:text-slate-400">
                              {prop?.nom ?? `Propriété #${v.proprieteId}`}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-800 dark:text-slate-200">
                        {formatFCFA(v.loyersEncaisses)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                        <span>{formatFCFA(v.fraisAgence)}</span>
                        <span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500">
                          ({v.tauxApplique} %)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                        {v.montantTravaux > 0 ? (
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            − {formatFCFA(v.montantTravaux)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">Aucun</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-[#FC5A0F]">
                        {formatFCFA(v.montantAVerser)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-400">
                        {v.datePrevisionnelle.split('-').reverse().join('/')}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={v.statut === 'A_VERSER' ? 'a_verser' : 'verse'}>
                          {v.statut === 'A_VERSER' ? 'À verser' : 'Versé'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {v.statut === 'A_VERSER' && (
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft={<CheckCircle2 size={13} className="text-emerald-500" />}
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

      {/* Modal validation versement */}
      <Modal
        isOpen={validateId != null}
        onClose={() => setValidateId(null)}
        title="Enregistrer le versement"
        subtitle="Validation comptable réservée à la directrice"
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
                  'rounded-lg border px-2 py-2 text-[12px] font-medium transition-colors',
                  mode === mOpt
                    ? 'border-[#0071D7] bg-[#0071D7]/10 text-[#0071D7] dark:border-[#7DC4FB] dark:bg-[#7DC4FB]/10 dark:text-[#7DC4FB]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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

    </div>
  );
};
