import { createPool, requireEnv } from './db.ts';
import { buildApp } from './web/app.ts';

const pool = createPool(requireEnv('DATABASE_URL'));
const app = await buildApp({
  pool,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  trustProxy: process.env.TRUST_PROXY === 'true',
  logger: true,
});
await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await pool.end();
  });
}
