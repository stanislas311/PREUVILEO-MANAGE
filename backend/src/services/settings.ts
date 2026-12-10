import { z } from 'zod';
import type { DatabaseClient, DatabasePool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../http/errors.js';
import { audit, type AuthContext } from '../security/auth.js';

export const SETTINGS_SECTIONS = ['identity', 'receipts', 'rules', 'security', 'backup'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RECEIPT_MAX = 9_999_999;

export const IDENTITY_DEFAULTS = {
  nomAgence: 'RAMIA GROUP SARLU',
  activitesAgence:
    'Gestion Immobilière - Construction - Complexe Résidentiel\nTransport - Commerce Général',
  adresseAgence: 'SAMO (Bonoua) 200m du Commissariat sur la voie non bitumée',
  localite: 'Bonoua',
  ccAgence: '2303126 Z',
  rccmAgence: 'CI-GRDBSM-2023-B-6625',
  telephoneAgence: '+225 07 58 87 46 96',
  emailAgence: 'ramiagroup@gmail.com',
  logoFileName: null as string | null,
  logoMimeType: null as string | null,
  logoUpdatedAt: null as string | null,
};

export const RULES_DEFAULTS = {
  tauxGestionDefaut: 10,
  limitePaiementMensuel: 10,
  toleranceRetardJours: null as number | null,
  toleranceARConfirmer: true,
  penaliteRetardActive: false,
  penaliteTauxPourcent: null as number | null,
  penaliteBase: null as 'LOYER_DU' | 'RESTE_DU' | null,
  penalitePeriodicite: null as 'JOUR' | 'SEMAINE' | 'MOIS' | null,
  penaliteApplicationManuelle: null as boolean | null,
  seuilAccordTravauxFCFA: 0,
};

export const SECURITY_DEFAULTS = {
  dureeInactiviteMinutes: null as number | null,
  maxEchecsConnexion: 5,
  dureeBlocageMinutes: 15,
};

export const BACKUP_DEFAULTS = {
  autoEnabled: true,
  autoHeure: '20:00',
  destination: '',
  retention: 30,
};

const nullablePenaltyRate = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.number().min(0).max(100).nullable(),
);
const nullablePenaltyBase = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.enum(['LOYER_DU', 'RESTE_DU']).nullable(),
);
const nullablePenaltyPeriodicite = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.enum(['JOUR', 'SEMAINE', 'MOIS']).nullable(),
);
const nullablePenaltyManual = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.boolean().nullable(),
);
const nullablePositiveInt = (max: number) => z.preprocess(
  (value) => (value === '' || value === undefined || value === null || Number(value) === 0 ? null : value),
  z.coerce.number().int().min(1).max(max).nullable(),
);

export const IdentitySchema = z.object({
  nomAgence: z.string().trim().min(1, 'Le nom de l’agence est obligatoire.').max(160),
  activitesAgence: z.string().max(400).default(''),
  adresseAgence: z.string().trim().max(300).default(''),
  localite: z.string().trim().min(1, 'La ville est obligatoire.').max(120),
  ccAgence: z.string().trim().max(80).default(''),
  rccmAgence: z.string().trim().max(120).default(''),
  telephoneAgence: z
    .string()
    .trim()
    .max(40)
    .default('')
    .refine(
      (value) => value === '' || PHONE_PATTERN.test(value.replace(/[\s().-]/g, '')),
      'Téléphone au format international attendu (ex. +225 07 58 87 46 96).',
    ),
  emailAgence: z
    .string()
    .trim()
    .max(160)
    .default('')
    .refine(
      (value) => value === '' || EMAIL_PATTERN.test(value),
      'Adresse e-mail invalide.',
    ),
});

export const ReceiptsSchema = z.object({
  prochainNumeroQuittance: z.coerce
    .number()
    .int()
    .min(1, 'Le numéro doit être compris entre 0000001 et 9999999.')
    .max(RECEIPT_MAX, 'Le numéro doit être compris entre 0000001 et 9999999.'),
});

