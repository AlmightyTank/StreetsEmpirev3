import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyHoldings, netWorth } from '../src/domain/networth.ts';
import { findStore, GameError, parseQuantity, priceTrade } from '../src/domain/trade.ts';
import { accrueTurns, secondsToNextTick, tickIndex } from '../src/domain/turns.ts';
import { ASSET_CODES, CLASSIC_2001_07 as rules } from '../src/rules/ruleset.ts';
import { minutesIn, ROUND_END } from './helpers.ts';

const start = tickIndex(rules, minutesIn(0));

test('E-01: two turns arrive every ten minutes', () => {
  const s = { turns: 0, lastTick: start };
  assert.equal(accrueTurns(rules, s, minutesIn(9.9), ROUND_END).turns, 0);
  assert.equal(accrueTurns(rules, s, minutesIn(10), ROUND_END).turns, 2);
  assert.equal(accrueTurns(rules, s, minutesIn(60), ROUND_END).turns, 12);
  assert.equal(secondsToNextTick(rules, minutesIn(4)), 360);
});

test('E-01: turns stop at 200 and overflow is lost', () => {
  const full = accrueTurns(rules, { turns: 199, lastTick: start }, minutesIn(1000), ROUND_END);
  assert.equal(full.turns, 200);
  const spent = { ...full, turns: 100 };
  assert.equal(accrueTurns(rules, spent, minutesIn(1000), ROUND_END).turns, 100);
  assert.equal(accrueTurns(rules, { turns: 250, lastTick: start }, minutesIn(10), ROUND_END).turns, 250);
});

test('turns are the same however often they are settled, and never run backwards', () => {
  let s = { turns: 0, lastTick: start };
  for (let m = 0; m <= 95; m += 1) s = accrueTurns(rules, s, minutesIn(m), ROUND_END);
  assert.deepEqual(s, accrueTurns(rules, { turns: 0, lastTick: start }, minutesIn(95), ROUND_END));
  assert.deepEqual(accrueTurns(rules, s, minutesIn(5), ROUND_END), s);
});

test('no turns are earned after the round ends', () => {
  const s = { turns: 0, lastTick: tickIndex(rules, ROUND_END) - 1 };
  assert.equal(accrueTurns(rules, s, new Date(ROUND_END.getTime() + 86_400_000), ROUND_END).turns, 2);
});

test('E-04, E-05: networth uses the documented unit values; guns count for nothing', () => {
  const only = (h: object) => netWorth(rules, 0, { ...emptyHoldings(), ...h });
  assert.equal(only({ lowrider: 1 }), 3_000);
  assert.equal(only({ hoes: 1 }), 2_000);
  assert.equal(only({ thugs: 1 }), 750);
  assert.equal(only({ medicine: 1 }), 5);
  assert.equal(only({ crack: 1 }), 3);
  assert.equal(only({ condoms: 10 }), 1);
  assert.equal(only({ condoms: 19 }), 1);
  assert.equal(only({ pistol: 9, shotgun: 9, smg: 9, ak47: 9 }), 0);
  assert.equal(netWorth(rules, 123, emptyHoldings()), 123);
});

test('E-06 to E-09: store prices match the July 2001 price list', () => {
  const price: Record<string, (number | null)[]> = Object.fromEntries(rules.stores.flatMap((s) =>
    s.items.map((i) => [i.asset, [i.buy.value, i.sell?.value ?? null]])));
  const listed: Record<string, [number, number | null]> = {
    condoms: [1, null], medicine: [20, null], beer: [2, null],
    pistol: [250, 188], shotgun: [530, 398], smg: [2500, 1875], ak47: [5500, 4125],
    thugs: [1000, null], lowrider: [5000, 3000], crack: [5, 2],
  };
  assert.deepEqual(price, listed);
  // The working behind the derived buy prices: resale is 75% of the buy price.
  for (const code of ['pistol', 'shotgun', 'smg', 'ak47']) {
    const [buy, sell] = listed[code]!;
    assert.equal(Math.round(buy * 0.75), sell);
  }
});

test('buying and selling back never makes money or networth', () => {
  for (const { asset, buy, sell } of rules.stores.flatMap((s) => s.items)) {
    if (sell) assert.ok(sell.value < buy.value, asset);
    assert.ok((rules.netWorthTenths[asset]?.value ?? 0) / 10 <= buy.value, asset);
  }
});

test('E-10: selling crack lowers networth, as players used it to do', () => {
  const sell = rules.stores.flatMap((s) => s.items).find((i) => i.asset === 'crack')!.sell!.value;
  assert.ok(sell < rules.netWorthTenths.crack!.value / 10);
});

test('trades are refused unless the store, stock and cash allow them', () => {
  const guns = findStore(rules, 'guns')!;
  const none = emptyHoldings();
  const refused = (fn: () => unknown, why: RegExp) => assert.throws(fn, (e) => e instanceof GameError && why.test(e.message));
  refused(() => priceTrade(guns, 'ak47', 'buy', 2, 10_999, none), /do not have it/);
  assert.equal(priceTrade(guns, 'ak47', 'buy', 2, 11_000, none).cashDelta, -11_000);
  refused(() => priceTrade(guns, 'ak47', 'sell', 1, 0, none), /that many/);
  refused(() => priceTrade(guns, 'thugs', 'sell', 1, 0, { ...none, thugs: 5 }), /buy those back/);
  refused(() => priceTrade(guns, 'condoms', 'buy', 1, 100, none), /does not deal/);
  refused(() => priceTrade(guns, 'hoes', 'buy', 1, 100, none), /does not deal/);
  for (const q of [0, -1, 1.5, NaN, Infinity]) refused(() => priceTrade(guns, 'pistol', 'buy', q, 1e9, none), /whole number/);
  assert.equal(findStore(rules, '__proto__'), undefined);
});

test('quantities typed by players are parsed strictly', () => {
  assert.equal(parseQuantity(' 1,250 '), 1250);
  for (const bad of ['', '0', '-5', '1.5', '1e9', '0x10', 'abc', '9999999999', undefined, ['1'], 5]) {
    assert.throws(() => parseQuantity(bad), GameError, String(bad));
  }
});

test('every asset has exactly one classification for networth', () => {
  const excluded = ['pistol', 'shotgun', 'smg', 'ak47', 'beer'];
  assert.deepEqual([...Object.keys(rules.netWorthTenths), ...excluded].sort(), [...ASSET_CODES].sort());
});
