import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type { Pool } from '../src/db.ts';
import { buildApp } from '../src/web/app.ts';
import { minutesIn, openRound, ROUND_END, testDatabase } from './helpers.ts';

let pool: Pool;
let drop: () => Promise<void>;
let app: FastifyInstance;
let clock = minutesIn(0);
const PASSWORD = 'a long enough one';

before(async () => {
  ({ pool, drop } = await testDatabase());
  await openRound(pool);
  app = await buildApp({ pool, now: () => clock, limits: { all: 10_000, auth: 10_000 } });
});
after(async () => { await app.close(); await drop(); });

/** A minimal browser: keeps cookies, reads hidden fields from the last page. */
class Browser {
  cookie = '';
  html = '';
  status = 0;
  location = '';
  headers: Record<string, unknown> = {};
  async request(method: 'GET' | 'POST', url: string, fields?: Record<string, string>, headers: Record<string, string> = {}) {
    const res = await app.inject({
      method, url, headers: {
        ...(this.cookie && { cookie: this.cookie }),
        ...(fields && { 'content-type': 'application/x-www-form-urlencoded' }), ...headers,
      },
      ...(fields && { payload: new URLSearchParams(fields).toString() }),
    });
    for (const c of res.cookies) this.cookie = c.value ? `${c.name}=${c.value}` : '';
    this.status = res.statusCode; this.html = res.body; this.headers = res.headers;
    this.location = String(res.headers.location ?? '');
    return this;
  }
  get(url: string) { return this.request('GET', url); }
  post(url: string, fields: Record<string, string>, headers?: Record<string, string>) { return this.request('POST', url, fields, headers); }
  async follow() { while (this.status === 303) await this.get(this.location); return this; }
  hidden(name: string) { return new RegExp(`name="${name}" value="([^"]+)"`).exec(this.html)?.[1] ?? ''; }
}

async function join(name: string): Promise<Browser> {
  const b = new Browser();
  await b.post('/register', { email: `${name}@example.com`, password: PASSWORD, adult: 'yes' });
  await b.follow();
  await b.post('/pimps', { csrf: b.hidden('csrf'), name, city: 'nyc' });
  return b.follow();
}

test('sign up, create a pimp, shop, log out, log back in: everything is still there', async () => {
  const b = new Browser();
  await b.get('/');
  assert.match(b.html, /Sign up/);
  await b.post('/register', { email: 'full@example.com', password: PASSWORD, adult: 'yes' });
  await b.follow();
  assert.match(b.html, /New pimp/);
  await b.post('/pimps', { csrf: b.hidden('csrf'), name: 'Full_Loop', city: 'miami' });
  await b.follow();
  assert.match(b.html, /Main Menu/);
  assert.match(b.html, /\$10,000/);
  await b.get('/stores/guns');
  await b.post('/stores/guns', { csrf: b.hidden('csrf'), request_id: b.hidden('request_id'), asset: 'ak47', side: 'buy', quantity: '1' });
  await b.follow();
  assert.match(b.html, /Bought 1 x AK-47s for \$5,500\. You have \$4,500\./);
  await b.post('/logout', { csrf: b.hidden('csrf') });
  await b.get('/receipts');
  assert.equal(b.location, '/login');
  await b.post('/login', { email: 'full@example.com', password: PASSWORD });
  await b.follow();
  assert.match(b.html, /\$4,500/);
  await b.get('/receipts');
  assert.match(b.html, /-\$5,500/);
});

test('every link and page in the game works; nothing is a dead button', async () => {
  const b = await join('crawler');
  const seen = new Set<string>();
  const queue = ['/'];
  while (queue.length) {
    const url = queue.pop()!;
    if (seen.has(url)) continue;
    seen.add(url);
    await b.get(url);
    assert.equal(b.status, 200, url);
    for (const m of b.html.matchAll(/(?:href|action)="(\/[^"]*)"/g)) {
      if (m[1] !== '/logout') queue.push(m[1]!.replaceAll('&amp;', '&'));
    }
  }
  for (const must of ['/stores/corner', '/stores/guns', '/stores/rides', '/stores/van', '/guide', '/find',
    '/receipts', '/rankings/city', '/rankings/national', '/static/style.css']) assert.ok(seen.has(must), must);
});

test('players see each other in rankings, search and profiles', async () => {
  const a = await join('visible_a');
  await join('visible_b');
  await a.get('/rankings/national');
  assert.match(a.html, /visible_b/);
  await a.get('/find?q=visible_b');
  const link = /href="(\/pimps\/\d+)">visible_b/.exec(a.html)![1]!;
  await a.get(link);
  assert.equal(a.status, 200);
  assert.match(a.html, /<h1>visible_b<\/h1>/);
  // Rivals' cash and guns are not on their profile.
  assert.doesNotMatch(/<main>[\s\S]*<\/main>/.exec(a.html)![0], /AK-47|Cash/);
});

