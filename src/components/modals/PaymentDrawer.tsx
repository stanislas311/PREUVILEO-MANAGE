import React, { useEffect, useMemo, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAppStore } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import {
  checkDuplicatePayment,
  previewAllocation,
} from '@/services/paymentService';
import type { ModePaiement } from '@/types';
import { AlertTriangle, Search, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { isApiConfigured } from '@/api/client';

interface PaymentDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedLocataireId?: number;
}

export const PaymentDrawer: React.FC<PaymentDrawerProps> = ({
  open,
  onOpenChange,
  preselectedLocataireId,
}) => {
  const { state, enregistrerPaiement } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;

  const [search, setSearch] = useState('');
  const [locataireId, setLocataireId] = useState<number | undefined>(
    preselectedLocataireId
  );
  const [montant, setMontant] = useState('');
  const [datePaiement, setDatePaiement] = useState(dateRef);
  const [mode, setMode] = useState<ModePaiement>('ESPECES');
  const [referenceMM, setReferenceMM] = useState('');
  const [motifOverride, setMotifOverride] = useState('');
  const [confirmeDoublon, setConfirmeDoublon] = useState(false);
  const [serverDuplicate, setServerDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setLocataireId(preselectedLocataireId);
      setMontant('');
      setDatePaiement(dateRef);
      setMode('ESPECES');
      setReferenceMM('');
      setMotifOverride('');
      setConfirmeDoublon(false);
      setServerDuplicate(false);
      setError(null);
      setSearch('');
    }
  }, [open, preselectedLocataireId, dateRef]);

  const locatairesActifs = useMemo(() => {
    const ids = new Set(
      state.baux.filter((b) => b.statut === 'ACTIF').map((b) => b.locataireId)
    );
    return state.locataires.filter((l) => ids.has(l.id));
  }, [state.baux, state.locataires]);

  const filteredLocataires = locatairesActifs.filter((l) => {
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      `${l.prenom} ${l.nom}`.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q) ||
      l.telephone.includes(search)
    );
  });

  const bail = locataireId
    ? state.baux.find((b) => b.locataireId === locataireId && b.statut === 'ACTIF')
    : undefined;

  const montantNum = Math.round(Number(montant) || 0);

  const preview = useMemo(() => {
    if (isApiConfigured() || !bail || montantNum <= 0) return null;
    const echeances = state.echeances.filter((e) => e.bailId === bail.id);
    return previewAllocation(echeances, montantNum);
  }, [bail, montantNum, state.echeances]);

  const motifSuggere = useMemo(() => {
    if (!preview || !bail) return '';
    const logement = state.logements.find((l) => l.id === bail.logementId);
    const propriete = logement
      ? state.proprietes.find((p) => p.id === logement.proprieteId)
      : undefined;
    if (!logement || !propriete) return '';
    const periode = preview.periodeCouverte.toLocaleLowerCase('fr-FR');
    const articlePeriode = /^[aeiouàâäéèêëïîôöùûü]/i.test(periode) ? "d'" : 'de ';
    return `Loyer ${articlePeriode}${periode}, ${propriete.nom}, ${logement.designation}`;
  }, [bail, preview, state.logements, state.proprietes]);

  useEffect(() => {
    setMotifOverride('');
    setServerDuplicate(false);
    setConfirmeDoublon(false);
  }, [locataireId, montantNum, datePaiement]);

  const dup =
    locataireId && montantNum > 0
      ? checkDuplicatePayment(state.paiements, locataireId, montantNum, datePaiement)
      : { isDuplicate: false };

  const handleSubmit = async () => {
    setError(null);
    if (!locataireId) {
      setError('Sélectionnez un locataire.');
      return;
    }
    if (montantNum <= 0) {
      setError('Saisissez un montant entier en FCFA.');
      return;
    }
    if (!isApiConfigured() && dup.isDuplicate && !confirmeDoublon) {
      setError('Confirmez qu’il ne s’agit pas d’un doublon.');
      return;
    }
    setSaving(true);
    try {
      const res = await enregistrerPaiement({
        locataireId,
        montant: montantNum,
        datePaiement,
        mode,
        referenceMM: mode === 'MOBILE_MONEY' ? referenceMM : undefined,
        motif: motifOverride.trim() || motifSuggere,
        confirmeDoublon,
      });
      if (!res.success) {
        if (res.duplicate) setServerDuplicate(true);
        setError(res.message || 'Échec de l’enregistrement.');
        return;
      }
      toast.success(`Paiement enregistré, Quittance N° ${res.numero}`);
      onOpenChange(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Échec de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  const duplicateWarning = isApiConfigured()
    ? serverDuplicate
    : dup.isDuplicate;

  // 5 champs max : Locataire, Montant, Date, Mode, (+ Réf. MM si besoin)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Wallet size={18} className="text-[#FC5A0F]" />
            Enregistrer un paiement
          </SheetTitle>
          <SheetDescription>
            Affectation automatique aux échéances les plus anciennes. Quittance numérotée.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
          {/* 1. Locataire */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
              Locataire
            </label>
            {!locataireId ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <Input
                    className="pl-8"
                    placeholder="Rechercher nom, code, téléphone…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
                  {filteredLocataires.length === 0 ? (
                    <div className="px-3 py-4 text-center text-[13px] text-slate-400">
                      Aucun locataire
                    </div>
                  ) : (
                    filteredLocataires.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLocataireId(l.id)}
                        className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-[13px] last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <span className="font-medium text-slate-900 dark:text-white">
                          {l.prenom} {l.nom}
                        </span>
                        <span className="text-[12px] text-slate-400">{l.code}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <div>
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    {state.locataires.find((l) => l.id === locataireId)?.prenom}{' '}
                    {state.locataires.find((l) => l.id === locataireId)?.nom}
                  </div>
                  {bail && (
                    <div className="text-[12px] text-slate-500">
                      Loyer {formatFCFA(bail.loyerConvenu)} / mois
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="text-[12px] font-medium text-[#0071D7]"
                  onClick={() => setLocataireId(undefined)}
                >
                  Changer
                </button>
              </div>
            )}
          </div>

          {/* 2. Montant */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
              Montant (FCFA)
            </label>
            <Input
              type="number"
              inputMode="numeric"
              className="text-right tabular-nums"
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              placeholder="0"
            />
          </div>

          {/* 3. Date */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
              Date de paiement
            </label>
            <Input
              type="date"
              value={datePaiement}
              onChange={(e) => setDatePaiement(e.target.value)}
            />
          </div>

          {/* 4. Mode */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
              Mode de paiement
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['ESPECES', 'MOBILE_MONEY'] as ModePaiement[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors ${
                    mode === m
                      ? 'border-[#0071D7] bg-[#0071D7]/10 text-[#0071D7]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700'
                  }`}
                >
                  {m === 'ESPECES' ? 'Espèces' : 'Mobile Money'}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Référence MM (conditionnel) */}
          {mode === 'MOBILE_MONEY' && (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
                Référence Mobile Money
              </label>
              <Input
                value={referenceMM}
                onChange={(e) => setReferenceMM(e.target.value)}
                placeholder="Ex. OM-281026-781"
              />
            </div>
          )}

          {/* Aperçu FIFO */}
          {preview && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                Répartition proposée
              </div>
              <ul className="space-y-1.5 text-[13px]">
                {preview.affectations.map((a) => (
                  <li key={a.echeanceId} className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatMoisAnnee(a.mois, a.annee)}
                    </span>
                    <span className="tabular-nums font-medium text-slate-900 dark:text-white">
                      {formatFCFA(a.montant)}
                    </span>
                  </li>
                ))}
                {preview.surplusAvance > 0 && (
                  <li className="flex justify-between gap-2 text-emerald-700">
                    <span>Avance (surplus)</span>
                    <span className="tabular-nums font-medium">
                      {formatFCFA(preview.surplusAvance)}
                    </span>
                  </li>
                )}
              </ul>
              <div className="mt-3 flex justify-between border-t border-slate-200 pt-2 text-[13px] dark:border-slate-700">
                <span className="text-slate-500">Reste dû après</span>
                <span
                  className={`tabular-nums font-semibold ${
                    preview.soldeRestantDuTotal > 0 ? 'text-[#FC5A0F]' : 'text-emerald-600'
                  }`}
                >
                  {formatFCFA(preview.soldeRestantDuTotal)}
                </span>
              </div>
            </div>
          )}

          {preview && (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-600">
                Motif de la quittance (modifiable avant émission)
              </label>
              <textarea
                className="min-h-20 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-[#0071D7] focus:ring-2 focus:ring-[#0071D7]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                value={motifOverride || motifSuggere}
                onChange={(event) => setMotifOverride(event.target.value)}
                aria-label="Motif de la quittance"
              />
            </div>
          )}

          {duplicateWarning && (
            <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div className="space-y-2">
                <p>{isApiConfigured() ? 'Un paiement similaire existe déjà. Confirmez si vous souhaitez continuer.' : dup.message}</p>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={confirmeDoublon}
                    onChange={(e) => setConfirmeDoublon(e.target.checked)}
                  />
                  Confirmer malgré le doublon probable
                </label>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <SheetFooter className="mt-4 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            variant="accent"
            loading={saving}
            iconLeft={<Wallet size={15} />}
            onClick={handleSubmit}
          >
            Valider le paiement
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
