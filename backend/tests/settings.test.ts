import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../src/http/errors.js';
import {
  assertRestoreAllowed,
  parseDatabaseTarget,
  resolveBackupDirectory,
} from '../src/services/backup.js';
import {
  BackupSchema,
  IdentitySchema,
  RulesSchema,
  SecuritySchema,
  defaultSettingsConfig,
  normalizeSettings,
} from '../src/services/settings.js';

const createdDirectories: string[] = [];

afterEach(async () => {
  while (createdDirectories.length > 0) {
    await rm(createdDirectories.pop()!, { recursive: true, force: true });
  }
});

describe('settings defaults', () => {
  it('exposes the agency identity defaults', () => {
    const settings = defaultSettingsConfig();
    expect(settings.identity.nomAgence).toBe('RAMIA GROUP SARLU');
    expect(settings.identity.localite).toBe('Bonoua');
    expect(settings.identity.activitesAgence.split('\n')).toHaveLength(2);
    expect(settings.identity.logoFileName).toBeNull();
  });

  it('keeps the late-penalty configuration empty until explicitly enabled', () => {
    const rules = defaultSettingsConfig().rules;
    expect(rules.penaliteRetardActive).toBe(false);
    expect(rules.penaliteTauxPourcent).toBeNull();
    expect(rules.penaliteBase).toBeNull();
    expect(rules.penalitePeriodicite).toBeNull();
    expect(rules.penaliteApplicationManuelle).toBeNull();
    expect(rules.toleranceARConfirmer).toBe(true);
  });

  it('applies the security and backup defaults', () => {
    const settings = defaultSettingsConfig();
    expect(settings.security).toEqual({
      dureeInactiviteMinutes: null,
      maxEchecsConnexion: 5,
      dureeBlocageMinutes: 15,
    });
    expect(settings.backup).toEqual({
      autoEnabled: true,
      autoHeure: '20:00',
      destination: '',
      retention: 30,
    });
  });

  it('reads legacy flat keys and lets nested sections win', () => {
    const legacy = normalizeSettings({ nomAgence: 'Ancienne agence', maxEchecsConnexion: 7 });
    expect(legacy.identity.nomAgence).toBe('Ancienne agence');
    expect(legacy.security.maxEchecsConnexion).toBe(7);

    const nested = normalizeSettings({
      nomAgence: 'Plat',
      identity: { nomAgence: 'Imbriqué' },
    });
    expect(nested.identity.nomAgence).toBe('Imbriqué');
  });
});

describe('settings validation', () => {
  it('requires the agency name and city', () => {
    expect(IdentitySchema.safeParse({ nomAgence: 'Agence', localite: 'Bonoua' }).success).toBe(true);
    expect(IdentitySchema.safeParse({ nomAgence: '', localite: 'Bonoua' }).success).toBe(false);
    expect(IdentitySchema.safeParse({ nomAgence: 'Agence', localite: '' }).success).toBe(false);
  });

  it('rejects malformed phone numbers and emails', () => {
    const base = { nomAgence: 'Agence', localite: 'Bonoua' };
    expect(IdentitySchema.safeParse({ ...base, telephoneAgence: '+225 07 58 87 46 96' }).success).toBe(true);
    expect(IdentitySchema.safeParse({ ...base, telephoneAgence: 'abc' }).success).toBe(false);
    expect(IdentitySchema.safeParse({ ...base, emailAgence: 'contact@example.com' }).success).toBe(true);
    expect(IdentitySchema.safeParse({ ...base, emailAgence: 'invalide' }).success).toBe(false);
  });

  it('requires penalty details only when the penalty is active', () => {
    const base = {
      tauxGestionDefaut: 10,
      limitePaiementMensuel: 10,
      toleranceRetardJours: 90,
      seuilAccordTravauxFCFA: 0,
      penaliteBase: null,
      penalitePeriodicite: null,
      penaliteApplicationManuelle: null,
      penaliteTauxPourcent: null,
    };
    expect(RulesSchema.safeParse({ ...base, penaliteRetardActive: false }).success).toBe(true);
    expect(RulesSchema.safeParse({ ...base, penaliteRetardActive: true }).success).toBe(false);
    expect(RulesSchema.safeParse({
      ...base,
      penaliteRetardActive: true,
      penaliteTauxPourcent: 5,
      penaliteBase: 'LOYER_DU',
      penalitePeriodicite: 'MOIS',
      penaliteApplicationManuelle: true,
    }).success).toBe(true);
  });

  it('bounds security and backup values', () => {
    expect(SecuritySchema.safeParse({
      dureeInactiviteMinutes: 15,
      maxEchecsConnexion: 5,
      dureeBlocageMinutes: 15,
    }).success).toBe(true);
    expect(SecuritySchema.safeParse({
      dureeInactiviteMinutes: 0,
      maxEchecsConnexion: 2,
      dureeBlocageMinutes: 500,
    }).success).toBe(false);
    expect(BackupSchema.safeParse({ autoEnabled: true, autoHeure: '20:00', destination: '' }).success).toBe(true);
    expect(BackupSchema.safeParse({ autoEnabled: true, autoHeure: '25:00', destination: '' }).success).toBe(false);
    expect(BackupSchema.parse({ autoEnabled: true, autoHeure: '20:00', destination: '' }).retention).toBe(30);
    expect(BackupSchema.safeParse({ autoEnabled: true, autoHeure: '20:00', destination: '', retention: 0 }).success).toBe(false);
    expect(BackupSchema.safeParse({ autoEnabled: true, autoHeure: '20:00', destination: '', retention: 366 }).success).toBe(false);
    expect(BackupSchema.parse({ autoEnabled: true, autoHeure: '20:00', destination: '', retention: '12' }).retention).toBe(12);
  });
});

describe('backup safety', () => {
  it('parses database credentials and decodes the password', () => {
    const target = parseDatabaseTarget('postgresql://preuvileo:p%40ss@localhost:5432/preuvileo_essais');
    expect(target.database).toBe('preuvileo_essais');
    expect(target.password).toBe('p@ss');
    expect(target.url.password).toBe('');
  });

  it('only allows the test database while running tests', () => {
    expect(() => assertRestoreAllowed('preuvileo_essais')).not.toThrow();
    expect(() => assertRestoreAllowed('preuvileo')).toThrow(ApiError);
    expect(() => assertRestoreAllowed('autre_base')).toThrow(ApiError);
  });

  it('refuses a backup directory inside the repository', async () => {
    await expect(resolveBackupDirectory(process.cwd())).rejects.toMatchObject({ code: 'UNSAFE_DIRECTORY' });
  });

  it('accepts a writable directory outside the repository', async () => {
    const directory = join(tmpdir(), `preuvileo-backup-test-${Date.now()}`);
    createdDirectories.push(directory);
    await expect(resolveBackupDirectory(directory)).resolves.toBe(directory);
  });
});
