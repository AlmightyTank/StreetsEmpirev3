import type { Ruleset } from '../rules/ruleset.ts';

/** Turn ticks are aligned to a shared clock, so every player is credited together. */
export function tickIndex(rules: Ruleset, at: Date): number {
  return Math.floor(at.getTime() / 1000 / rules.turns.tickSeconds.value);
}

export interface TurnState {
  turns: number;
  lastTick: number;
}

/** Credits all ticks since lastTick. Ticks earned at the cap are lost. Never goes backwards. */
export function accrueTurns(rules: Ruleset, state: TurnState, now: Date, roundEndsAt: Date): TurnState {
  const until = now < roundEndsAt ? now : roundEndsAt;
  const tick = tickIndex(rules, until);
  if (tick <= state.lastTick) return state;
  const earned = (tick - state.lastTick) * rules.turns.perTick.value;
  // A balance already above the cap is kept, it just does not grow.
  const turns = Math.max(state.turns, Math.min(rules.turns.max.value, state.turns + earned));
  return { turns, lastTick: tick };
}

export function secondsToNextTick(rules: Ruleset, now: Date): number {
  const size = rules.turns.tickSeconds.value;
  return size - (Math.floor(now.getTime() / 1000) % size);
}
