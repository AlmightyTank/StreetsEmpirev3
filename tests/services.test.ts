import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { migrate, type Pool } from '../src/db.ts';
import { netWorth } from '../src/domain/networth.ts';
import { authenticate, registerUser } from '../src/services/accounts.ts';
import { createPimp, findUserPimp, rankings, ranksOf, searchPimps, trade, type TradeRequest } from '../src/services/pimps.ts';
import { currentRound, type Round } from '../src/services/rounds.ts';
import { minutesIn, openRound, ROUND_END, testDatabase } from './helpers.ts';

let pool: Pool;
let drop: () => Promise<void>;
let round: Round;
let seq = 0;
before(async () => {
  ({ pool, drop } = await testDatabase());
  await openRound(pool);
  round = (await currentRound(pool, minutesIn(0)))!;
});
after(() => drop());

async function newUser(): Promise<number> {
  seq += 1;
  const { rows } = await pool.query("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [`u${seq}@example.com`]);
  return rows[0].id;
}
async function newPimp(city = 'nyc') {
  const userId = await newUser();
  const id = await createPimp(pool, round, userId, `player_${seq}`, city, minutesIn(0));
  return { id, userId, load: async (at = minutesIn(0)) => (await findUserPimp(pool, round, userId, at))! };
}
const order = (o: Partial<TradeRequest>): TradeRequest =>
  ({ requestId: randomUUID(), store: 'corner', asset: 'condoms', side: 'buy', quantity: 1, ...o });

async function assertConsistent(pimpId: number, userId: number) {
  const p = (await findUserPimp(pool, round, userId, minutesIn(0)))!;
  assert.equal(p.netWorth, netWorth(round.rules, p.cash, p.holdings), 'stored networth');
  const { rows } = await pool.query(
    `SELECT sum(cash_delta)::bigint AS total,
            (SELECT cash_after FROM cash_ledger WHERE pimp_id = $1 ORDER BY id DESC LIMIT 1) AS last
       FROM cash_ledger WHERE pimp_id = $1`, [pimpId]);
  assert.equal(rows[0].total, p.cash, 'ledger total');
  assert.equal(rows[0].last, p.cash, 'ledger balance');
}

test('migrations can be run again safely', async () => assert.deepEqual(await migrate(pool), []));

test('passwords are hashed and checked, and e-mail is case-insensitive', async () => {
  const id = await registerUser(pool, 'Big@Example.com', 'correct horse battery');
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [id]);
  assert.match(rows[0].password_hash, /^scrypt\$/);
  assert.equal(await authenticate(pool, 'big@example.COM', 'correct horse battery'), id);
  assert.equal(await authenticate(pool, 'big@example.com', 'wrong'), null);
  assert.equal(await authenticate(pool, 'nobody@example.com', 'wrong'), null);
  await assert.rejects(registerUser(pool, 'BIG@example.com', 'correct horse battery'), /already has/);
});

test('E-03: a new pimp starts with $10,000 and the books balance', async () => {
  const p = await newPimp();
  const pimp = await p.load();
  assert.equal(pimp.cash, 10_000);
  assert.equal(pimp.turns, 100);
  await assertConsistent(p.id, p.userId);
});

test('one pimp per account per round; names are unique ignoring case', async () => {
  const p = await newPimp();
  await assert.rejects(createPimp(pool, round, p.userId, 'another', 'nyc', minutesIn(0)), /already in/);
  const name = (await p.load()).name.toUpperCase();
  await assert.rejects(createPimp(pool, round, await newUser(), name, 'nyc', minutesIn(0)), /taken/);
  await assert.rejects(createPimp(pool, round, await newUser(), '<b>x</b>', 'nyc', minutesIn(0)), /Names are/);
  await assert.rejects(createPimp(pool, round, await newUser(), 'okname', 'gotham', minutesIn(0)), /city/);
});

test('buying and selling moves cash, stock, networth and ledger together', async () => {
  const p = await newPimp();
  await trade(pool, round, p.id, order({ store: 'guns', asset: 'pistol', quantity: 4 }), minutesIn(0));
  await trade(pool, round, p.id, order({ store: 'guns', asset: 'pistol', side: 'sell', quantity: 1 }), minutesIn(0));
  const pimp = await p.load();
  assert.equal(pimp.cash, 10_000 - 1_000 + 188);
  assert.equal(pimp.holdings.pistol, 3);
  await assertConsistent(p.id, p.userId);
});

test('a refused trade changes nothing', async () => {
  const p = await newPimp();
  const was = await p.load();
  await assert.rejects(trade(pool, round, p.id, order({ store: 'guns', asset: 'ak47', quantity: 2 }), minutesIn(0)), /do not have it/);
  await assert.rejects(trade(pool, round, p.id, order({ requestId: 'nope' }), minutesIn(0)), /expired/);
  assert.deepEqual(await p.load(), was);
});

