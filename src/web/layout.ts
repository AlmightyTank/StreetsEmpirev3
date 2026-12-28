import type { Round } from '../services/rounds.ts';
import type { Pimp } from '../services/pimps.ts';
import { html, money, num, type Html } from './html.ts';

export const GAME_NAME = 'Streets Empire';

export interface Frame {
  title: string;
  round?: Round | null;
  pimp?: Pimp | null;
  csrf?: string;
}

const when = (d: Date) => `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

function statusBar(pimp: Pimp): Html {
  return html`<table class="status"><tr>
    <td>Pimp <b><a href="/pimps/${pimp.number}">${pimp.name}</a></b> (#${pimp.number})</td>
    <td>City <b>${pimp.cityName}</b></td>
    <td>Cash <b class="cash">${money(pimp.cash)}</b></td>
    <td>Turns <b>${num(pimp.turns)}</b></td>
    <td>Networth <b>${money(pimp.netWorth)}</b></td>
  </tr></table>`;
}

function leftMenu(round: Round): Html {
  return html`<h3>The Strip</h3>
    <ul>${round.rules.stores.map((s) => html`<li><a href="/stores/${s.code}">${s.name}</a></li>`)}</ul>
    <h3>Books</h3><ul><li><a href="/receipts">Receipts</a></li></ul>`;
}

function rightMenu(csrf: string): Html {
  return html`<h3>Links</h3><ul>
      <li><a href="/">Main Menu</a></li>
      <li><a href="/rankings/city">City Ranks</a></li>
      <li><a href="/rankings/national">National Ranks</a></li>
      <li><a href="/find">Find Pimp</a></li>
      <li><a href="/guide">Street Guide</a></li>
    </ul>
    <form method="post" action="/logout"><input type="hidden" name="csrf" value="${csrf}">
      <button>Log out</button></form>`;
}

export function page(frame: Frame, body: Html): string {
  const { round, pimp, csrf } = frame;
  const playing = round && pimp && csrf;
  return `<!DOCTYPE html>\n${html`<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${frame.title} - ${GAME_NAME}</title>
<link rel="stylesheet" href="/static/style.css"></head>
<body><div id="frame">
<div id="masthead"><a href="/">${GAME_NAME}</a> <small>Run the block. Keep the block.</small></div>
${playing && statusBar(pimp)}
<div id="columns">
${playing && html`<nav class="side left" aria-label="Stores">${leftMenu(round)}</nav>`}
<main><h1>${frame.title}</h1>
${body}</main>
${playing && html`<nav class="side right" aria-label="Game">${rightMenu(csrf)}</nav>`}
</div>
<div id="footer">${round
    ? html`${round.name}: ${num(round.players)} / ${num(round.playerLimit)} players. Ends ${when(round.endsAt)}.`
    : html`No round is running.`}
  Adults only. A work of satirical fiction.</div>
</div></body></html>`}`;
}

export const notice = (text: string | null | undefined, kind: 'good' | 'bad'): Html =>
  html`${text && html`<p class="notice ${kind}" role="${kind === 'bad' ? 'alert' : 'status'}">${text}</p>`}`;

export { when };