export const RulesSchema = z
  .object({
    tauxGestionDefaut: z.coerce.number().min(0).max(100),
    limitePaiementMensuel: z.coerce.number().int().min(1).max(28),
    toleranceRetardJours: nullablePositiveInt(3650),
    toleranceARConfirmer: z.boolean().optional().default(false),
    penaliteRetardActive: z.boolean(),
    penaliteTauxPourcent: nullablePenaltyRate,
    penaliteBase: nullablePenaltyBase,
    penalitePeriodicite: nullablePenaltyPeriodicite,
    penaliteApplicationManuelle: nullablePenaltyManual,
    seuilAccordTravauxFCFA: z.coerce.number().int().min(0),
  })
  .superRefine((value, ctx) => {
    if (!value.penaliteRetardActive) return;
    if (value.penaliteTauxPourcent === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['penaliteTauxPourcent'],
        message: 'Le taux de pénalité est requis lorsque la pénalité est active.',
      });
    }
    if (value.penaliteBase === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['penaliteBase'],
        message: 'La base de calcul est requise lorsque la pénalité est active.',
      });
    }
    if (value.penalitePeriodicite === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['penalitePeriodicite'],
        message: 'La périodicité est requise lorsque la pénalité est active.',
      });
    }
    if (value.penaliteApplicationManuelle === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['penaliteApplicationManuelle'],
        message: 'Le mode d’application est requis lorsque la pénalité est active.',
      });
    }
  });

export const SecuritySchema = z.object({
  dureeInactiviteMinutes: nullablePositiveInt(120),
  maxEchecsConnexion: z.coerce.number().int().min(3).max(10),
  dureeBlocageMinutes: z.coerce.number().int().min(1).max(120),
});

export const BackupSchema = z.object({
  autoEnabled: z.boolean(),
  autoHeure: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure attendue au format HH:MM.'),
  destination: z.string().trim().max(500).default(''),
  retention: z.coerce.number().int().min(1).max(365).default(30),
});

export type IdentitySettings = z.infer<typeof IdentitySchema> & {
  logoFileName: string | null;
  logoMimeType: string | null;
  logoUpdatedAt: string | null;
};
export type ReceiptsSettings = z.infer<typeof ReceiptsSchema>;
export type RulesSettings = z.infer<typeof RulesSchema>;
export type SecuritySettings = z.infer<typeof SecuritySchema>;
export type BackupSettings = z.infer<typeof BackupSchema>;

export interface SettingsConfig {
  identity: IdentitySettings;
  rules: RulesSettings;
  security: SecuritySettings;
  backup: BackupSettings;
}

export interface ReceiptStats {
  prochainNumeroQuittance: number;
  verrouille: boolean;
  dernierNumeroEmis: number | null;
  quittancesAnnulees: number;
  format: '7 chiffres';
}

export interface SettingsSnapshot {
  identity: IdentitySettings;
  receipts: ReceiptStats;
  rules: RulesSettings;
  security: SecuritySettings;
  backup?: BackupSettings;
  updatedAt?: string | null;
}

