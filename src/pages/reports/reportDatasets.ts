import { formatFCFA } from '@/utils/currency';
import { formatDateFR, estEnRetard } from '@/utils/dateUtils';
import { computeOwnerStatement } from '@/services/disbursementService';
import {
  calculerRecapitulatifJournalier,
  formatModePaiement,
  type ExcelColumnKind,
  type RapportExcelKpi,
} from '@/services/reportService';
import type { ReportSheetDataset } from '@/components/reports/ReportPrintSheet';
import type { AppState } from '@/store/useAppStore';

export type ExportKey =
  | 'daily'
  | 'owners'
  | 'tenants'
  | 'rents'
  | 'arrears'
  | 'disbursements'
  | 'works'
  | 'statements';

export interface ExportDataset extends ReportSheetDataset {
  key: ExportKey;
  permission: string;
  secondaryPermission?: string;
  excelKpis: RapportExcelKpi[];
}

export function monthLabel(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  );
}

type DailyRecap = ReturnType<typeof calculerRecapitulatifJournalier>;

interface BuildReportDatasetsParams {
  state: AppState;
  daily: DailyRecap;
  selectedDate: string;
  allowedPropertyIds: Set<number>;
  allowedBailIds: Set<number>;
}

export function buildReportDatasets({
  state,
  daily,
  selectedDate,
  allowedPropertyIds,
  allowedBailIds,
}: BuildReportDatasetsParams): ExportDataset[] {
  const refParts = state.config.dateReferenceSimulation.split('-').map(Number);
  const month = refParts[1] || 1;
  const year = refParts[0] || new Date().getFullYear();
  const owners = state.proprietaires.filter(
    (owner) =>
      !owner.archive &&
      state.proprietes.some(
        (property) =>
          property.proprietaireId === owner.id && allowedPropertyIds.has(property.id)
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
    return [
      [
        tenant ? `${tenant.prenom} ${tenant.nom}` : '',
        unit?.designation ?? '',
        property?.nom ?? '',
        `${String(echeance.mois).padStart(2, '0')}/${echeance.annee}`,
        echeance.montant,
        echeance.montantPaye,
        echeance.resteDu,
        echeance.statut,
      ],
    ];
  });
  const arrearsRows = state.echeances
    .filter((echeance) => estEnRetard(echeance, state.config.dateReferenceSimulation))
    .flatMap((echeance) => {
      const bail = state.baux.find((item) => item.id === echeance.bailId);
      if (!bail || !allowedBailIds.has(bail.id)) return [];
      const tenant = state.locataires.find((item) => item.id === bail.locataireId);
      const unit = state.logements.find((item) => item.id === bail.logementId);
      const property = unit && state.proprietes.find((item) => item.id === unit.proprieteId);
      return [
        [
          tenant ? `${tenant.prenom} ${tenant.nom}` : '',
          tenant?.telephone ?? '',
          unit?.designation ?? '',
          property?.nom ?? '',
          formatDateFR(echeance.dateLimite),
          echeance.resteDu,
        ],
      ];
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

  const refCompact = selectedDate.replace(/-/g, '');
  const currentMonthStr = monthLabel(`${year}-${String(month).padStart(2, '0')}`);
  const selectedMonthStr = monthLabel(selectedDate.slice(0, 7));

  const totalRentExpected = rentRows.reduce((s, r) => s + Number(r[4] || 0), 0);
  const totalRentPaid = rentRows.reduce((s, r) => s + Number(r[5] || 0), 0);
  const totalRentRemaining = rentRows.reduce((s, r) => s + Number(r[6] || 0), 0);
  const rentRecoveryRate =
    totalRentExpected > 0 ? Math.round((totalRentPaid / totalRentExpected) * 100) : 0;

  const totalArrears = arrearsRows.reduce((s, r) => s + Number(r[5] || 0), 0);
  const arrearsTenantsCount = new Set(arrearsRows.map((r) => String(r[0]))).size;

  const totalDisbLoyers = disbursementRows.reduce((s, r) => s + Number(r[3] || 0), 0);
  const totalDisbFrais = disbursementRows.reduce((s, r) => s + Number(r[5] || 0), 0);
  const totalDisbTravaux = disbursementRows.reduce((s, r) => s + Number(r[6] || 0), 0);
  const totalDisbNet = disbursementRows.reduce((s, r) => s + Number(r[7] || 0), 0);

  const totalWorksAmount = workRows.reduce((s, r) => s + Number(r[4] || 0), 0);
  const completedWorksCount = workRows.filter((r) => r[5] === 'TERMINE').length;
  const remiseEnEtatCount = workRows.filter((r) => r[6] === 'Oui').length;

  const totalStmtLoyers = statementRows.reduce((s, r) => s + Number(r[3] || 0), 0);
  const totalStmtFrais = statementRows.reduce((s, r) => s + Number(r[5] || 0), 0);
  const totalStmtTravaux = statementRows.reduce((s, r) => s + Number(r[6] || 0), 0);
  const totalStmtNet = statementRows.reduce((s, r) => s + Number(r[7] || 0), 0);

  const ownersRamiaCount = owners.filter((o) => o.estRamiaGroup).length;

  return [
    {
      key: 'daily',
      category: 'Trésorerie & Caisse',
      reference: `RPT-CAISSE-${refCompact}`,
      title: 'Fiche de caisse journalière · État journalier des encaissements',
      subtitle: `Journée du ${formatDateFR(selectedDate)} · Cumul mensuel de ${selectedMonthStr} · ${allowedPropertyIds.size} propriété(s) suivie(s)`,
      permission: 'PAIEMENTS',
      headers: ['Date', 'Payeur', 'Logement', 'Origine', 'Mode', 'Montant (FCFA)', 'Référence'],
      columnTypes: ['date', 'text', 'text', 'text', 'text', 'currency', 'text'] as ExcelColumnKind[],
      rows: dailyRows,
      signatureLabel: 'Visa Caisse & Direction',
      kpis: [
        {
          label: 'Total du jour',
          value: formatFCFA(daily.totalJour),
          helper: `${daily.encaissements.length} encaissement(s)`,
          tone: 'primary',
        },
        {
          label: `Cumul (${selectedMonthStr})`,
          value: formatFCFA(daily.totalMois),
          tone: 'default',
        },
        {
          label: 'Espèces (jour)',
          value: formatFCFA(daily.especes),
          tone: 'success',
        },
        {
          label: 'Mobile Money (jour)',
          value: formatFCFA(daily.mobileMoney),
          tone: 'warning',
        },
      ],
      excelKpis: [
        { label: 'Date du rapport', value: formatDateFR(selectedDate) },
        { label: 'Total du jour', value: daily.totalJour, isCurrency: true },
        { label: `Cumul du mois (${selectedMonthStr})`, value: daily.totalMois, isCurrency: true },
        { label: 'Espèces (jour)', value: daily.especes, isCurrency: true },
        { label: 'Mobile Money (jour)', value: daily.mobileMoney, isCurrency: true },
      ],
    },
    {
      key: 'owners',
      category: 'Répertoire Patrimoine',
      reference: `RPT-PROPS-${refCompact}`,
      title: 'Propriétaires',
      subtitle: `Liste des propriétaires bailleurs et mandats suivis au ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'PROPRIETAIRES',
      headers: ['Nom', 'Téléphone', 'Adresse', 'Patrimoine agence'],
      columnTypes: ['text', 'text', 'text', 'text'] as ExcelColumnKind[],
      rows: owners.map((owner) => [
        `${owner.prenom ?? ''} ${owner.nom}`.trim(),
        owner.telephone,
        owner.adresse ?? '',
        owner.estRamiaGroup ? 'Oui' : 'Non',
      ]),
      kpis: [
        { label: 'Total propriétaires', value: String(owners.length), tone: 'primary' },
        { label: 'Bailleurs tiers', value: String(owners.length - ownersRamiaCount) },
        { label: 'Patrimoine propre', value: String(ownersRamiaCount) },
        { label: 'Propriétés autorisées', value: String(allowedPropertyIds.size) },
      ],
      excelKpis: [
        { label: 'Total propriétaires', value: owners.length },
        { label: 'Bailleurs tiers', value: owners.length - ownersRamiaCount },
        { label: 'Patrimoine agence', value: ownersRamiaCount },
        { label: 'Propriétés autorisées', value: allowedPropertyIds.size },
      ],
    },
    {
      key: 'tenants',
      category: 'Gestion Locative',
      reference: `RPT-LOC-${refCompact}`,
      title: 'Locataires',
      subtitle: `Répertoire des locataires avec bail enregistré au ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'LOCATAIRES',
      headers: ['Nom', 'Téléphone', 'Identité', 'Profession'],
      columnTypes: ['text', 'text', 'text', 'text'] as ExcelColumnKind[],
      rows: activeTenants.map((tenant) => [
        `${tenant.prenom} ${tenant.nom}`,
        tenant.telephone,
        tenant.typeIdentite,
        tenant.profession ?? '',
      ]),
      kpis: [
        { label: 'Locataires suivis', value: String(activeTenants.length), tone: 'primary' },
        {
          label: 'CNI',
          value: String(activeTenants.filter((t) => t.typeIdentite === 'CNI').length),
        },
        {
          label: 'Passeport',
          value: String(activeTenants.filter((t) => t.typeIdentite === 'Passeport').length),
        },
        {
          label: 'Attestation',
          value: String(activeTenants.filter((t) => t.typeIdentite === 'Attestation').length),
        },
      ],
      excelKpis: [
        { label: 'Locataires suivis', value: activeTenants.length },
        { label: 'Pièces CNI', value: activeTenants.filter((t) => t.typeIdentite === 'CNI').length },
        { label: 'Passeports', value: activeTenants.filter((t) => t.typeIdentite === 'Passeport').length },
        { label: 'Attestations', value: activeTenants.filter((t) => t.typeIdentite === 'Attestation').length },
      ],
    },
    {
      key: 'rents',
      category: 'Suivi des Loyers',
      reference: `RPT-LOYERS-${refCompact}`,
      title: 'Loyers et échéances',
      subtitle: `Historique consolidé des échéances locatives · Référence ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'PAIEMENTS',
      headers: ['Locataire', 'Logement', 'Propriété', 'Période', 'Dû (FCFA)', 'Payé (FCFA)', 'Reste (FCFA)', 'Statut'],
      columnTypes: ['text', 'text', 'text', 'text', 'currency', 'currency', 'currency', 'status'] as ExcelColumnKind[],
      rows: rentRows,
      kpis: [
        { label: 'Total attendu', value: formatFCFA(totalRentExpected), tone: 'default' },
        { label: 'Total encaissé', value: formatFCFA(totalRentPaid), tone: 'success' },
        { label: 'Reste dû', value: formatFCFA(totalRentRemaining), tone: totalRentRemaining > 0 ? 'warning' : 'default' },
        { label: 'Recouvrement', value: `${rentRecoveryRate} %`, tone: 'primary' },
      ],
      excelKpis: [
        { label: 'Total attendu', value: totalRentExpected, isCurrency: true },
        { label: 'Total encaissé', value: totalRentPaid, isCurrency: true },
        { label: 'Reste dû', value: totalRentRemaining, isCurrency: true },
        { label: 'Taux de recouvrement', value: `${rentRecoveryRate} %` },
      ],
    },
    {
      key: 'arrears',
      category: 'Recouvrement & Contentieux',
      reference: `RPT-IMP-${refCompact}`,
      title: 'Impayés',
      subtitle: `Échéances échues non soldées à la date du ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'IMPAYES',
      headers: ['Locataire', 'Téléphone', 'Logement', 'Propriété', 'Échéance', 'Reste dû (FCFA)'],
      columnTypes: ['text', 'text', 'text', 'text', 'date', 'currency'] as ExcelColumnKind[],
      rows: arrearsRows,
      signatureLabel: 'Visa Recouvrement & Direction',
      kpis: [
        { label: 'Échéances en retard', value: String(arrearsRows.length), tone: arrearsRows.length > 0 ? 'danger' : 'success' },
        { label: 'Total impayés', value: formatFCFA(totalArrears), tone: totalArrears > 0 ? 'danger' : 'success' },
        { label: 'Locataires concernés', value: String(arrearsTenantsCount), tone: 'warning' },
      ],
      excelKpis: [
        { label: 'Échéances en retard', value: arrearsRows.length },
        { label: 'Total impayés', value: totalArrears, isCurrency: true },
        { label: 'Locataires concernés', value: arrearsTenantsCount },
      ],
    },
    {
      key: 'disbursements',
      category: 'Comptabilité Bailleurs',
      reference: `RPT-VERS-${refCompact}`,
      title: 'Versements',
      subtitle: `Synthèse des reversements aux propriétaires · Situation au ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'VERSEMENTS',
      headers: ['Propriétaire', 'Propriété', 'Période', 'Loyers encaissés (FCFA)', 'Taux (%)', 'Frais agence (FCFA)', 'Travaux (FCFA)', 'À verser (FCFA)', 'Statut', 'Date de versement'],
      columnTypes: ['text', 'text', 'text', 'currency', 'percent', 'currency', 'currency', 'currency', 'status', 'date'] as ExcelColumnKind[],
      rows: disbursementRows,
      signatureLabel: 'Visa Comptabilité & Direction',
      kpis: [
        { label: 'Loyers encaissés', value: formatFCFA(totalDisbLoyers), tone: 'default' },
        { label: 'Frais d’agence', value: formatFCFA(totalDisbFrais), tone: 'primary' },
        { label: 'Travaux déduits', value: formatFCFA(totalDisbTravaux), tone: 'warning' },
        { label: 'Net à verser', value: formatFCFA(totalDisbNet), tone: 'success' },
      ],
      excelKpis: [
        { label: 'Loyers encaissés', value: totalDisbLoyers, isCurrency: true },
        { label: 'Frais d’agence', value: totalDisbFrais, isCurrency: true },
        { label: 'Travaux déduits', value: totalDisbTravaux, isCurrency: true },
        { label: 'Net à verser', value: totalDisbNet, isCurrency: true },
      ],
    },
    {
      key: 'works',
      category: 'Entretien & Interventions',
      reference: `RPT-TRAV-${refCompact}`,
      title: 'Travaux',
      subtitle: `Journal des ordres de travaux et remises en état · Référence ${formatDateFR(state.config.dateReferenceSimulation)}`,
      permission: 'TRAVAUX',
      headers: ['Propriété', 'Logement', 'Description', 'Date', 'Montant (FCFA)', 'Statut', 'Remise en état'],
      columnTypes: ['text', 'text', 'text', 'date', 'currency', 'status', 'text'] as ExcelColumnKind[],
      rows: workRows,
      kpis: [
        { label: 'Interventions', value: String(workRows.length), tone: 'primary' },
        { label: 'Montant total', value: formatFCFA(totalWorksAmount), tone: 'default' },
        { label: 'Terminés', value: String(completedWorksCount), tone: 'success' },
        { label: 'Remise en état', value: String(remiseEnEtatCount), tone: 'warning' },
      ],
      excelKpis: [
        { label: 'Interventions', value: workRows.length },
        { label: 'Montant total', value: totalWorksAmount, isCurrency: true },
        { label: 'Travaux terminés', value: completedWorksCount },
        { label: 'Remises en état', value: remiseEnEtatCount },
      ],
    },
    {
      key: 'statements',
      category: 'Relevés de Gestion',
      reference: `RPT-REL-${year}${String(month).padStart(2, '0')}`,
      title: `Relevés propriétaires · ${currentMonthStr}`,
      subtitle: `Décompte mensuel par propriété pour le mois de ${currentMonthStr}`,
      permission: 'PROPRIETAIRES',
      secondaryPermission: 'VERSEMENTS',
      headers: ['Propriétaire', 'Propriété', 'Période', 'Loyers encaissés (FCFA)', 'Taux agence (%)', 'Frais agence (FCFA)', 'Travaux (FCFA)', 'Net à verser (FCFA)'],
      columnTypes: ['text', 'text', 'text', 'currency', 'percent', 'currency', 'currency', 'currency'] as ExcelColumnKind[],
      rows: statementRows,
      signatureLabel: 'Visa Direction Générale',
      kpis: [
        { label: 'Loyers encaissés', value: formatFCFA(totalStmtLoyers), tone: 'default' },
        { label: 'Frais d’agence', value: formatFCFA(totalStmtFrais), tone: 'primary' },
        { label: 'Travaux déduits', value: formatFCFA(totalStmtTravaux), tone: 'warning' },
        { label: 'Net à verser', value: formatFCFA(totalStmtNet), tone: 'success' },
      ],
      excelKpis: [
        { label: 'Loyers encaissés', value: totalStmtLoyers, isCurrency: true },
        { label: 'Frais d’agence', value: totalStmtFrais, isCurrency: true },
        { label: 'Travaux déduits', value: totalStmtTravaux, isCurrency: true },
        { label: 'Net à verser', value: totalStmtNet, isCurrency: true },
      ],
    },
  ];
}
