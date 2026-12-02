import React, { useMemo, useRef, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Download, FileSpreadsheet, Printer, RotateCcw, Save } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ChartTooltip } from '@/components/ui/ChartTooltip';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR, estEnRetard } from '@/utils/dateUtils';
import { computeOwnerStatement } from '@/services/disbursementService';
import { useConfirmation } from '@/components/ui/confirmContext';
import {
  calculerRecapitulatifJournalier,
  creerClasseurExcel,
  formatModePaiement,
} from '@/services/reportService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import type { NiveauDroit } from '@/types';

type ExportKey =
  | 'daily'
  | 'owners'
  | 'tenants'
  | 'rents'
  | 'arrears'
  | 'disbursements'
  | 'works'
  | 'statements';

interface ExportDataset {
  key: ExportKey;
  title: string;
  headers: string[];
  rows: (string | number)[][];
  permission: string;
  secondaryPermission?: string;
}

const DONUT_COLORS = ['#0071D7', '#FC5A0F'];

function monthLabel(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  );
}

export const ReportsPage: React.FC = () => {
  const {
    state,
    creerSauvegarde,
    restaurerSauvegarde,
  } = useAppStore();
  const requestConfirmation = useConfirmation();
  const restoreInput = useRef<HTMLInputElement>(null);
  const [selectedDate, setSelectedDate] = useState(state.config.dateReferenceSimulation);
  const [journalUser, setJournalUser] = useState('TOUS');
  const [journalDate, setJournalDate] = useState('');
  const [journalAction, setJournalAction] = useState('');
  const [printSelection, setPrintSelection] = useState<ExportKey | null>(null);

  const can = (functionName: string, level: NiveauDroit = 'LECTURE') =>
    verifierDroit(state.currentUser, functionName, level);

  const allowedPropertyIds = useMemo(
    () =>
      new Set(
        state.proprietes
          .filter((property) => estProprieteAutorisee(state.currentUser, property.id))
          .map((property) => property.id)
      ),
    [state.currentUser, state.proprietes]
  );
  const allowedBailIds = useMemo(
    () =>
      new Set(
        state.baux
          .filter((bail) => {
            const unit = state.logements.find((item) => item.id === bail.logementId);
            return Boolean(unit && allowedPropertyIds.has(unit.proprieteId));
          })
          .map((bail) => bail.id)
      ),
    [state.baux, state.logements, allowedPropertyIds]
  );
  const scopedDailyState = useMemo(
    () => ({
      ...state,
      paiements: state.paiements.filter((payment) => allowedBailIds.has(payment.bailId)),
      encaissementsVisites: state.encaissementsVisites.filter((fee) => {
        const candidate = state.candidats.find((item) => item.id === fee.candidatId);
        const unit = candidate && state.logements.find((item) => item.id === candidate.logementViseId);
        return Boolean(unit && allowedPropertyIds.has(unit.proprieteId));
      }),
    }),
    [state, allowedBailIds, allowedPropertyIds]
  );

  const daily = useMemo(
    () => calculerRecapitulatifJournalier(scopedDailyState, selectedDate),
    [scopedDailyState, selectedDate]
  );

  const datasets = useMemo<ExportDataset[]>(() => {
    const refParts = state.config.dateReferenceSimulation.split('-').map(Number);
    const month = refParts[1] || 1;
    const year = refParts[0] || new Date().getFullYear();
    const owners = state.proprietaires.filter(
      (owner) =>
        !owner.archive &&
        state.proprietes.some(
          (property) =>
            property.proprietaireId === owner.id &&
            allowedPropertyIds.has(property.id)
        )
    );
    const activeTenants = state.locataires.filter((tenant) =>
      state.baux.some(
        (bail) => bail.locataireId === tenant.id && allowedBailIds.has(bail.id)
      )
    );
    const rentRows = state.echeances.flatMap((echeance) => {
      const bail = state.baux.find((item) => item.id === echeance.bailId);
      if (!bail || !allowedBailIds.has(bail.id)) return [];
      const tenant = state.locataires.find((item) => item.id === bail.locataireId);
      const unit = state.logements.find((item) => item.id === bail.logementId);
      const property = unit && state.proprietes.find((item) => item.id === unit.proprieteId);
      return [[
        tenant ? `${tenant.prenom} ${tenant.nom}` : '',
        unit?.designation ?? '',
        property?.nom ?? '',
        `${String(echeance.mois).padStart(2, '0')}/${echeance.annee}`,
        echeance.montant,
        echeance.montantPaye,
        echeance.resteDu,
        echeance.statut,
      ]];
    });
    const arrearsRows = state.echeances
      .filter((echeance) => estEnRetard(echeance, state.config.dateReferenceSimulation))
      .flatMap((echeance) => {
        const bail = state.baux.find((item) => item.id === echeance.bailId);
        if (!bail || !allowedBailIds.has(bail.id)) return [];
        const tenant = state.locataires.find((item) => item.id === bail.locataireId);
        const unit = state.logements.find((item) => item.id === bail.logementId);
        const property = unit && state.proprietes.find((item) => item.id === unit.proprieteId);
        return [[
          tenant ? `${tenant.prenom} ${tenant.nom}` : '',
          tenant?.telephone ?? '',
          unit?.designation ?? '',
          property?.nom ?? '',
          formatDateFR(echeance.dateLimite),
          echeance.resteDu,
        ]];
      });
    const disbursementRows = state.versements
      .filter((versement) => allowedPropertyIds.has(versement.proprieteId))
      .map((versement) => {
      const owner = state.proprietaires.find((item) => item.id === versement.proprietaireId);
      const property = state.proprietes.find((item) => item.id === versement.proprieteId);
      return [
        owner ? `${owner.prenom ?? ''} ${owner.nom}`.trim() : '',
        property?.nom ?? '',
        `${String(versement.moisConcerne).padStart(2, '0')}/${versement.anneeConcernee}`,
        versement.loyersEncaisses,
        versement.tauxApplique,
        versement.fraisAgence,
        versement.montantTravaux,
        versement.montantAVerser,
        versement.statut,
        versement.dateVersement ?? '',
      ];
      });
    const workRows = state.travaux
      .filter((work) => allowedPropertyIds.has(work.proprieteId))
      .map((work) => {
      const property = state.proprietes.find((item) => item.id === work.proprieteId);
      const unit = state.logements.find((item) => item.id === work.logementId);
      return [
        property?.nom ?? '',
        unit?.designation ?? '',
        work.description,
        work.date,
        work.montant,
        work.statut,
        work.estRemiseEnEtat ? 'Oui' : 'Non',
      ];
      });
    const statementRows = owners.flatMap((owner) =>
      state.proprietes
        .filter(
          (property) =>
            property.proprietaireId === owner.id &&
            !property.archive &&
            allowedPropertyIds.has(property.id)
        )
        .map((property) => {
          const statement = computeOwnerStatement({
            proprietaire: owner,
            propriete: property,
            mois: month,
            annee: year,
            logements: state.logements,
            baux: state.baux,
            echeances: state.echeances,
            travaux: state.travaux,
            mandats: state.mandats,
            dateRef: state.config.dateReferenceSimulation,
          });
          return [
            `${owner.prenom ?? ''} ${owner.nom}`.trim(),
            property.nom,
            `${String(month).padStart(2, '0')}/${year}`,
            statement.loyersEncaisses,
            statement.tauxApplique,
            statement.fraisAgence,
            statement.montantTravaux,
            statement.montantAVerser,
          ];
        })
    );
    const dailyRows = daily.encaissements.map((entry) => [
      formatDateFR(entry.date),
      entry.nom,
      entry.logement,
      entry.origine === 'VISITE' ? 'Frais de visite' : 'Loyer',
      formatModePaiement(entry.mode),
      entry.montant,
      entry.reference ?? '',
    ]);

    return [
      {
        key: 'daily',
        title: 'Fiche de caisse journalière',
        permission: 'PAIEMENTS',
        headers: ['Date', 'Payeur', 'Logement', 'Origine', 'Mode', 'Montant (FCFA)', 'Référence'],
        rows: dailyRows,
      },
      {
        key: 'owners',
        title: 'Propriétaires',
        permission: 'PROPRIETAIRES',
        headers: ['Nom', 'Téléphone', 'Adresse', 'Patrimoine agence'],
        rows: owners.map((owner) => [
          `${owner.prenom ?? ''} ${owner.nom}`.trim(),
          owner.telephone,
          owner.adresse ?? '',
          owner.estRamiaGroup ? 'Oui' : 'Non',
        ]),
      },
      {
        key: 'tenants',
        title: 'Locataires',
        permission: 'LOCATAIRES',
        headers: ['Nom', 'Téléphone', 'Identité', 'Profession'],
        rows: activeTenants.map((tenant) => [
          `${tenant.prenom} ${tenant.nom}`,
          tenant.telephone,
          tenant.typeIdentite,
          tenant.profession ?? '',
        ]),
      },
      {
        key: 'rents',
        title: 'Loyers et échéances',
        permission: 'PAIEMENTS',
        headers: ['Locataire', 'Logement', 'Propriété', 'Période', 'Dû (FCFA)', 'Payé (FCFA)', 'Reste (FCFA)', 'Statut'],
        rows: rentRows,
      },
      {
        key: 'arrears',
        title: 'Impayés',
        permission: 'IMPAYES',
        headers: ['Locataire', 'Téléphone', 'Logement', 'Propriété', 'Échéance', 'Reste dû (FCFA)'],
        rows: arrearsRows,
      },
      {
        key: 'disbursements',
        title: 'Versements',
        permission: 'VERSEMENTS',
        headers: ['Propriétaire', 'Propriété', 'Période', 'Loyers encaissés (FCFA)', 'Taux (%)', 'Frais agence (FCFA)', 'Travaux (FCFA)', 'À verser (FCFA)', 'Statut', 'Date de versement'],
        rows: disbursementRows,
      },
      {
        key: 'works',
        title: 'Travaux',
        permission: 'TRAVAUX',
        headers: ['Propriété', 'Logement', 'Description', 'Date', 'Montant (FCFA)', 'Statut', 'Remise en état'],
        rows: workRows,
      },
      {
        key: 'statements',
        title: `Relevés propriétaires · ${monthLabel(`${year}-${String(month).padStart(2, '0')}`)}`,
        permission: 'PROPRIETAIRES',
        secondaryPermission: 'VERSEMENTS',
        headers: ['Propriétaire', 'Propriété', 'Période', 'Loyers encaissés (FCFA)', 'Taux agence (%)', 'Frais agence (FCFA)', 'Travaux (FCFA)', 'Net à verser (FCFA)'],
        rows: statementRows,
      },
    ];
  }, [state, daily, allowedPropertyIds, allowedBailIds]);

  const visibleDatasets = datasets.filter(
    (dataset) =>
      can(dataset.permission) &&
      (!dataset.secondaryPermission || can(dataset.secondaryPermission))
  );

  const filteredJournal = state.journal.filter((entry) => {
    const matchesUser = journalUser === 'TOUS' || String(entry.utilisateurId) === journalUser;
    const matchesDate = !journalDate || entry.dateHeure.slice(0, 10) === journalDate;
    const matchesAction =
      !journalAction || entry.action.toLocaleLowerCase('fr-FR').includes(journalAction.toLocaleLowerCase('fr-FR'));
    return matchesUser && matchesDate && matchesAction;
  });

  const exportExcel = (dataset: ExportDataset) => {
    try {
      const workbook = creerClasseurExcel(
        dataset.headers,
        dataset.rows,
        dataset.key
      );
      XLSX.writeFile(
        workbook,
        `preuvileo-${dataset.key}-${selectedDate}.xlsx`,
        { compression: true }
      );
      toast.success(`Export Excel local créé : ${dataset.title}.`);
    } catch (error) {
      console.error('Échec de création du classeur Excel :', error);
      toast.error('L’export Excel a échoué. Vérifiez le stockage local et réessayez.');
    }
  };

  const printDataset = (key: ExportKey) => {
    const dataset = datasets.find((item) => item.key === key);
    if (!dataset) return;
    setPrintSelection(key);
    document.body.dataset.reportPrint = key;
    window.setTimeout(() => {
      window.print();
      delete document.body.dataset.reportPrint;
      setPrintSelection(null);
    }, 80);
  };

  const downloadBackup = async () => {
    try {
      const contents = await creerSauvegarde();
      const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `preuvileo-sauvegarde-${state.config.dateReferenceSimulation}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success('Sauvegarde locale téléchargée.');
    } catch (error) {
      console.error('Échec de génération de la sauvegarde :', error);
      toast.error('La sauvegarde n’a pas pu être créée.');
    }
  };

  const restoreBackup = async (file?: File) => {
    if (!file) return;
    try {
      const contents = await file.text();
      const confirmed = await requestConfirmation({
        title: 'Confirmation solennelle',
        message: 'Cette opération remplacera immédiatement toutes les données et tous les paramètres actuels. Elle ne peut pas être annulée. Une trace sera inscrite au journal. Voulez-vous réellement restaurer cette sauvegarde ?',
        cancelLabel: 'Conserver les données actuelles',
        confirmLabel: 'Restaurer la sauvegarde',
      });
      if (!confirmed) return;
      const result = await restaurerSauvegarde(contents);
      if (!result.success) {
        toast.error(result.message ?? 'La restauration a échoué.');
        return;
      }
      toast.success('Sauvegarde restaurée ; tous les écrans ont été actualisés sans rechargement.');
    } catch (error) {
      console.error('Lecture du fichier de sauvegarde impossible :', error);
      toast.error('Impossible de lire ce fichier de sauvegarde.');
    } finally {
      if (restoreInput.current) restoreInput.current.value = '';
    }
  };

  const printDatasetContent = datasets.find((dataset) => dataset.key === printSelection);

  return (
    <div className="rentila-page space-y-5">
      <PageHeader
        title="Rapports & sauvegardes"
        subtitle="États de caisse, exports autorisés, relevés et journal local."
      />

      <Card>
        <CardHeader>
          <CardTitle>État journalier des encaissements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="flex flex-col gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300">
              Date du rapport
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <div className="flex gap-2">
              {can('PAIEMENTS') && (
                <>
                  <Button size="sm" variant="outline" iconLeft={<Printer size={15} />} onClick={() => printDataset('daily')}>
                    Imprimer fiche A4
                  </Button>
                  <Button size="sm" variant="outline" iconLeft={<FileSpreadsheet size={15} />} onClick={() => {
                    const dataset = datasets.find((item) => item.key === 'daily');
                    if (dataset) exportExcel(dataset);
                  }}>
                    Excel
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <MetricCard title="Total du jour" value={formatFCFA(daily.totalJour)} />
            <MetricCard title={`Cumul de ${monthLabel(selectedDate)}`} value={formatFCFA(daily.totalMois)} />
            <div className="flex min-h-[118px] items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              {daily.totalJour > 0 ? (
                <>
                  <div className="h-[96px] w-[96px] shrink-0" aria-label="Ventilation espèces et Mobile Money">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={[
                          { name: 'Espèces', value: daily.especes },
                          { name: 'Mobile Money', value: daily.mobileMoney },
                        ]} dataKey="value" innerRadius={27} outerRadius={42} stroke="none">
                          {DONUT_COLORS.map((color) => <Cell key={color} fill={color} />)}
                        </Pie>
                        <ChartTooltip formatter={(value) => formatFCFA(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1 text-[12px]">
                    <div className="font-semibold text-slate-800 dark:text-white">Modes de paiement</div>
                    <div className="tabular-nums text-[#0071D7]">Espèces · {formatFCFA(daily.especes)}</div>
                    <div className="tabular-nums text-[#FC5A0F]">Mobile Money · {formatFCFA(daily.mobileMoney)}</div>
                  </div>
                </>
              ) : (
                <p className="text-[13px] text-slate-500">Aucun encaissement à ventiler pour cette date.</p>
              )}
            </div>
          </div>

          {daily.encaissements.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead><tr className="border-b text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Payeur</th><th className="py-2 pr-3">Logement</th>
                  <th className="py-2 pr-3">Origine</th><th className="py-2 pr-3">Mode</th>
                  <th className="py-2 text-right">Montant</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {daily.encaissements.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 pr-3 font-medium">{entry.nom}</td>
                      <td className="py-2 pr-3">{entry.logement}</td>
                      <td className="py-2 pr-3">{entry.origine === 'VISITE' ? 'Frais de visite' : 'Loyer'}</td>
                      <td className="py-2 pr-3">{formatModePaiement(entry.mode)}</td>
                      <td className="py-2 text-right tabular-nums">{formatFCFA(entry.montant)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Aucun encaissement" description={`Aucun paiement ni frais de visite encaissé le ${formatDateFR(selectedDate)}.`} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Exports des listes et relevés</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {visibleDatasets.filter((dataset) => dataset.key !== 'daily').map((dataset) => (
            <div key={dataset.key} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              <div className="mb-3 text-[13px] font-semibold">{dataset.title}</div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" iconLeft={<Download size={14} />} onClick={() => exportExcel(dataset)}>
                  Excel
                </Button>
                <Button size="sm" variant="outline" iconLeft={<Printer size={14} />} onClick={() => printDataset(dataset.key)}>
                  PDF / Imprimer
                </Button>
              </div>
            </div>
          ))}
          {!visibleDatasets.length && (
            <div className="sm:col-span-2 xl:col-span-4">
              <EmptyState title="Aucun export autorisé" description="Votre rôle ne dispose d’aucun droit de lecture sur ces listes." />
            </div>
          )}
        </CardContent>
      </Card>

      {can('JOURNAL') && (
        <Card>
          <CardHeader><CardTitle>Journal des opérations</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <select aria-label="Filtrer par utilisateur" value={journalUser} onChange={(event) => setJournalUser(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] dark:border-slate-700 dark:bg-slate-900">
                <option value="TOUS">Tous les utilisateurs</option>
                {state.utilisateurs.map((user) => <option key={user.id} value={user.id}>{user.prenom} {user.nom}</option>)}
              </select>
              <input aria-label="Filtrer par date" type="date" value={journalDate} onChange={(event) => setJournalDate(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] dark:border-slate-700 dark:bg-slate-900" />
              <input aria-label="Filtrer par action" value={journalAction} onChange={(event) => setJournalAction(event.target.value)} placeholder="Filtrer par action…" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[12px] dark:border-slate-700 dark:bg-slate-900" />
            </div>
            {filteredJournal.length ? (
              <div className="max-h-[340px] overflow-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 bg-white dark:bg-slate-900"><tr className="border-b text-slate-500"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Utilisateur</th><th className="py-2 pr-3">Action</th><th className="py-2">Détails</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredJournal.map((entry) => <tr key={entry.id}><td className="py-2 pr-3 whitespace-nowrap">{new Date(entry.dateHeure).toLocaleString('fr-FR')}</td><td className="py-2 pr-3">{entry.utilisateurNom}</td><td className="py-2 pr-3">{entry.action}</td><td className="py-2">{entry.details}</td></tr>)}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState title="Aucune opération" description="Aucune entrée ne correspond à ces filtres." />}
          </CardContent>
        </Card>
      )}

      {can('SAUVEGARDES', 'MODIFICATION') && (
        <Card>
          <CardHeader><CardTitle>Sauvegarde et restauration locales</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="primary" iconLeft={<Save size={15} />} onClick={downloadBackup}>
              Télécharger une sauvegarde
            </Button>
            <Button size="sm" variant="outline" iconLeft={<RotateCcw size={15} />} onClick={() => restoreInput.current?.click()}>
              Restaurer une sauvegarde
            </Button>
            <input ref={restoreInput} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void restoreBackup(event.target.files?.[0])} />
            <p className="basis-full text-[12px] text-amber-700 dark:text-amber-400">
              Le fichier local contient les données de l’agence et les comptes de démonstration ; conservez-le dans un emplacement protégé.
            </p>
          </CardContent>
        </Card>
      )}

      {printDatasetContent && (
        <div id={`report-print-${printDatasetContent.key}`} data-print-root className="report-print-area report-print-active">
          <h1>{printDatasetContent.title}</h1>
          {printDatasetContent.key === 'daily' && (
            <div className="report-print-summary">
              <span>Date : {formatDateFR(selectedDate)}</span>
              <span>Total du jour : {formatFCFA(daily.totalJour)}</span>
              <span>Cumul du mois : {formatFCFA(daily.totalMois)}</span>
              <span>Espèces : {formatFCFA(daily.especes)} · Mobile Money : {formatFCFA(daily.mobileMoney)}</span>
            </div>
          )}
          <table>
            <thead><tr>{printDatasetContent.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>{printDatasetContent.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
};

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
      <div className="text-[12px] text-slate-500">{title}</div>
      <div className="mt-1 text-[18px] font-semibold tabular-nums">{value}</div>
    </div>
  );
}