export interface AppearanceSettings {
  theme: 'light' | 'dark' | 'system';
  showWindowsTitleBar: boolean;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function numberOr(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function nullablePositiveNumber(value: unknown): number | null {
  const parsed = nullableNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function positiveNumberOr(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function nullableText<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function nullableBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function normalizePeriodicite(value: unknown): RulesSettings['penalitePeriodicite'] {
  if (value === 'MENSUELLE') return 'MOIS';
  if (value === 'UNIQUE') return null;
  return nullableText(value, ['JOUR', 'SEMAINE', 'MOIS'] as const);
}

export function normalizeSettings(raw: unknown): SettingsConfig {
  const source = record(raw);
  const identitySource = { ...source, ...record(source.identity) };
  const rulesSource = { ...source, ...record(source.rules) };
  const securitySource = { ...source, ...record(source.security) };
  const backupSource = { ...source, ...record(source.backup) };

  return {
    identity: {
      nomAgence: text(identitySource.nomAgence, IDENTITY_DEFAULTS.nomAgence),
      activitesAgence: text(identitySource.activitesAgence, IDENTITY_DEFAULTS.activitesAgence),
      adresseAgence: text(identitySource.adresseAgence, IDENTITY_DEFAULTS.adresseAgence),
      localite: text(identitySource.localite, IDENTITY_DEFAULTS.localite),
      ccAgence: text(identitySource.ccAgence, IDENTITY_DEFAULTS.ccAgence),
      rccmAgence: text(identitySource.rccmAgence, IDENTITY_DEFAULTS.rccmAgence),
      telephoneAgence: text(identitySource.telephoneAgence, IDENTITY_DEFAULTS.telephoneAgence),
      emailAgence: text(identitySource.emailAgence, IDENTITY_DEFAULTS.emailAgence),
      logoFileName: typeof identitySource.logoFileName === 'string' ? identitySource.logoFileName : null,
      logoMimeType: typeof identitySource.logoMimeType === 'string' ? identitySource.logoMimeType : null,
      logoUpdatedAt: typeof identitySource.logoUpdatedAt === 'string' ? identitySource.logoUpdatedAt : null,
    },
    rules: {
      tauxGestionDefaut: positiveNumberOr(
        rulesSource.tauxGestionDefaut,
        RULES_DEFAULTS.tauxGestionDefaut,
      ),
      limitePaiementMensuel: positiveNumberOr(
        rulesSource.limitePaiementMensuel,
        RULES_DEFAULTS.limitePaiementMensuel,
      ),
      toleranceRetardJours: nullablePositiveNumber(rulesSource.toleranceRetardJours),
      toleranceARConfirmer:
        typeof rulesSource.toleranceARConfirmer === 'boolean'
          ? rulesSource.toleranceARConfirmer
          : RULES_DEFAULTS.toleranceARConfirmer,
      penaliteRetardActive:
        typeof rulesSource.penaliteRetardActive === 'boolean'
          ? rulesSource.penaliteRetardActive
          : RULES_DEFAULTS.penaliteRetardActive,
      penaliteTauxPourcent: nullableNumber(rulesSource.penaliteTauxPourcent),
      penaliteBase: nullableText(rulesSource.penaliteBase, ['LOYER_DU', 'RESTE_DU'] as const),
      penalitePeriodicite: normalizePeriodicite(rulesSource.penalitePeriodicite),
      penaliteApplicationManuelle: nullableBoolean(rulesSource.penaliteApplicationManuelle),
      seuilAccordTravauxFCFA: numberOr(rulesSource.seuilAccordTravauxFCFA, RULES_DEFAULTS.seuilAccordTravauxFCFA),
    },
    security: {
      dureeInactiviteMinutes: nullablePositiveNumber(securitySource.dureeInactiviteMinutes),
      maxEchecsConnexion: positiveNumberOr(
        securitySource.maxEchecsConnexion,
        SECURITY_DEFAULTS.maxEchecsConnexion,
      ),
      dureeBlocageMinutes: positiveNumberOr(
        securitySource.dureeBlocageMinutes,
        SECURITY_DEFAULTS.dureeBlocageMinutes,
      ),
    },
    backup: {
      autoEnabled:
        typeof backupSource.autoEnabled === 'boolean' ? backupSource.autoEnabled : BACKUP_DEFAULTS.autoEnabled,
      autoHeure: text(backupSource.autoHeure, BACKUP_DEFAULTS.autoHeure),
      destination: text(backupSource.destination, BACKUP_DEFAULTS.destination),
      retention: Math.max(
        1,
        Math.min(
          365,
          Math.trunc(positiveNumberOr(backupSource.retention, BACKUP_DEFAULTS.retention)),
        ),
      ),
    },
  };
}

export function defaultSettingsConfig(): SettingsConfig {
  return normalizeSettings({});
}

export async function readSettingsConfig(
  queryable: DatabasePool | DatabaseClient,
): Promise<SettingsConfig> {
  const { rows } = await queryable.query<{ config: unknown }>(
    'SELECT config FROM app_settings WHERE singleton = TRUE',
  );
  return normalizeSettings(rows[0]?.config);
}

export async function readReceiptStats(
  queryable: DatabasePool | DatabaseClient,
): Promise<ReceiptStats> {
  const counter = await queryable.query<{ next_number: number }>(
    'SELECT next_number FROM receipt_counter WHERE singleton = TRUE',
  );
  const receipts = await queryable.query<{
    total: string;
    cancelled: string;
    last_number: string | null;
  }>(
    `SELECT COUNT(*)::text AS total,
            COUNT(*) FILTER (WHERE cancelled)::text AS cancelled,
            MAX(number)::text AS last_number
     FROM receipts`,
  );
  const row = receipts.rows[0];
  const total = Number(row?.total ?? 0);
  const lastNumber = row?.last_number === null || row?.last_number === undefined
    ? null
    : Number(row.last_number);
  return {
    prochainNumeroQuittance: counter.rows[0]?.next_number ?? 1,
    verrouille: total > 0,
    dernierNumeroEmis: lastNumber,
    quittancesAnnulees: Number(row?.cancelled ?? 0),
    format: '7 chiffres',
  };
}

export async function buildSettingsSnapshot(
  pool: DatabasePool,
): Promise<SettingsSnapshot> {
  const { rows } = await pool.query<{ config: unknown; updated_at: string }>(
    'SELECT config, updated_at FROM app_settings WHERE singleton = TRUE',
  );
  const settings = normalizeSettings(rows[0]?.config);
  return {
    identity: settings.identity,
    receipts: await readReceiptStats(pool),
    rules: settings.rules,
    security: settings.security,
    backup: settings.backup,
    updatedAt: rows[0]?.updated_at ?? null,
  };
}

export async function saveSettingsSection(
  pool: DatabasePool,
  section: Exclude<SettingsSection, 'receipts'>,
  payload: unknown,
  auth: AuthContext,
): Promise<SettingsSnapshot> {
  return withTransaction(pool, async (client) => {
    const current = await readSettingsConfig(client);
    const before = current[section];
    let next: SettingsConfig;
    if (section === 'identity') {
      const parsed = IdentitySchema.parse(payload);
      next = {
        ...current,
        identity: {
          ...parsed,
          logoFileName: current.identity.logoFileName,
          logoMimeType: current.identity.logoMimeType,
          logoUpdatedAt: current.identity.logoUpdatedAt,
        },
      };
    } else if (section === 'rules') {
      const parsed = RulesSchema.parse(payload);
      next = { ...current, rules: { ...parsed, toleranceARConfirmer: false } };
    } else if (section === 'security') {
      next = { ...current, security: SecuritySchema.parse(payload) };
    } else {
      next = { ...current, backup: BackupSchema.parse(payload) };
    }

    await writeSettingsConfig(client, next, auth.userId);
    await audit(
      client,
      auth.userId,
      [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier,
      'MODIFICATION',
      'app_settings',
      1,
      { section, before, after: next[section] },
    );
    return buildSettingsSnapshotFromClient(client);
  });
}

export async function saveReceiptNumber(
  pool: DatabasePool,
  payload: unknown,
  auth: AuthContext,
): Promise<SettingsSnapshot> {
  const parsed = ReceiptsSchema.parse(payload);
  return withTransaction(pool, async (client) => {
    const stats = await readReceiptStats(client);
    if (stats.verrouille) {
      throw new ApiError(
        409,
        'RECEIPTS_LOCKED',
        'Le numéro est géré automatiquement, sans doublon ni trou.',
      );
    }
    const before = stats.prochainNumeroQuittance;
    await client.query(
      `INSERT INTO receipt_counter (singleton, next_number) VALUES (TRUE, $1)
       ON CONFLICT (singleton) DO UPDATE SET next_number = EXCLUDED.next_number`,
      [parsed.prochainNumeroQuittance],
    );
    await audit(
      client,
      auth.userId,
      [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier,
      'MODIFICATION',
      'receipt_counter',
      1,
      { section: 'receipts', before: { prochainNumeroQuittance: before }, after: parsed },
    );
    return buildSettingsSnapshotFromClient(client);
  });
}

export interface LogoMetadata {
  fileName: string;
  mimeType: string;
  updatedAt: string;
}

export async function saveLogoMetadata(
  pool: DatabasePool,
  auth: AuthContext,
  logo: LogoMetadata | null,
): Promise<SettingsSnapshot> {
  return withTransaction(pool, async (client) => {
    const current = await readSettingsConfig(client);
    const before = {
      logoFileName: current.identity.logoFileName,
      logoMimeType: current.identity.logoMimeType,
      logoUpdatedAt: current.identity.logoUpdatedAt,
    };
    const next: SettingsConfig = {
      ...current,
      identity: {
        ...current.identity,
        logoFileName: logo?.fileName ?? null,
        logoMimeType: logo?.mimeType ?? null,
        logoUpdatedAt: logo?.updatedAt ?? null,
      },
    };
    await writeSettingsConfig(client, next, auth.userId);
    await audit(
      client,
      auth.userId,
      [auth.firstName, auth.name].filter(Boolean).join(' ') || auth.identifier,
      'MODIFICATION',
      'app_settings',
      1,
      {
        section: 'identity',
        before: { logo: before },
        after: { logo: next.identity },
      },
    );
    return buildSettingsSnapshotFromClient(client);
  });
}

async function buildSettingsSnapshotFromClient(
  client: DatabaseClient,
): Promise<SettingsSnapshot> {
  const { rows } = await client.query<{ config: unknown; updated_at: string }>(
    'SELECT config, updated_at FROM app_settings WHERE singleton = TRUE',
  );
  const settings = normalizeSettings(rows[0]?.config);
  return {
    identity: settings.identity,
    receipts: await readReceiptStats(client),
    rules: settings.rules,
    security: settings.security,
    backup: settings.backup,
    updatedAt: rows[0]?.updated_at ?? null,
  };
}

export async function writeSettingsConfig(
  queryable: DatabasePool | DatabaseClient,
  settings: SettingsConfig,
  userId: number | null,
): Promise<void> {
  await queryable.query(
    `INSERT INTO app_settings (singleton, config, updated_by)
     VALUES (TRUE, $1::jsonb, $2)
     ON CONFLICT (singleton) DO UPDATE
     SET config = EXCLUDED.config, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
    [JSON.stringify(settings), userId],
  );
}

export async function readAppearance(
  pool: DatabasePool,
  userId: number,
): Promise<AppearanceSettings> {
  const { rows } = await pool.query<{ theme: string; show_windows_title_bar: boolean }>(
    'SELECT theme, show_windows_title_bar FROM user_preferences WHERE user_id = $1',
    [userId],
  );
  const row = rows[0];
  return {
    theme: row?.theme === 'light' || row?.theme === 'dark' ? row.theme : 'system',
    showWindowsTitleBar: row?.show_windows_title_bar ?? true,
  };
}

export async function saveAppearance(
  pool: DatabasePool,
  userId: number,
  payload: unknown,
): Promise<AppearanceSettings> {
  const parsed = z.object({
    theme: z.enum(['light', 'dark', 'system']),
    showWindowsTitleBar: z.boolean().default(true),
  }).parse(payload);
  await pool.query(
    `INSERT INTO user_preferences (user_id, theme, show_windows_title_bar, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET theme = EXCLUDED.theme,
         show_windows_title_bar = EXCLUDED.show_windows_title_bar,
         updated_at = NOW()`,
    [userId, parsed.theme, parsed.showWindowsTitleBar],
  );
  return parsed;
}
