import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const snapshot = {
  identity: {
    nomAgence: 'RAMIA GROUP SARLU',
    activitesAgence: 'Gestion Immobilière',
    adresseAgence: 'SAMO, Bonoua',
    localite: 'Bonoua',
    ccAgence: '2303126 Z',
    rccmAgence: 'CI-GRDBSM-2023-B-6625',
    telephoneAgence: '+225 07 58 87 46 96',
    emailAgence: 'ramiagroup@gmail.com',
    logoFileName: 'agency-logo.png',
    logoMimeType: 'image/png',
    logoUpdatedAt: '2026-12-06T09:00:00.000Z',
  },
  receipts: {
    prochainNumeroQuittance: 4522,
    verrouille: false,
    dernierNumeroEmis: 4521,
    quittancesAnnulees: 2,
    format: '7 chiffres',
  },
  rules: {
    tauxGestionDefaut: 10,
    limitePaiementMensuel: 10,
    toleranceRetardJours: 90,
    toleranceARConfirmer: false,
    penaliteRetardActive: false,
    penaliteTauxPourcent: null,
    penaliteBase: null,
    penalitePeriodicite: null,
    penaliteApplicationManuelle: null,
    seuilAccordTravauxFCFA: 0,
  },
  security: {
    dureeInactiviteMinutes: 15,
    maxEchecsConnexion: 5,
    dureeBlocageMinutes: 15,
  },
  backup: { autoEnabled: true, autoHeure: '20:00', destination: '', retention: 30 },
  updatedAt: '2026-12-06T09:00:00.000Z',
};

describe('API paramètres', () => {
  it('décode l’instantané des paramètres et la numérotation des quittances', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: snapshot }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { chargerSettingsSnapshotApi, snapshotVersConfiguration } = await import('@/api/settings');
    const loaded = await chargerSettingsSnapshotApi();

    expect(loaded.receipts.dernierNumeroEmis).toBe(4521);
    expect(loaded.identity.logoFileName).toBe('agency-logo.png');
    expect(loaded.backup).toEqual({
      autoEnabled: true,
      autoHeure: '20:00',
      destination: '',
      retention: 30,
    });

    const config = snapshotVersConfiguration(loaded, 'dark');
    expect(config.nomAgence).toBe('RAMIA GROUP SARLU');
    expect(config.prochainNumeroQuittance).toBe(4522);
    expect(config.toleranceRetardJours).toBe(90);
    expect(config.theme).toBe('dark');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/settings');
  });

  it('téléverse une sauvegarde avec progression et confirmation', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');

    class FakeXMLHttpRequest {
      static instance: FakeXMLHttpRequest;
      static body: FormData | null = null;
      method = '';
      url = '';
      status = 200;
      responseText = JSON.stringify({ data: { restored: true, safetyBackupId: 42 } });
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      upload = {
        onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null,
      };

      constructor() {
        FakeXMLHttpRequest.instance = this;
      }

      open(method: string, url: string): void {
        this.method = method;
        this.url = url;
      }

      setRequestHeader(): void {}

      send(body: FormData): void {
        FakeXMLHttpRequest.body = body;
        this.onload?.();
      }
    }

    vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
    vi.resetModules();

    const { restaurerSauvegardeDepuisFichierApi } = await import('@/api/settings');
    const progress: number[] = [];
    const file = new File([new Uint8Array([1, 2, 3])], 'sauvegarde.tar.gz');
    const result = await restaurerSauvegardeDepuisFichierApi(file, 'secret', (percent) => {
      progress.push(percent);
    });

    expect(result.safetyBackupId).toBe(42);
    expect(FakeXMLHttpRequest.instance.method).toBe('POST');
    expect(FakeXMLHttpRequest.instance.url).toBe(
      'https://api.example.test/api/backups/restore-upload',
    );
    expect(FakeXMLHttpRequest.body?.get('confirmation')).toBe('RESTAURER');
    expect(FakeXMLHttpRequest.body?.get('password')).toBe('secret');
    expect(FakeXMLHttpRequest.body?.get('fichier')).toStrictEqual(file);

    FakeXMLHttpRequest.instance.upload.onprogress?.({
      lengthComputable: true,
      loaded: 5,
      total: 10,
    });
    expect(progress).toEqual([50]);
  });

  it('enregistre une section via PUT avec le corps attendu', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: snapshot }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { enregistrerSectionApi } = await import('@/api/settings');
    await enregistrerSectionApi('security', {
      dureeInactiviteMinutes: 20,
      maxEchecsConnexion: 5,
      dureeBlocageMinutes: 15,
    });

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/settings/security');
    expect(fetchMock.mock.calls[0][1]?.method).toBe('PUT');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      data: { dureeInactiviteMinutes: 20, maxEchecsConnexion: 5, dureeBlocageMinutes: 15 },
    });
  });
});
