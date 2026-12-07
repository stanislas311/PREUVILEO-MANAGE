import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { QuittancePreview } from '@/components/rents/QuittancePreview';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { numberToFrenchWords } from '@/utils/numberToWords';
import { Shield } from 'lucide-react';
import type {
  AvanceLoyer,
  Bail,
  Caution,
  ConfigurationApp,
  Locataire,
  Logement,
  Propriete,
  Quittance,
} from '@/types';

interface TenantCautionCardProps {
  tenant: Locataire;
  bail: Bail;
  logement: Logement;
  propriete: Propriete;
  caution?: Caution;
  travauxSortie: number;
  avancesBail: AvanceLoyer[];
  soldeAvances: number;
  dateRef: string;
  agence: ConfigurationApp;
}

export const TenantCautionCard: React.FC<TenantCautionCardProps> = ({
  tenant,
  bail,
  logement,
  propriete,
  caution,
  travauxSortie,
  avancesBail,
  soldeAvances,
  dateRef,
  agence,
}) => {
  const { state, restituerCaution } = useAppStore();
  const [restitutionMsg, setRestitutionMsg] = useState<string | null>(null);
  const [restitutionPreview, setRestitutionPreview] = useState<Quittance | null>(null);
  const proprietaire = state.proprietaires.find(
    (owner) => owner.id === propriete.proprietaireId
  );

  return (
    <>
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
            [`Avances entrée (${bail.moisAvance} mois)`, formatFCFA(bail.montantAvance)],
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
                    : 'Non renseigné'}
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
                  {formatFCFA(Math.max(0, (caution.montantVerse || 0) - travauxSortie))}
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
                    `Reçu de restitution, ${formatFCFA(res.montantRestitue ?? 0)}`
                  );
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
                    motif: `Restitution de caution, ${propriete.nom}, ${logement.designation}`,
                    modePaiement: 'ESPECES',
                    soldeRestantDu: 0,
                    annulee: false,
                    estDuplicata: false,
                  });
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
                  <li
                    key={a.id}
                    className="flex justify-between text-slate-600 dark:text-slate-300"
                  >
                    <span>{formatDateFR(a.date)}</span>
                    <span className="tabular-nums font-medium">{formatFCFA(a.montant)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {restitutionPreview && (
        <QuittancePreview
          quittance={restitutionPreview}
          locataire={tenant}
          logement={logement}
          proprietaire={proprietaire}
          agence={agence}
          documentTitle="REÇU DE RESTITUTION DE CAUTION"
          hideNumber
          onClose={() => setRestitutionPreview(null)}
        />
      )}
    </>
  );
};
