import { randomUUID } from 'node:crypto';
import { MAX_TRADE_QUANTITY } from '../domain/trade.ts';
import { secondsToNextTick } from '../domain/turns.ts';
import { ASSET_LABELS, type AssetCode, type Store } from '../rules/ruleset.ts';
import type { LedgerEntry, Pimp, RankingRow } from '../services/pimps.ts';
import type { Round } from '../services/rounds.ts';
import { html, money, num, type Html } from './html.ts';
import { notice, when } from './layout.ts';

type Fields = Record<string, unknown>;
const text = (v: unknown) => (typeof v === 'string' ? v : '');

export function welcomePage(round: Round | null): Html {
  return html`<p>A turn-based browser game of hustle, bookkeeping and bad decisions. Turns arrive on the
    clock whether you are here or not. Spend them, spend your money, and finish the round
    worth more than everyone else.</p>
    ${!round && html`<p>There is no round open yet. You can still make an account.</p>`}
    <p><a href="/login"><b>Log in</b></a> or <a href="/register"><b>Sign up</b></a>. It is free.</p>`;
}

export function loginPage(error?: string, fields: Fields = {}): Html {
  return html`${notice(error, 'bad')}<form method="post" action="/login"><table class="form">
    <tr><th><label for="email">E-mail</label></th>
      <td><input id="email" name="email" type="email" autocomplete="username" required value="${text(fields.email)}"></td></tr>
    <tr><th><label for="password">Password</label></th>
      <td><input id="password" name="password" type="password" autocomplete="current-password" required></td></tr>
    <tr><td></td><td><button>Log in</button></td></tr></table></form>
    <p>No account? <a href="/register">Sign up</a>.</p>`;
}

export function registerPage(error?: string, fields: Fields = {}): Html {
  return html`${notice(error, 'bad')}<form method="post" action="/register"><table class="form">
    <tr><th><label for="email">E-mail</label></th>
      <td><input id="email" name="email" type="email" autocomplete="username" required value="${text(fields.email)}"></td></tr>
    <tr><th><label for="password">Password</label></th>
      <td><input id="password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="200" required>
      <br><small>At least 10 characters.</small></td></tr>
    <tr><td></td><td><label><input type="checkbox" name="adult" value="yes" required> I am 18 or older</label></td></tr>
    <tr><td></td><td><button>Sign up</button></td></tr></table></form>
    <p>Already in? <a href="/login">Log in</a>.</p>`;
}

export function createPimpPage(
  csrf: string, round: Round, cities: { code: string; name: string }[], error?: string, fields: Fields = {},
): Html {
  const chosen = text(fields.city) || 'nyc';
  return html`${notice(error, 'bad')}<p>You are joining <b>${round.name}</b>. Your name and city are fixed for the round.</p>
    <form method="post" action="/pimps"><input type="hidden" name="csrf" value="${csrf}"><table class="form">
    <tr><th><label for="name">Pimp name</label></th>
      <td><input id="name" name="name" maxlength="20" required value="${text(fields.name)}"></td></tr>
    <tr><th><label for="city">City</label></th><td><select id="city" name="city">
      ${cities.map((c) => html`<option value="${c.code}"${c.code === chosen && html` selected`}>${c.name}</option>`)}
      </select></td></tr>
    <tr><td></td><td><button>Hit the street</button></td></tr></table></form>`;
}

const row = (label: string, value: string | Html) => html`<tr><th>${label}</th><td>${value}</td></tr>`;