test('tampered prices, items and quantities are ignored or refused', async () => {
  const b = await join('cheater');
  await b.get('/stores/corner');
  const base = { csrf: b.hidden('csrf'), asset: 'condoms', side: 'buy', quantity: '1' };
  const id = () => crypto.randomUUID();
  for (const bad of [{ quantity: '-100' }, { quantity: '1e5' }, { asset: 'hoes' }, { asset: 'ak47' }, { side: 'gift' }, { quantity: '10001' }]) {
    await b.post('/stores/corner', { ...base, request_id: id(), ...bad });
    assert.equal(b.status, 400, JSON.stringify(bad));
  }
  await b.post('/stores/corner', { ...base, request_id: id(), price: '0', unit_price: '0', cash: '999999' });
  await b.follow();
  assert.match(b.html, /You have \$9,999\./);
});

test('refreshing a submitted form does not buy twice', async () => {
  const b = await join('refresher');
  await b.get('/stores/corner');
  const form = { csrf: b.hidden('csrf'), request_id: b.hidden('request_id'), asset: 'condoms', side: 'buy', quantity: '100' };
  await b.post('/stores/corner', form);
  await b.post('/stores/corner', form);
  await b.follow();
  assert.match(b.html, /You have \$9,900\./);
});

test('forms need the right token and must come from this site', async () => {
  const b = await join('csrf');
  await b.get('/stores/corner');
  const form = { csrf: 'wrong', request_id: b.hidden('request_id'), asset: 'condoms', side: 'buy', quantity: '1' };
  assert.equal((await b.post('/stores/corner', form)).status, 403);
  assert.equal((await b.post('/login', { email: 'x', password: 'y' }, { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test("one player cannot see another's receipts", async () => {
  const a = await join('owner');
  await a.get('/stores/corner');
  await a.post('/stores/corner', { csrf: a.hidden('csrf'), request_id: a.hidden('request_id'), asset: 'condoms', side: 'buy', quantity: '7' });
  const b = await join('snoop');
  await b.get(a.location);
  assert.equal(b.status, 200);
  assert.doesNotMatch(b.html, /Bought 7/);
});

test('sign-up needs the age box and a decent password; typed values are escaped', async () => {
  const b = new Browser();
  await b.post('/register', { email: '"><script>x</script>', password: PASSWORD, adult: 'yes' });
  assert.equal(b.status, 400);
  assert.doesNotMatch(b.html, /<script>/);
  assert.match((await b.post('/register', { email: 'kid@example.com', password: PASSWORD })).html, /18 or older/);
  assert.match((await b.post('/register', { email: 'k@example.com', password: 'short', adult: 'yes' })).html, /at least 10/);
});

test('session cookies are HttpOnly and pages carry a strict policy', async () => {
  const b = new Browser();
  await b.post('/register', { email: 'cookie@example.com', password: PASSWORD, adult: 'yes' });
  assert.match(String(b.headers['set-cookie']), /HttpOnly; SameSite=Lax/);
  assert.match(String(b.headers['content-security-policy']), /default-src 'none'/);
  const { rows } = await pool.query('SELECT 1 FROM sessions WHERE token_hash = $1', [Buffer.from(b.cookie.split('=')[1]!)]);
  assert.equal(rows.length, 0, 'raw token must not be stored');
});

test('log-in attempts are rate limited', async () => {
  const limited = await buildApp({ pool, now: () => clock, limits: { all: 100, auth: 3 } });
  const attempt = () => limited.inject({
    method: 'POST', url: '/login', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'email=a&password=b' });
  const codes = [];
  for (let i = 0; i < 5; i += 1) codes.push((await attempt()).statusCode);
  await limited.close();
  assert.deepEqual(codes, [401, 401, 401, 429, 429]);
});

test('odd addresses give a 404, not a crash', async () => {
  const b = await join('lost');
  for (const url of ['/nope', '/stores/nope', '/pimps/999999', '/pimps/abc', '/pimps/99999999999999']) {
    assert.equal((await b.get(url)).status, 404, url);
  }
  assert.equal((await b.get('/stores/corner?done=abc&done=1')).status, 200);
});

test('after the round ends, standings stay up and the stores close', async () => {
  const b = await join('finisher');
  clock = ROUND_END;
  try {
    assert.match((await b.get('/')).html, /round is over/);
    await b.get('/stores/corner');
    assert.match(b.html, /stores are closed/);
    assert.doesNotMatch(b.html, /value="buy"/);
  } finally { clock = minutesIn(0); }
});
