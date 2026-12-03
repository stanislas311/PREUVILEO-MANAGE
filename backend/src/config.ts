import dotenv from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({ path: resolve(fileURLToPath(new URL('.', import.meta.url)), '../.env') });

const EnvironmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  CORS_ORIGIN: z.string().url().default('http://localhost:3000'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().positive().default(5),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
});

export function readConfig(environment: NodeJS.ProcessEnv = process.env) {
  return EnvironmentSchema.parse(environment);
}
