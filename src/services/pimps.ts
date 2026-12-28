import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { transaction, uniqueViolation, type Pool, type Queryable } from '../db.ts';
import { emptyHoldings, netWorth, type Holdings } from '../domain/networth.ts';
import { GameError, priceTrade, findStore, type TradeSide } from '../domain/trade.ts';
import { accrueTurns, tickIndex } from '../domain/turns.ts';
import { ASSET_CODES, type AssetCode } from '../rules/ruleset.ts';
import type { Round } from './rounds.ts';

export interface Pimp {
  id: number;
  number: number;
  name: string;
  city: string;
  cityName: string;
  cash: number;
  turns: number;
  lastTick: number;
  netWorth: number;
  holdings: Holdings;
}

interface PimpRow {
  id: number; number: number; name: string; city: string; city_name: string; cash: number;
  turns: number; last_tick: number; net_worth: number; holdings: Partial<Record<AssetCode, number>>;
}

const SELECT_PIMP = `
  SELECT p.id, p.number, p.name, p.city, c.name AS city_name, p.cash, p.turns, p.last_tick, p.net_worth,
         (SELECT coalesce(jsonb_object_agg(h.asset, h.quantity), '{}')
            FROM pimp_holdings h WHERE h.pimp_id = p.id) AS holdings
    FROM pimps p JOIN cities c ON c.code = p.city`;

const toPimp = (r: PimpRow): Pimp => ({
  id: r.id, number: r.number, name: r.name, city: r.city, cityName: r.city_name, cash: r.cash,
  turns: r.turns, lastTick: r.last_tick, netWorth: r.net_worth,
  holdings: { ...emptyHoldings(), ...r.holdings },
});

export async function listCities(db: Queryable): Promise<{ code: string; name: string }[]> {
  return (await db.query('SELECT code, name FROM cities ORDER BY name')).rows;
}

