import type {
  Proprietaire,
  Mandat,
  Propriete,
  Logement,
  Locataire,
  Bail,
  Echeance,
  Paiement,
  Quittance,
  AffectationPaiement,
  AvanceLoyer,
  Caution,
  FraisEntree,
  Versement,
  Travaux,
  Utilisateur,
  Role,
  JournalOperation,
  ConfigurationApp,
  DossierImpaye,
  EtapeImpayeHistorique,
  ImportBatch,
  Candidat,
  EncaissementVisite,
  HostStatus,
  SettingsSnapshot,
} from '@/types';

export interface MoisCloture {
  mois: number;
  annee: number;
  dateCloture: string;
  utilisateurId: number;
  totauxFiges: { attendu: number; encaisse: number; reste: number };
}

export interface AppState {
  config: ConfigurationApp;
  settingsLoaded?: boolean;
  settings?: SettingsSnapshot;
  settingsLoading?: boolean;
  settingsError?: string | null;
  hostStatus?: HostStatus;
  currentUser: Utilisateur | null;
  isLocked: boolean;
  activeScreen: string;
  selectedPropertyId?: number;
  selectedTenantId?: number;
  selectedWorkId?: number;
  proprietaires: Proprietaire[];
  mandats: Mandat[];
  proprietes: Propriete[];
  logements: Logement[];
  locataires: Locataire[];
  baux: Bail[];
  echeances: Echeance[];
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  cautions: Caution[];
  fraisEntrees: FraisEntree[];
  versements: Versement[];
  travaux: Travaux[];
  moisClotures: MoisCloture[];
  utilisateurs: Utilisateur[];
  roles: Role[];
  journal: JournalOperation[];
  dossiersImpayes: DossierImpaye[];
  etapesImpayes: EtapeImpayeHistorique[];
  importBatches: ImportBatch[];
  candidats: Candidat[];
  encaissementsVisites: EncaissementVisite[];
}
