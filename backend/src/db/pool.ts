import pg from 'pg';
import type { PoolClient } from 'pg';
import { readConfig } from '../config.js';

const { Pool } = pg;

pg.types.setTypeParser(pg.types.builtins.INT8, (value) => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new RangeError('PostgreSQL BIGINT value exceeds JavaScript safe integer precision.');
  }
  return parsed;
});

export function createPool(connectionString = readConfig().DATABASE_URL) {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

export type DatabasePool = ReturnType<typeof createPool>;
export type DatabaseClient = PoolClient;