test('race: 20 simultaneous purchases cannot overspend', async () => {
  const p = await newPimp();
  const results = await Promise.allSettled(Array.from({ length: 20 }, () =>
    trade(pool, round, p.id, order({ store: 'guns', asset: 'thugs', quantity: 1 }), minutesIn(0))));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 10);
  const pimp = await p.load();
  assert.equal(pimp.cash, 0);
  assert.equal(pimp.holdings.thugs, 15);
  await assertConsistent(p.id, p.userId);
});

test('race: the same form sent 10 times at once trades once', async () => {
  const p = await newPimp();
  const same = order({ quantity: 100 });
  const results = await Promise.all(Array.from({ length: 10 }, () => trade(pool, round, p.id, same, minutesIn(0))));
  assert.equal(new Set(results.map((r) => r.ledgerId)).size, 1);
  assert.equal(results.filter((r) => !r.repeated).length, 1);
  assert.equal((await p.load()).cash, 9_900);
});

test('race: 10 simultaneous sign-ups for the last 3 places', async () => {
  const { rows } = await pool.query(
    `INSERT INTO rounds (name, ruleset, starts_at, ends_at, player_limit)
     VALUES ('Tiny', $1, '2025-01-01', '2025-01-02', 3) RETURNING id`, [round.rules.id]);
  const tiny: Round = { ...round, id: rows[0].id, endsAt: ROUND_END };
  const users = await Promise.all(Array.from({ length: 10 }, newUser));
  const results = await Promise.allSettled(users.map((u, i) => createPimp(pool, tiny, u, `tiny_${i}`, 'la', minutesIn(0))));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
  const numbers = await pool.query('SELECT number FROM pimps WHERE round_id = $1 ORDER BY number', [tiny.id]);
  assert.deepEqual(numbers.rows.map((r) => r.number), [1, 2, 3]);
});

test('turns build up while away and are not lost by trading', async () => {
  const p = await newPimp();
  assert.equal((await p.load(minutesIn(60))).turns, 112);
  await trade(pool, round, p.id, order({}), minutesIn(65));
  assert.equal((await p.load(minutesIn(69))).turns, 112);
  assert.equal((await p.load(minutesIn(70))).turns, 114);
});

test('stores close when the round ends', async () => {
  const p = await newPimp();
  await assert.rejects(trade(pool, round, p.id, order({}), ROUND_END), /round is over/);
  await assert.rejects(createPimp(pool, round, await newUser(), 'toolate', 'nyc', ROUND_END), /round is over/);
});

test('rankings order by networth, split by city, and agree with ranksOf', async () => {
  const a = await newPimp('bh');
  const b = await newPimp('bh');
  await trade(pool, round, a.id, order({ store: 'guns', asset: 'pistol', quantity: 1 }), minutesIn(0));
  const { rows, more } = await rankings(pool, round, 'bh', 1);
  assert.equal(more, false);
  assert.deepEqual(rows.map((r) => [r.rank, r.number]), [[1, (await b.load()).number], [2, (await a.load()).number]]);
  assert.equal(rows[0]!.hoes, 10);
  const national = (await rankings(pool, round, null, 1)).rows;
  for (const p of [a, b]) {
    const pimp = await p.load();
    const ranks = await ranksOf(pool, round, pimp);
    assert.equal(national.find((r) => r.number === pimp.number)!.rank, ranks.national);
    assert.equal(rows.find((r) => r.number === pimp.number)!.rank, ranks.city);
  }
});

test('search matches names and numbers and treats wildcards literally', async () => {
  const p = await (await newPimp()).load();
  assert.equal((await searchPimps(pool, round, p.name.toUpperCase()))[0]!.number, p.number);
  assert.equal((await searchPimps(pool, round, `#${p.number}`))[0]!.number, p.number);
  assert.deepEqual(await searchPimps(pool, round, '%'), []);
});

test('the database itself refuses bad money and ledger edits', async () => {
  const p = await newPimp();
  await assert.rejects(pool.query('UPDATE pimps SET cash = -1 WHERE id = $1', [p.id]), /check constraint/);
  await assert.rejects(pool.query('UPDATE pimp_holdings SET quantity = -1 WHERE pimp_id = $1', [p.id]), /check constraint/);
  await assert.rejects(pool.query('UPDATE cash_ledger SET cash_delta = 5 WHERE pimp_id = $1', [p.id]), /append-only/);
  await assert.rejects(pool.query('DELETE FROM cash_ledger WHERE pimp_id = $1', [p.id]), /append-only/);
});
