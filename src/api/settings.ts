import type {
  AppearanceSettings,
  BackupRecord,
  BackupSettings,
  ConfigurationApp,
  HostStatus,
  IdentitySettings,
  ReceiptsSettings,
  RulesSettings,
  SecuritySettings,
  SettingsSnapshot,
} from '@/types';
import { DEFAULT_CONFIG, normalizeTheme } from '@/config/appConfig';
import {
  ApiClientError,
  apiDownload,
  apiRequest,
  getApiBaseUrl,
  getApiSessionToken,
} from './client';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function number(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function nullablePositiveNumber(value: unknown): number | null {
  const parsed = nullableNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function positiveNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function nullableText<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function payloadData(payload: unknown): unknown {
  if (!isRecord(payload)) throw new Error('Réponse API invalide.');
  return payload.data;
}

export function decodeConfiguration(value: unknown): ConfigurationApp {
  const source = isRecord(value) ? value : {};
  return {
    nomAgence: text(source.nomAgence, DEFAULT_CONFIG.nomAgence),
    localite: text(source.localite, DEFAULT_CONFIG.localite),
    activitesAgence: text(source.activitesAgence, DEFAULT_CONFIG.activitesAgence),
    adresseAgence: text(source.adresseAgence, DEFAULT_CONFIG.adresseAgence),
    ccAgence: text(source.ccAgence, DEFAULT_CONFIG.ccAgence),
    rccmAgence: text(source.rccmAgence, DEFAULT_CONFIG.rccmAgence),
    telephoneAgence: text(source.telephoneAgence, DEFAULT_CONFIG.telephoneAgence),
    emailAgence: text(source.emailAgence, DEFAULT_CONFIG.emailAgence),
    tauxGestionDefaut: number(source.tauxGestionDefaut, DEFAULT_CONFIG.tauxGestionDefaut),
    limitePaiementMensuel: number(source.limitePaiementMensuel, DEFAULT_CONFIG.limitePaiementMensuel),
    toleranceRetardMois: nullablePositiveNumber(source.toleranceRetardMois),
    toleranceRetardJours: nullablePositiveNumber(source.toleranceRetardJours),
    penaliteRetardActive: boolean(source.penaliteRetardActive, DEFAULT_CONFIG.penaliteRetardActive),
    penaliteTauxPourcent: number(source.penaliteTauxPourcent, DEFAULT_CONFIG.penaliteTauxPourcent),
    penalitePeriodicite: source.penalitePeriodicite === 'UNIQUE' ? 'UNIQUE' : 'MENSUELLE',
    seuilAccordTravauxFCFA: number(source.seuilAccordTravauxFCFA, DEFAULT_CONFIG.seuilAccordTravauxFCFA),
    prochainNumeroQuittance: number(source.prochainNumeroQuittance, DEFAULT_CONFIG.prochainNumeroQuittance),
    dureeInactiviteMinutes: nullablePositiveNumber(source.dureeInactiviteMinutes),
    maxEchecsConnexion: positiveNumber(source.maxEchecsConnexion, DEFAULT_CONFIG.maxEchecsConnexion),
    theme: normalizeTheme(typeof source.theme === 'string' ? source.theme : undefined),
    showWindowsTitleBar: boolean(source.showWindowsTitleBar, DEFAULT_CONFIG.showWindowsTitleBar),
    dateReferenceSimulation: text(source.dateReferenceSimulation, DEFAULT_CONFIG.dateReferenceSimulation),
  };
}

function decodeIdentity(value: unknown): IdentitySettings {
  const source = isRecord(value) ? value : {};
  return {
    nomAgence: text(source.nomAgence, DEFAULT_CONFIG.nomAgence),
    activitesAgence: text(source.activitesAgence, DEFAULT_CONFIG.activitesAgence),
    adresseAgence: text(source.adresseAgence, DEFAULT_CONFIG.adresseAgence),
    localite: text(source.localite, DEFAULT_CONFIG.localite),
    ccAgence: text(source.ccAgence, DEFAULT_CONFIG.ccAgence),
    rccmAgence: text(source.rccmAgence, DEFAULT_CONFIG.rccmAgence),
    telephoneAgence: text(source.telephoneAgence, DEFAULT_CONFIG.telephoneAgence),
    emailAgence: text(source.emailAgence, DEFAULT_CONFIG.emailAgence),
    logoFileName: typeof source.logoFileName === 'string' ? source.logoFileName : null,
    logoMimeType: typeof source.logoMimeType === 'string' ? source.logoMimeType : null,
    logoUpdatedAt: typeof source.logoUpdatedAt === 'string' ? source.logoUpdatedAt : null,
  };
}

function decodeReceipts(value: unknown): ReceiptsSettings {
  const source = isRecord(value) ? value : {};
  return {
    prochainNumeroQuittance: number(source.prochainNumeroQuittance, DEFAULT_CONFIG.prochainNumeroQuittance),
    verrouille: boolean(source.verrouille, false),
    dernierNumeroEmis: nullableNumber(source.dernierNumeroEmis),
    quittancesAnnulees: number(source.quittancesAnnulees, 0),
    format: text(source.format, '7 chiffres'),
  };
}

function decodeRules(value: unknown): RulesSettings {
  const source = isRecord(value) ? value : {};
  return {
    tauxGestionDefaut: number(source.tauxGestionDefaut, DEFAULT_CONFIG.tauxGestionDefaut),
    limitePaiementMensuel: number(source.limitePaiementMensuel, DEFAULT_CONFIG.limitePaiementMensuel),
    toleranceRetardJours: nullablePositiveNumber(source.toleranceRetardJours),
    toleranceARConfirmer: boolean(source.toleranceARConfirmer, true),
    penaliteRetardActive: boolean(source.penaliteRetardActive, false),
    penaliteTauxPourcent: nullableNumber(source.penaliteTauxPourcent),
    penaliteBase: nullableText(source.penaliteBase, ['LOYER_DU', 'RESTE_DU'] as const),
    penalitePeriodicite: nullableText(source.penalitePeriodicite, ['JOUR', 'SEMAINE', 'MOIS'] as const),
    penaliteApplicationManuelle:
      typeof source.penaliteApplicationManuelle === 'boolean'
        ? source.penaliteApplicationManuelle
        : null,
    seuilAccordTravauxFCFA: number(source.seuilAccordTravauxFCFA, DEFAULT_CONFIG.seuilAccordTravauxFCFA),
  };
}

function decodeSecurity(value: unknown): SecuritySettings {
  const source = isRecord(value) ? value : {};
  return {
    dureeInactiviteMinutes: nullablePositiveNumber(source.dureeInactiviteMinutes),
    maxEchecsConnexion: positiveNumber(source.maxEchecsConnexion, DEFAULT_CONFIG.maxEchecsConnexion),
    dureeBlocageMinutes: positiveNumber(source.dureeBlocageMinutes, 15),
  };
}

function decodeBackup(value: unknown): BackupSettings {
  const source = isRecord(value) ? value : {};
  return {
    autoEnabled: boolean(source.autoEnabled, true),
    autoHeure: text(source.autoHeure, '20:00'),
    destination: text(source.destination, ''),
    retention: Math.max(1, Math.min(365, Math.trunc(positiveNumber(source.retention, 30)))),
  };
}

export function decodeSettingsSnapshot(value: unknown): SettingsSnapshot {
  const source = isRecord(value) ? value : {};
  return {
    identity: decodeIdentity(source.identity),
    receipts: decodeReceipts(source.receipts),
    rules: decodeRules(source.rules),
    security: decodeSecurity(source.security),
    backup: isRecord(source.backup) ? decodeBackup(source.backup) : undefined,
    updatedAt: text(source.updatedAt, new Date().toISOString()),
  };
}

export function snapshotVersConfiguration(
  snapshot: SettingsSnapshot,
  theme: ConfigurationApp['theme'],
  showWindowsTitleBar = DEFAULT_CONFIG.showWindowsTitleBar,
): ConfigurationApp {
  return {
    nomAgence: snapshot.identity.nomAgence,
    localite: snapshot.identity.localite,
    activitesAgence: snapshot.identity.activitesAgence,
    adresseAgence: snapshot.identity.adresseAgence,
    ccAgence: snapshot.identity.ccAgence,
    rccmAgence: snapshot.identity.rccmAgence,
    telephoneAgence: snapshot.identity.telephoneAgence,
    emailAgence: snapshot.identity.emailAgence,
    tauxGestionDefaut: snapshot.rules.tauxGestionDefaut,
    limitePaiementMensuel: snapshot.rules.limitePaiementMensuel,
    toleranceRetardMois:
      snapshot.rules.toleranceRetardJours === null
        ? null
        : Math.round(snapshot.rules.toleranceRetardJours / 30),
    toleranceRetardJours: snapshot.rules.toleranceRetardJours,
    penaliteRetardActive: snapshot.rules.penaliteRetardActive,
    penaliteTauxPourcent: snapshot.rules.penaliteTauxPourcent ?? 0,
    penalitePeriodicite: snapshot.rules.penalitePeriodicite === 'MOIS' ? 'MENSUELLE' : 'UNIQUE',
    seuilAccordTravauxFCFA: snapshot.rules.seuilAccordTravauxFCFA,
    prochainNumeroQuittance: snapshot.receipts.prochainNumeroQuittance,
    dureeInactiviteMinutes: snapshot.security.dureeInactiviteMinutes,
    maxEchecsConnexion: snapshot.security.maxEchecsConnexion,
    theme: normalizeTheme(theme),
    showWindowsTitleBar,
    dateReferenceSimulation: DEFAULT_CONFIG.dateReferenceSimulation,
  };
}

function decodeAppearance(value: unknown): AppearanceSettings {
  const source = isRecord(value) ? value : {};
  return {
    theme: normalizeTheme(typeof source.theme === 'string' ? source.theme : undefined),
    showWindowsTitleBar: boolean(source.showWindowsTitleBar, DEFAULT_CONFIG.showWindowsTitleBar),
  };
}

function decodeHostStatus(value: unknown): HostStatus {
  const source = isRecord(value) ? value : {};
  return {
    apiUrl: text(source.apiUrl, ''),
    database: text(source.database, 'indisponible'),
    version: text(source.version, '1.0.0'),
    activeSessions: number(source.activeSessions, 0),
    lastBackupAt: typeof source.lastBackupAt === 'string' ? source.lastBackupAt : null,
  };
}

function decodeBackupRecord(value: unknown): BackupRecord {
  const source = isRecord(value) ? value : {};
  return {
    id: number(source.id, 0),
    file_name: text(source.file_name, ''),
    file_path: text(source.file_path, ''),
    size_bytes: number(source.size_bytes, 0),
    kind: source.kind === 'AUTOMATIQUE' || source.kind === 'SECURITE' ? source.kind : 'MANUELLE',
    status: source.status === 'ECHEC' ? 'ECHEC' : 'OK',
    includes_storage: boolean(source.includes_storage, false),
    created_by: typeof source.created_by === 'number' ? source.created_by : null,
    created_at: text(source.created_at, new Date().toISOString()),
    error_message: typeof source.error_message === 'string' ? source.error_message : null,
  };
}

export async function chargerSettingsSnapshotApi(): Promise<SettingsSnapshot> {
  const snapshot = await apiRequest('/settings', (payload) => decodeSettingsSnapshot(payloadData(payload)));
  if (!snapshot) throw new Error('Réponse des paramètres vide.');
  return snapshot;
}

export async function enregistrerSectionApi(
  section: 'identity' | 'receipts' | 'rules' | 'security' | 'backup',
  data: unknown,
): Promise<SettingsSnapshot> {
  const snapshot = await apiRequest(
    `/settings/${section}`,
    (payload) => decodeSettingsSnapshot(payloadData(payload)),
    { method: 'PUT', body: JSON.stringify({ data }) },
  );
  if (!snapshot) throw new Error('Réponse de sauvegarde vide.');
  return snapshot;
}

export async function chargerApparenceApi(): Promise<AppearanceSettings> {
  const appearance = await apiRequest('/settings/appearance', (payload) => decodeAppearance(payloadData(payload)));
  return appearance ?? { theme: 'system', showWindowsTitleBar: DEFAULT_CONFIG.showWindowsTitleBar };
}

export async function sauvegarderApparenceApi(appearance: AppearanceSettings): Promise<AppearanceSettings> {
  const saved = await apiRequest(
    '/settings/appearance',
    (payload) => decodeAppearance(payloadData(payload)),
    { method: 'PUT', body: JSON.stringify(appearance) },
  );
  return saved ?? appearance;
}

export async function chargerPosteHoteApi(): Promise<HostStatus> {
  const status = await apiRequest('/settings/host', (payload) => decodeHostStatus(payloadData(payload)));
  if (!status) throw new Error('Réponse de l’état du poste vide.');
  return status;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}

export async function televerserLogoApi(file: File): Promise<SettingsSnapshot> {
  const dataUrl = await readFileAsDataUrl(file);
  const snapshot = await apiRequest(
    '/settings/logo',
    (payload) => decodeSettingsSnapshot(payloadData(payload)),
    { method: 'POST', body: JSON.stringify({ fileName: file.name, mimeType: file.type, dataUrl }) },
  );
  if (!snapshot) throw new Error('Réponse vide après envoi du logo.');
  return snapshot;
}

export async function supprimerLogoApi(): Promise<SettingsSnapshot> {
  const snapshot = await apiRequest(
    '/settings/logo',
    (payload) => decodeSettingsSnapshot(payloadData(payload)),
    { method: 'DELETE' },
  );
  if (!snapshot) throw new Error('Réponse vide après suppression du logo.');
  return snapshot;
}

export async function listerSauvegardesApi(): Promise<BackupRecord[]> {
  const backups = await apiRequest('/backups', (payload) => {
    const data = payloadData(payload);
    if (!Array.isArray(data)) throw new Error('Liste des sauvegardes invalide.');
    return data.map(decodeBackupRecord);
  });
  return backups ?? [];
}

export async function creerSauvegardeApi(): Promise<BackupRecord> {
  const backup = await apiRequest(
    '/backups',
    (payload) => decodeBackupRecord(payloadData(payload)),
    { method: 'POST' },
  );
  if (!backup) throw new Error('Réponse de sauvegarde vide.');
  return backup;
}

export async function telechargerSauvegardeApi(backup: BackupRecord): Promise<void> {
  const blob = await apiDownload(`/backups/${backup.id}/download`);
  if (typeof window === 'undefined') return;
  const url = window.URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = backup.file_name || `preuvileo-backup-${backup.id}.tar.gz`;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function restaurerSauvegardeApi(id: number, password: string): Promise<{ safetyBackupId: number }> {
  const result = await apiRequest(
    `/backups/${id}/restore`,
    (payload) => {
      const data = payloadData(payload);
      if (!isRecord(data)) throw new Error('Réponse de restauration invalide.');
      return { safetyBackupId: number(data.safetyBackupId, 0) };
    },
    { method: 'POST', body: JSON.stringify({ password, confirmation: 'RESTAURER' }) },
  );
  return result ?? { safetyBackupId: 0 };
}

export async function restaurerSauvegardeDepuisFichierApi(
  file: File,
  password: string,
  onProgress?: (percent: number) => void,
): Promise<{ safetyBackupId: number }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error('Connexion au service impossible. Contactez l’administrateur.');

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('fichier', file, file.name);
    formData.append('password', password);
    formData.append('confirmation', 'RESTAURER');

    const request = new XMLHttpRequest();
    request.open('POST', `${baseUrl}/backups/restore-upload`);
    const token = getApiSessionToken();
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    request.onerror = () => {
      reject(new Error('L’envoi de la sauvegarde a échoué. Vérifiez la connexion.'));
    };
    request.onload = () => {
      let payload: unknown = null;
      try {
        payload = request.responseText ? JSON.parse(request.responseText) : null;
      } catch {
        payload = null;
      }

      if (request.status >= 200 && request.status < 300) {
        const data = isRecord(payload) && isRecord(payload.data) ? payload.data : {};
        resolve({ safetyBackupId: number(data.safetyBackupId, 0) });
        return;
      }

      const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
      reject(new ApiClientError(
        request.status,
        typeof error.code === 'string' ? error.code : 'UPLOAD_FAILED',
        typeof error.message === 'string'
          ? error.message
          : 'La restauration depuis ce fichier a échoué.',
      ));
    };
    request.send(formData);
  });
}

export async function supprimerSauvegardeApi(id: number): Promise<void> {
  await apiRequest(`/backups/${id}`, () => undefined, { method: 'DELETE' });
}

export async function testerDossierSauvegardeApi(path: string): Promise<string> {
  const result = await apiRequest(
    '/backups/test-directory',
    (payload) => {
      const data = payloadData(payload);
      if (!isRecord(data) || typeof data.path !== 'string') throw new Error('Réponse invalide.');
      return data.path;
    },
    { method: 'POST', body: JSON.stringify({ path }) },
  );
  return result ?? path;
}
