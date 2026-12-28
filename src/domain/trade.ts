import type { Ruleset, Store, StoreCode, StoreItem } from '../rules/ruleset.ts';
import type { Holdings } from './networth.ts';

/** A rule the player broke. The message is safe to show them. */
export class GameError extends Error {}

export type TradeSide = 'buy' | 'sell';
export const MAX_TRADE_QUANTITY = 1_000_000_000;

export function findStore(rules: Ruleset, code: string): Store | undefined {
  return rules.stores.find((s) => s.code === (code as StoreCode));
}

export function parseQuantity(input: unknown): number {
  const text = typeof input === 'string' ? input.trim().replaceAll(',', '') : '';
  if (!/^\d{1,10}$/.test(text)) throw new GameError('Enter a whole number.');
  const quantity = Number(text);
  if (quantity < 1) throw new GameError('Enter a quantity of at least 1.');
  if (quantity > MAX_TRADE_QUANTITY) throw new GameError('That is more than any store can handle at once.');
  return quantity;
}

export interface Trade {
  item: StoreItem;
  unitPrice: number;
  quantityDelta: number;
  cashDelta: number;
}

/** Prices a trade and checks the player can make it. Changes nothing. */
export function priceTrade(
  store: Store, asset: string, side: TradeSide, quantity: number, cash: number, holdings: Holdings,
): Trade {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_TRADE_QUANTITY) {
    throw new GameError('Enter a whole number.');
  }
  const item = store.items.find((i) => i.asset === asset);
  if (!item) throw new GameError(`${store.name} does not deal in that.`);
  if (side === 'buy') {
    const cost = item.buy.value * quantity;
    if (cost > cash) throw new GameError(`That costs $${cost.toLocaleString('en-US')} and you do not have it.`);
    return { item, unitPrice: item.buy.value, quantityDelta: quantity, cashDelta: -cost };
  }
  if (!item.sell) throw new GameError(`${store.name} does not buy those back.`);
  if (quantity > holdings[item.asset]) throw new GameError('You do not have that many to sell.');
  return {
    item, unitPrice: item.sell.value, quantityDelta: -quantity, cashDelta: item.sell.value * quantity,
  };
}