export async function createPimp(
  pool: Pool, round: Round, userId: number, name: string, city: string, now: Date,
): Promise<number> {
  if (!/^[A-Za-z0-9_.-]{3,20}$/.test(name)) {
    throw new GameError('Names are 3 to 20 letters, numbers, dots, dashes or underscores.');
  }
  if (now >= round.endsAt) throw new GameError('This round is over. Wait for the next one.');
  const { rules } = round;
  const holdings = { ...emptyHoldings(), hoes: rules.starting.hoes.value, thugs: rules.starting.thugs.value };
  const cash = rules.starting.cash.value;
  try {
    return await transaction(pool, async (tx) => {
      const known = await tx.query('SELECT 1 FROM cities WHERE code = $1', [city]);
      if (!known.rowCount) throw new GameError('Pick a city from the list.');
      // Taking the next number locks the round row, which also enforces the player limit.
      const slot = await tx.query<{ number: number }>(
        `UPDATE rounds SET next_pimp_number = next_pimp_number + 1
          WHERE id = $1 AND next_pimp_number <= player_limit
          RETURNING next_pimp_number - 1 AS number`, [round.id]);
      if (!slot.rows[0]) throw new GameError('This round is full. Wait for the next one.');
      const { rows } = await tx.query<{ id: number }>(
        `INSERT INTO pimps (round_id, user_id, number, name, city, cash, turns, last_tick, net_worth)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [round.id, userId, slot.rows[0].number, name, city, cash, rules.turns.starting.value,
          tickIndex(rules, now), netWorth(rules, cash, holdings)]);
      const id = rows[0]!.id;
      await tx.query(
        `INSERT INTO pimp_holdings (pimp_id, asset, quantity)
         SELECT $1, * FROM unnest($2::text[], $3::bigint[])`,
        [id, [...ASSET_CODES], ASSET_CODES.map((c) => holdings[c])]);
      await tx.query(
        `INSERT INTO cash_ledger (pimp_id, request_id, kind, quantity_delta, unit_price, cash_delta, cash_after)
         VALUES ($1, $2, 'starting_cash', 0, 0, $3, $3)`, [id, randomUUID(), cash]);
      return id;
    });
  } catch (err) {
    const constraint = uniqueViolation(err);
    if (constraint === 'pimps_name_ci') throw new GameError('That name is taken.');
    if (constraint === 'pimps_round_id_user_id_key') throw new GameError('You are already in this round.');
    throw err;
  }
}

/** Loads a user's pimp with turns brought up to date (read-only; stored on the next action). */
export async function findUserPimp(db: Queryable, round: Round, userId: number, now: Date): Promise<Pimp | null> {
  const { rows } = await db.query<PimpRow>(
    `${SELECT_PIMP} WHERE p.round_id = $1 AND p.user_id = $2`, [round.id, userId]);
  if (!rows[0]) return null;
  const pimp = toPimp(rows[0]);
  return { ...pimp, ...accrueTurns(round.rules, pimp, now, round.endsAt) };
}

/** Locks the pimp's row for the rest of the transaction, so its actions run one at a time. */
async function lockPimp(tx: pg.PoolClient, round: Round, pimpId: number, now: Date): Promise<Pimp> {
  const lock = await tx.query('SELECT 1 FROM pimps WHERE id = $1 AND round_id = $2 FOR UPDATE', [pimpId, round.id]);
  if (!lock.rowCount) throw new Error(`pimp ${pimpId} is not in round ${round.id}`);
  const { rows } = await tx.query<PimpRow>(`${SELECT_PIMP} WHERE p.id = $1`, [pimpId]);
  const pimp = toPimp(rows[0]!);
  return { ...pimp, ...accrueTurns(round.rules, pimp, now, round.endsAt) };
}

export interface TradeRequest {
  requestId: string;
  store: string;
  asset: string;
  side: TradeSide;
  quantity: number;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Buys or sells at a store. Cash, stock, net worth and the ledger change together or not at all.
 * Repeating a requestId returns the first result without trading again.
 */
export async function trade(
  pool: Pool, round: Round, pimpId: number, req: TradeRequest, now: Date,
): Promise<{ ledgerId: number; repeated: boolean }> {
  if (!UUID.test(req.requestId)) throw new GameError('That form has expired. Try again.');
  return transaction(pool, async (tx) => {
    const pimp = await lockPimp(tx, round, pimpId, now);
    const earlier = await tx.query<{ id: number }>(
      'SELECT id FROM cash_ledger WHERE pimp_id = $1 AND request_id = $2', [pimpId, req.requestId]);
    if (earlier.rows[0]) return { ledgerId: earlier.rows[0].id, repeated: true };

    if (now >= round.endsAt) throw new GameError('This round is over. The stores are closed.');
    const store = findStore(round.rules, req.store);
    if (!store) throw new GameError('No such store.');
    const t = priceTrade(store, req.asset, req.side, req.quantity, pimp.cash, pimp.holdings);
    const { asset } = t.item;
    const cash = pimp.cash + t.cashDelta;
    const holdings = { ...pimp.holdings, [asset]: pimp.holdings[asset] + t.quantityDelta };

    await tx.query('UPDATE pimp_holdings SET quantity = $3 WHERE pimp_id = $1 AND asset = $2',
      [pimpId, asset, holdings[asset]]);
    await tx.query('UPDATE pimps SET cash = $2, net_worth = $3, turns = $4, last_tick = $5 WHERE id = $1',
      [pimpId, cash, netWorth(round.rules, cash, holdings), pimp.turns, pimp.lastTick]);
    const { rows } = await tx.query<{ id: number }>(
      `INSERT INTO cash_ledger (pimp_id, request_id, kind, asset, quantity_delta, unit_price, cash_delta, cash_after)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [pimpId, req.requestId, req.side === 'buy' ? 'purchase' : 'sale', asset,
        t.quantityDelta, t.unitPrice, t.cashDelta, cash]);
    return { ledgerId: rows[0]!.id, repeated: false };
  });
}

export interface LedgerEntry {
  id: number; kind: 'starting_cash' | 'purchase' | 'sale'; asset: AssetCode | null;
  quantity_delta: number; unit_price: number; cash_delta: number; cash_after: number; created_at: Date;
}

export async function ledgerEntry(db: Queryable, pimpId: number, id: number): Promise<LedgerEntry | null> {
  const { rows } = await db.query<LedgerEntry>('SELECT * FROM cash_ledger WHERE pimp_id = $1 AND id = $2', [pimpId, id]);
  return rows[0] ?? null;
}

export async function ledgerHistory(db: Queryable, pimpId: number, limit = 50): Promise<LedgerEntry[]> {
  return (await db.query<LedgerEntry>(
    'SELECT * FROM cash_ledger WHERE pimp_id = $1 ORDER BY id DESC LIMIT $2', [pimpId, limit])).rows;
}

export async function ranksOf(db: Queryable, round: Round, pimp: Pimp): Promise<{ city: number; national: number }> {
  const { rows } = await db.query<{ city: number; national: number }>(
    `SELECT 1 + count(*) AS national, 1 + count(*) FILTER (WHERE city = $2) AS city
       FROM pimps WHERE round_id = $1
        AND (net_worth > $3 OR (net_worth = $3 AND number < $4))`,
    [round.id, pimp.city, pimp.netWorth, pimp.number]);
  return rows[0]!;
}

export interface RankingRow {
  rank: number; number: number; name: string; city_name: string;
  hoes: number; thugs: number; lowriders: number; net_worth: number;
}

export const RANKING_PAGE = 50;

export async function rankings(
  db: Queryable, round: Round, city: string | null, page: number,
): Promise<{ rows: RankingRow[]; more: boolean }> {
  const offset = (page - 1) * RANKING_PAGE;
  const { rows } = await db.query<Omit<RankingRow, 'rank'>>(
    `SELECT p.number, p.name, c.name AS city_name, p.net_worth,
            h.hoes, h.thugs, h.lowriders
       FROM (SELECT * FROM pimps WHERE round_id = $1 AND ($2::text IS NULL OR city = $2)
              ORDER BY net_worth DESC, number LIMIT $3 OFFSET $4) p
       JOIN cities c ON c.code = p.city
       CROSS JOIN LATERAL (
         SELECT coalesce(max(quantity) FILTER (WHERE asset = 'hoes'), 0) AS hoes,
                coalesce(max(quantity) FILTER (WHERE asset = 'thugs'), 0) AS thugs,
                coalesce(max(quantity) FILTER (WHERE asset = 'lowrider'), 0) AS lowriders
           FROM pimp_holdings WHERE pimp_id = p.id) h
      ORDER BY p.net_worth DESC, p.number`,
    [round.id, city, RANKING_PAGE + 1, offset]);
  return {
    rows: rows.slice(0, RANKING_PAGE).map((r, i) => ({ ...r, rank: offset + i + 1 })),
    more: rows.length > RANKING_PAGE,
  };
}

/** Another player's pimp, by number. */
export async function findByNumber(db: Queryable, round: Round, number: number): Promise<Pimp | null> {
  if (!Number.isInteger(number) || number < 1 || number > 2_147_483_647) return null;
  const { rows } = await db.query<PimpRow>(`${SELECT_PIMP} WHERE p.round_id = $1 AND p.number = $2`, [round.id, number]);
  return rows[0] ? toPimp(rows[0]) : null;
}

/** Search by exact number (with or without #) or by part of a name. */
export async function searchPimps(
  db: Queryable, round: Round, query: string,
): Promise<{ number: number; name: string; city_name: string; net_worth: number }[]> {
  const text = query.trim().slice(0, 40);
  if (!text) return [];
  const asNumber = /^#?\d{1,9}$/.test(text) ? Number(text.replace('#', '')) : 0;
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  return (await db.query(
    `SELECT p.number, p.name, c.name AS city_name, p.net_worth
       FROM pimps p JOIN cities c ON c.code = p.city
      WHERE p.round_id = $1 AND (p.number = $2 OR p.name ILIKE $3)
      ORDER BY (p.number = $2) DESC, p.name LIMIT 25`, [round.id, asNumber, pattern])).rows;
}
