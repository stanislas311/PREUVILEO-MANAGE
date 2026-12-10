import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import type { DatabasePool } from './db/pool.js';
import { readConfig } from './config.js';
import { errorHandler } from './http/errors.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBackupRouter } from './routes/backupRoutes.js';
import { createCoreRouter } from './routes/coreRoutes.js';
import { createDocumentRouter } from './routes/documentRoutes.js';
import { createFileRouter } from './routes/fileRoutes.js';
import { createPaymentRouter } from './routes/paymentRoutes.js';
import { createOperationsRouter } from './routes/operationsRoutes.js';
import { createSettingsRouter } from './routes/settingsRoutes.js';

export function createApp(pool: DatabasePool) {
  const app = express();
  app.use(cors({ origin: readConfig().CORS_ORIGIN }));
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/openapi.yaml', async (_request, response) => {
    response.type('application/yaml').send(
      await readFile(resolve(process.cwd(), 'docs', 'openapi.yaml'), 'utf8'),
    );
  });
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      customSiteTitle: 'PREUVILEO API',
      swaggerOptions: { url: '/api/openapi.yaml' },
    }),
  );

  app.get('/health', async (_request, response) => {
    await pool.query('SELECT 1');
    response.json({ status: 'ok' });
  });
  app.use('/api/auth', createAuthRouter(pool));
  app.use(['/api/payments', '/api/paiements'], createPaymentRouter(pool));
  app.use('/api', createAdminRouter(pool));
  app.use('/api', createSettingsRouter(pool));
  app.use('/api', createBackupRouter(pool));
  app.use('/api', createOperationsRouter(pool));
  app.use('/api', createCoreRouter(pool));
  app.use('/api', createDocumentRouter(pool));
  app.use('/api', createFileRouter(pool));
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Route introuvable.' },
    });
  });
  app.use(errorHandler);
  return app;
}
