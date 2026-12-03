import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db/pool.js';

const config = readConfig();
const pool = createPool(config.DATABASE_URL);
const app = createApp(pool);
const server = app.listen(config.PORT, () => {
  console.log(`PREUVILEO API listening on port ${config.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
