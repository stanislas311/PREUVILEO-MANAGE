import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db/pool.js';
import { createBackup } from './services/backup.js';
import { readSettingsConfig } from './services/settings.js';

const config = readConfig();
const pool = createPool(config.DATABASE_URL);
const app = createApp(pool);
const server = app.listen(config.PORT, () => {
  console.log(`PREUVILEO API listening on port ${config.PORT}`);
});

let automaticBackupRunning = false;

async function runAutomaticBackupIfDue(): Promise<void> {
  if (automaticBackupRunning) return;
  try {
    const settings = await readSettingsConfig(pool);
    if (!settings.backup.autoEnabled || !settings.backup.autoHeure) return;
    const now = new Date();
    if (now.toTimeString().slice(0, 5) !== settings.backup.autoHeure) return;

    const { rows } = await pool.query<{ created_at: string }>(
      `SELECT created_at FROM backups
       WHERE status = 'OK' AND kind = 'AUTOMATIQUE'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
    );
    const lastRun = rows[0]?.created_at ? new Date(rows[0].created_at) : null;
    const today = now.toISOString().slice(0, 10);
    if (lastRun && lastRun.toISOString().slice(0, 10) === today) return;

    automaticBackupRunning = true;
    try {
      await createBackup(pool, {
        userId: null,
        kind: 'AUTOMATIQUE',
        destination: settings.backup.destination,
      });
      console.log('Sauvegarde automatique terminée.');
    } catch (error) {
      console.error('Sauvegarde automatique échouée:', error);
    } finally {
      automaticBackupRunning = false;
    }
  } catch (error) {
    console.error('Planificateur de sauvegarde indisponible:', error);
  }
}

const backupTimer = setInterval(() => {
  void runAutomaticBackupIfDue();
}, 60_000);
backupTimer.unref();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    clearInterval(backupTimer);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