export function mainMenuPage(round: Round, pimp: Pimp, ranks: { city: number; national: number }, now: Date): Html {
  const { rules } = round;
  const over = now >= round.endsAt;
  const wait = secondsToNextTick(rules, now);
  const full = pimp.turns >= rules.turns.max.value;
  const holdings = (codes: AssetCode[]) => codes.map((c) => row(ASSET_LABELS[c], num(pimp.holdings[c])));
  return html`${over && notice('This round is over. These are the final standings.', 'good')}
    <table class="split"><tr><td>
      <table class="data"><caption>Your operation</caption>
        ${row(`Rank in ${pimp.cityName}`, html`<a href="/rankings/city">#${num(ranks.city)}</a>`)}
        ${row('National rank', html`<a href="/rankings/national">#${num(ranks.national)}</a>`)}
        ${row('Networth', money(pimp.netWorth))}
        ${row('Cash', money(pimp.cash))}
        ${row('Turns', `${num(pimp.turns)} of ${num(rules.turns.max.value)}`)}
        ${!over && row('Next turns', full ? 'You are maxed out'
          : `+${rules.turns.perTick.value} in ${Math.ceil(wait / 60)} min`)}
        ${holdings(['hoes', 'thugs', 'lowrider'])}
      </table></td><td>
      <table class="data"><caption>Stash</caption>${holdings(['condoms', 'medicine', 'crack', 'beer'])}</table>
      <table class="data"><caption>Hardware</caption>${holdings(['pistol', 'shotgun', 'smg', 'ak47'])}</table>
    </td></tr></table>`;
}

export function describeEntry(e: LedgerEntry): string {
  if (e.kind === 'starting_cash') return 'Starting cash';
  return `${e.kind === 'purchase' ? 'Bought' : 'Sold'} ${num(Math.abs(e.quantity_delta))} x ${ASSET_LABELS[e.asset!]}`;
}

export function storePage(
  csrf: string, store: Store, pimp: Pimp, open: boolean, done?: LedgerEntry | null, error?: string,
): Html {
  const sells = store.items.some((i) => i.sell);
  return html`<p>${store.blurb}</p>
    ${notice(done && `${describeEntry(done)} for ${money(Math.abs(done.cash_delta))}. You have ${money(done.cash_after)}.`, 'good')}
    ${notice(error, 'bad')}
    ${!open && notice('This round is over. The stores are closed.', 'bad')}
    <table class="data wide"><thead><tr><th>Item</th><th>Price</th>${sells && html`<th>Sells for</th>`}<th>You have</th>
      ${open && html`<th>How many</th>`}</tr></thead><tbody>
    ${store.items.map((item) => {
      const label = ASSET_LABELS[item.asset];
      return html`<tr><th>${label}</th><td>${money(item.buy.value)}</td>
        ${sells && html`<td>${item.sell ? money(item.sell.value) : '-'}</td>`}
        <td>${num(pimp.holdings[item.asset])}</td>
        ${open && html`<td class="act"><form method="post" action="/stores/${store.code}">
          <input type="hidden" name="csrf" value="${csrf}">
          <input type="hidden" name="request_id" value="${randomUUID()}">
          <input type="hidden" name="asset" value="${item.asset}">
          <input name="quantity" size="7" inputmode="numeric" maxlength="${num(MAX_TRADE_QUANTITY).length}" aria-label="Quantity of ${label}" required>
          <button name="side" value="buy">Buy</button>
          ${item.sell && html`<button name="side" value="sell">Sell</button>`}</form></td>`}</tr>`;
    })}</tbody></table>
    <p class="note">You can afford: ${store.items.map((i, n) => html`${n > 0 && ', '}${num(Math.floor(pimp.cash / i.buy.value))} ${ASSET_LABELS[i.asset]}`)}.</p>`;
}

export function receiptsPage(entries: LedgerEntry[]): Html {
  return html`<p>Your last ${num(entries.length)} cash movements, newest first.</p>
    <table class="data wide"><thead><tr><th>When</th><th>What</th><th>Cash</th><th>Balance</th></tr></thead><tbody>
    ${entries.map((e) => html`<tr><td>${when(e.created_at)}</td><td>${describeEntry(e)}</td>
      <td class="${e.cash_delta < 0 ? 'down' : 'up'}">${money(e.cash_delta)}</td><td>${money(e.cash_after)}</td></tr>`)}
    </tbody></table>`;
}

export function rankingsPage(rows: RankingRow[], more: boolean, pageNo: number, base: string, me: Pimp): Html {
  const national = base.endsWith('national');
  return html`<table class="data wide"><thead><tr><th>Rank</th><th>Name</th>${national && html`<th>City</th>`}
      <th>Hoes</th><th>Thugs</th><th>Low-riders</th><th>Networth</th></tr></thead><tbody>
    ${rows.map((r) => html`<tr${r.number === me.number && html` class="me"`}><td>${num(r.rank)}</td>
      <th><a href="/pimps/${r.number}">${r.name}</a> (#${r.number})</th>${national && html`<td>${r.city_name}</td>`}
      <td>${num(r.hoes)}</td><td>${num(r.thugs)}</td><td>${num(r.lowriders)}</td><td>${money(r.net_worth)}</td></tr>`)}
    </tbody></table>
    ${rows.length === 0 && html`<p>Nobody this far down.</p>`}
    <p>${pageNo > 1 && html`<a href="${base}?page=${pageNo - 1}">&laquo; Higher</a> `}
      ${more && html`<a href="${base}?page=${pageNo + 1}">Lower &raquo;</a>`}</p>`;
}

export function findPage(query: string, results: { number: number; name: string; city_name: string; net_worth: number }[]): Html {
  return html`<form method="get" action="/find"><label for="q">Name or number</label>
    <input id="q" name="q" maxlength="40" value="${query}"> <button>Find</button></form>
    ${query && (results.length === 0 ? html`<p>Nobody by that name works this game.</p>`
      : html`<table class="data wide"><thead><tr><th>Name</th><th>City</th><th>Networth</th></tr></thead><tbody>
        ${results.map((r) => html`<tr><th><a href="/pimps/${r.number}">${r.name}</a> (#${r.number})</th>
          <td>${r.city_name}</td><td>${money(r.net_worth)}</td></tr>`)}</tbody></table>`)}`;
}

export function profilePage(pimp: Pimp, ranks: { city: number; national: number }): Html {
  return html`<table class="data">
    ${row('Pimp number', `#${pimp.number}`)}${row('City', pimp.cityName)}
    ${row('City rank', `#${num(ranks.city)}`)}${row('National rank', `#${num(ranks.national)}`)}
    ${row('Networth', money(pimp.netWorth))}
    ${row('Hoes', num(pimp.holdings.hoes))}${row('Thugs', num(pimp.holdings.thugs))}
    ${row('Low-riders', num(pimp.holdings.lowrider))}</table>`;
}

export function guidePage(round: Round): Html {
  const { rules } = round;
  const tenths = (n: number) => (n % 10 ? `$${(n / 10).toFixed(2)}` : money(n / 10));
  return html`<h2>Winning</h2>
    <p>Everybody is ranked by networth. Highest when the round ends wins it.</p>
    <h2>Turns</h2>
    <p>You get ${rules.turns.perTick.value} turns every ${rules.turns.tickSeconds.value / 60} minutes, up to
      ${rules.turns.max.value}. Turns you earn while full are gone. Nothing in the game costs turns yet:
      scouting, cooking and attacks are still being built.</p>
    <h2>Networth</h2>
    <p>Cash counts at face value. So does everything below. Guns and beer count for nothing.</p>
    <table class="data"><thead><tr><th>Asset</th><th>Worth each</th></tr></thead><tbody>
    ${Object.entries(rules.netWorthTenths).map(([code, v]) => html`<tr><th>${ASSET_LABELS[code as AssetCode]}</th>
      <td>${tenths(v.value)}</td></tr>`)}</tbody></table>`;
}
