import { ASSET_CODES, type AssetCode, type Ruleset } from '../rules/ruleset.ts';

export type Holdings = Record<AssetCode, number>;

export function emptyHoldings(): Holdings {
  return Object.fromEntries(ASSET_CODES.map((c) => [c, 0])) as Holdings;
}

/** Whole dollars, rounded down. BigInt keeps the sum exact for any stored quantity. */
export function netWorth(rules: Ruleset, cash: number, holdings: Holdings): number {
  let tenths = BigInt(cash) * 10n;
  for (const code of ASSET_CODES) {
    tenths += BigInt(holdings[code]) * BigInt(rules.netWorthTenths[code]?.value ?? 0);
  }
  return Number(tenths / 10n);
}
