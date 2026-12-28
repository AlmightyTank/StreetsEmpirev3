// Usage: npm run round:create -- --name "Round 1" [--days 30] [--players 10000]
import { parseArgs } from 'node:util';
import { createPool, requireEnv } from '../src/db.ts';
import { CLASSIC_2001_07 } from '../src/rules/ruleset.ts';
import { createRound } from '../src/services/rounds.ts';

const { values } = parseArgs({
  options: {
    name: { type: 'string' },
    days: { type: 'string', default: '30' },
    players: { type: 'string', default: '10000' },
  },
});
const days = Number(values.days);
const playerLimit = Number(values.players);
if (!values.name || !(days > 0) || !Number.isInteger(playerLimit) || playerLimit < 1) {
  console.error('Usage: npm run round:create -- --name "Round 1" [--days 30] [--players 10000]');
  process.exit(1);
}
const pool = createPool(requireEnv('DATABASE_URL'));
const startsAt = new Date();
const endsAt = new Date(startsAt.getTime() + days * 86_400_000);
const id = await createRound(pool, { name: values.name, ruleset: CLASSIC_2001_07.id, startsAt, endsAt, playerLimit });
console.log(`Round ${id} "${values.name}" is open until ${endsAt.toISOString()}.`);
await pool.end();
