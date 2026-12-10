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

function localDateKey(value: Date): string {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, '0'),
    String(value.getDate()).padStart(2, '0'),
  ].join('-');
}

async function runAutomaticBackupIfDue(): Promise<void> {
  if (automaticBackupRunning) return;
  try {
    const settings = await readSettingsConfig(pool);
    if (!settings.backup.autoEnabled || !settings.backup.autoHeure) return;
    const [hours, minutes] = settings.backup.autoHeure.split(':').map(Number);
    const now = new Date();
    const scheduled = new Date(now);
    scheduled.setHours(hours, minutes, 0, 0);

    const { rows } = await pool.query<{ created_at: string }>(
      `SELECT created_at FROM backups
       WHERE kind = 'AUTOMATIQUE' AND status = 'OK'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
    );
    const lastRun = rows[0]?.created_at ? new Date(rows[0].created_at) : null;
    if (lastRun && localDateKey(lastRun) === localDateKey(now)) return;

    const isCatchUp = !lastRun || now.getTime() - lastRun.getTime() >= 24 * 60 * 60 * 1000;
    if (now < scheduled && !isCatchUp) return;

    automaticBackupRunning = true;
    try {
      await createBackup(pool, {
        userId: null,
        kind: 'AUTOMATIQUE',
        destination: settings.backup.destination,
        retention: settings.backup.retention,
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

void runAutomaticBackupIfDue();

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
