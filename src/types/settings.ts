export interface ConfigurationApp {
  nomAgence: string; // "RAMIA GROUP SARLU"
  localite: string;  // "Bonoua"
  activitesAgence: string;
  adresseAgence: string;
  ccAgence: string;
  rccmAgence: string;
  telephoneAgence: string;
  emailAgence: string;
  tauxGestionDefaut: number; // 10 %
  limitePaiementMensuel: number; // 10
  toleranceRetardMois: number | null; // À définir par la directrice
  toleranceRetardJours: number | null; // À définir par la directrice
  penaliteRetardActive: boolean; // false par défaut
  penaliteTauxPourcent: number; // ex: 5 %
  penalitePeriodicite: 'MENSUELLE' | 'UNIQUE';
  seuilAccordTravauxFCFA: number; // 0 FCFA par défaut : accord propriétaire systématiquement obligatoire
  prochainNumeroQuittance: number; // départ réglable (ex: 4522)
  dureeInactiviteMinutes: number | null; // À définir par la directrice
  maxEchecsConnexion: number; // 5 tentatives par défaut
  /** Apparence : clair, sombre, ou préférence système */
  theme: 'light' | 'dark' | 'system';
  showWindowsTitleBar: boolean; // toggle simulation desktop
  dateReferenceSimulation: string; // AAAA-MM-JJ pour tester les retards
}

export type AppThemeMode = ConfigurationApp['theme'];

export interface IdentitySettings {
  nomAgence: string;
  activitesAgence: string;
  adresseAgence: string;
  localite: string;
  ccAgence: string;
  rccmAgence: string;
  telephoneAgence: string;
  emailAgence: string;
  logoFileName?: string | null;
  logoMimeType?: string | null;
  logoUpdatedAt?: string | null;
}

export interface ReceiptsSettings {
  prochainNumeroQuittance: number;
  verrouille: boolean;
  dernierNumeroEmis: number | null;
  quittancesAnnulees: number;
  format: string;
}

export interface RulesSettings {
  tauxGestionDefaut: number;
  limitePaiementMensuel: number;
  toleranceRetardJours: number | null;
  toleranceARConfirmer: boolean;
  penaliteRetardActive: boolean;
  penaliteTauxPourcent: number | null;
  penaliteBase: 'LOYER_DU' | 'RESTE_DU' | null;
  penalitePeriodicite: 'JOUR' | 'SEMAINE' | 'MOIS' | null;
  penaliteApplicationManuelle: boolean | null;
  seuilAccordTravauxFCFA: number;
}

export interface SecuritySettings {
  dureeInactiviteMinutes: number | null;
  maxEchecsConnexion: number;
  dureeBlocageMinutes: number;
}

export interface BackupSettings {
  autoEnabled: boolean;
  autoHeure: string;
  destination: string;
  retention: number;
}

export interface SettingsSnapshot {
  identity: IdentitySettings;
  receipts: ReceiptsSettings;
  rules: RulesSettings;
  security: SecuritySettings;
  backup?: BackupSettings;
  updatedAt: string;
}

export interface AppearanceSettings {
  theme: AppThemeMode;
  showWindowsTitleBar: boolean;
}

export interface HostStatus {
  apiUrl: string;
  database: string;
  version: string;
  activeSessions: number;
  lastBackupAt: string | null;
}

export type BackupKind = 'MANUELLE' | 'AUTOMATIQUE' | 'SECURITE';

export interface BackupRecord {
  id: number;
  file_name: string;
  file_path: string;
  size_bytes: number;
  kind: BackupKind;
  status: 'OK' | 'ECHEC';
  includes_storage: boolean;
  created_by: number | null;
  created_at: string;
  error_message: string | null;
}

export type SettingsSectionPayload =
  | { section: 'identity'; data: IdentitySettings }
  | { section: 'receipts'; data: { prochainNumeroQuittance: number } }
  | { section: 'rules'; data: RulesSettings }
  | { section: 'security'; data: SecuritySettings }
  | { section: 'backup'; data: BackupSettings };
