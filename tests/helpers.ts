import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { createPool, migrate, type Pool } from '../src/db.ts';
import { CLASSIC_2001_07 } from '../src/rules/ruleset.ts';
import { createRound } from '../src/services/rounds.ts';

const ADMIN_URL = process.env.TEST_DATABASE_URL ?? 'postgres://streets:streets@localhost:5432/postgres';

/** A migrated, empty database of its own for one test file. */
export async function testDatabase(): Promise<{ pool: Pool; drop: () => Promise<void> }> {
  const name = `se_test_${randomBytes(6).toString('hex')}`;
  const run = async (sql: string) => {
    const admin = new pg.Client({ connectionString: ADMIN_URL });
    await admin.connect();
    try { await admin.query(sql); } finally { await admin.end(); }
  };
  await run(`CREATE DATABASE ${name}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const pool = createPool(url.href);
  await migrate(pool);
  return { pool, drop: async () => { await pool.end(); await run(`DROP DATABASE ${name}`); } };
}

export const ROUND_START = new Date('2026-01-01T00:00:00Z');
export const ROUND_END = new Date('2026-01-31T00:00:00Z');
export const minutesIn = (m: number) => new Date(ROUND_START.getTime() + m * 60_000);

export const openRound = (pool: Pool, playerLimit = 100) => createRound(pool, {
  name: 'Test round', ruleset: CLASSIC_2001_07.id, startsAt: ROUND_START, endsAt: ROUND_END, playerLimit,
});
