import { createPool, migrate, requireEnv } from '../src/db.ts';

const pool = createPool(requireEnv('DATABASE_URL'));
const applied = await migrate(pool);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Already up to date.');
await pool.end();
