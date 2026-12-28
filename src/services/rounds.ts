import type { Queryable } from '../db.ts';
import { getRuleset, type Ruleset } from '../rules/ruleset.ts';

export interface Round {
  id: number;
  name: string;
  rules: Ruleset;
  startsAt: Date;
  endsAt: Date;
  playerLimit: number;
  players: number;
}

interface RoundRow {
  id: number; name: string; ruleset: string; starts_at: Date; ends_at: Date;
  player_limit: number; next_pimp_number: number;
}

/** The round being played now, or the most recent one so final standings stay visible. */
export async function currentRound(db: Queryable, now: Date): Promise<Round | null> {
  const { rows } = await db.query<RoundRow>(
    'SELECT * FROM rounds WHERE starts_at <= $1 ORDER BY starts_at DESC, id DESC LIMIT 1', [now]);
  const r = rows[0];
  return r ? {
    id: r.id, name: r.name, rules: getRuleset(r.ruleset), startsAt: r.starts_at, endsAt: r.ends_at,
    playerLimit: r.player_limit, players: r.next_pimp_number - 1,
  } : null;
}

export async function createRound(
  db: Queryable, input: { name: string; ruleset: string; startsAt: Date; endsAt: Date; playerLimit: number },
): Promise<number> {
  getRuleset(input.ruleset);
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO rounds (name, ruleset, starts_at, ends_at, player_limit)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [input.name, input.ruleset, input.startsAt, input.endsAt, input.playerLimit]);
  return rows[0]!.id;
}
