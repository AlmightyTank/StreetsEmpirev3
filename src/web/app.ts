import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { Pool } from '../db.ts';
import { findStore, GameError, parseQuantity } from '../domain/trade.ts';
import {
  authenticate, createSession, csrfMatches, destroySession, findSession, registerUser, SESSION_DAYS, type Session,
} from '../services/accounts.ts';
import {
  createPimp, findByNumber, findUserPimp, ledgerEntry, ledgerHistory, listCities, rankings, ranksOf,
  searchPimps, trade, type Pimp,
} from '../services/pimps.ts';
import { currentRound, type Round } from '../services/rounds.ts';
import { html, type Html } from './html.ts';
import { notice, page } from './layout.ts';
import * as pages from './pages.ts';

export interface AppOptions {
  pool: Pool;
  now?: () => Date;
  cookieSecure?: boolean;
  trustProxy?: boolean;
  logger?: boolean;
  /** Requests per minute per address: overall, and for log-in and sign-up */
  limits?: { all: number; auth: number };
}

const COOKIE = 'se_session';
type Fields = Record<string, unknown>;
const body = (req: FastifyRequest): Fields => (req.body as Fields | undefined) ?? {};
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

interface Player { session: Session; round: Round; pimp: Pimp }

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const { pool } = opts;
  const now = opts.now ?? (() => new Date());
  const limits = opts.limits ?? { all: 240, auth: 10 };
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: opts.trustProxy ?? false, bodyLimit: 16 * 1024 });

  await app.register(cookie);
  await app.register(formbody);
  await app.register(rateLimit, { max: limits.all, timeWindow: '1 minute' });
  await app.register(fastifyStatic, {
    root: fileURLToPath(new URL('../../public/', import.meta.url)), prefix: '/static/', maxAge: '1h',
  });

  app.addHook('onRequest', async (req, reply) => {
    reply.headers({
      'content-security-policy':
        "default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    });
    if (!req.url.startsWith('/static/')) reply.header('cache-control', 'no-store');
    // Browsers send this header themselves; it stops other sites posting to log-in and sign-up too.
    const site = req.headers['sec-fetch-site'];
    if (req.method === 'POST' && site !== undefined && site !== 'same-origin' && site !== 'none') {
      return send(reply, 403, { title: 'Not from here' }, html`<p>That request came from another site.</p>`);
    }
  });

  function send(reply: FastifyReply, status: number, frame: Parameters<typeof page>[0], content: Html) {
    return reply.code(status).type('text/html; charset=utf-8').send(page(frame, content));
  }

  app.setErrorHandler(async (err: Error & { statusCode?: number }, req, reply) => {
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    if (status === 500) {
      req.log.error(err);
      if (!opts.logger) console.error(err);
    }
    const message = status === 429 ? 'Slow down. Try again in a minute.'
      : status === 500 ? 'Something broke on our end. Nothing was changed.' : 'That request made no sense.';
    return send(reply, status, { title: status === 429 ? 'Easy there' : 'Trouble' }, notice(message, 'bad'));
  });
  app.setNotFoundHandler((_req, reply) =>
    send(reply, 404, { title: 'Dead end' }, html`<p>There is nothing on this corner. <a href="/">Go back</a>.</p>`));

  /** The signed-in user's session; otherwise sends them to log in. */
  async function requireSession(req: FastifyRequest, reply: FastifyReply): Promise<Session | null> {
    const session = await findSession(pool, req.cookies[COOKIE]);
    if (!session) { reply.redirect('/login', 303); return null; }
    if (req.method === 'POST' && !csrfMatches(session, body(req).csrf)) {
      send(reply, 403, { title: 'Expired form' }, html`<p>That form is out of date. <a href="/">Start again</a>.</p>`);
      return null;
    }
    return session;
  }

  /** Session, round and pimp; sends the user wherever they can get the missing piece. */
  async function requirePlayer(req: FastifyRequest, reply: FastifyReply): Promise<Player | null> {
    const session = await requireSession(req, reply);
    if (!session) return null;
    const round = await currentRound(pool, now());
    const pimp = round && await findUserPimp(pool, round, session.userId, now());
    if (!round || !pimp) { reply.redirect('/pimps/new', 303); return null; }
    return { session, round, pimp };
  }

  const frame = (title: string, p: Player) => ({ title, round: p.round, pimp: p.pimp, csrf: p.session.csrfToken });

  async function logIn(reply: FastifyReply, userId: number) {
    const token = await createSession(pool, userId);
    reply.setCookie(COOKIE, token, {
      path: '/', httpOnly: true, sameSite: 'lax', secure: opts.cookieSecure ?? false, maxAge: SESSION_DAYS * 86_400,
    });
    return reply.redirect('/', 303);
  }

  const authLimit = { config: { rateLimit: { max: limits.auth, timeWindow: '1 minute' } } };

  app.get('/', async (req, reply) => {
    if (!(await findSession(pool, req.cookies[COOKIE]))) {
      const round = await currentRound(pool, now());
      return send(reply, 200, { title: 'Welcome', round }, pages.welcomePage(round));
    }
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    return send(reply, 200, frame('Main Menu', p),
      pages.mainMenuPage(p.round, p.pimp, await ranksOf(pool, p.round, p.pimp), now()));
  });

  app.get('/register', async (_req, reply) => send(reply, 200, { title: 'Sign up' }, pages.registerPage()));
  app.post('/register', authLimit, async (req, reply) => {
    const f = body(req);
    try {
      if (f.adult !== 'yes') throw new GameError('You must be 18 or older to play.');
      return await logIn(reply, await registerUser(pool, str(f.email), str(f.password)));
    } catch (err) {
      if (!(err instanceof GameError)) throw err;
      return send(reply, 400, { title: 'Sign up' }, pages.registerPage(err.message, f));
    }
  });

  app.get('/login', async (_req, reply) => send(reply, 200, { title: 'Log in' }, pages.loginPage()));
  app.post('/login', authLimit, async (req, reply) => {
    const f = body(req);
    const userId = await authenticate(pool, str(f.email), str(f.password));
    if (userId === null) {
      return send(reply, 401, { title: 'Log in' }, pages.loginPage('Wrong e-mail or password.', f));
    }
    return logIn(reply, userId);
  });
  app.post('/logout', async (req, reply) => {
    if (!(await requireSession(req, reply))) return reply;
    await destroySession(pool, req.cookies[COOKIE]!);
    return reply.clearCookie(COOKIE, { path: '/' }).redirect('/', 303);
  });

  app.get('/pimps/new', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return reply;
    const round = await currentRound(pool, now());
    if (round && await findUserPimp(pool, round, session.userId, now())) return reply.redirect('/', 303);
    if (!round || now() >= round.endsAt) {
      return send(reply, 200, { title: 'Between rounds', round },
        html`<p>No round is open right now. Come back when the next one starts.</p>`);
    }
    return send(reply, 200, { title: 'New pimp', round },
      pages.createPimpPage(session.csrfToken, round, await listCities(pool)));
  });
  app.post('/pimps', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return reply;
    const round = await currentRound(pool, now());
    if (!round) return reply.redirect('/pimps/new', 303);
    const f = body(req);
    try {
      await createPimp(pool, round, session.userId, str(f.name).trim(), str(f.city), now());
      return reply.redirect('/', 303);
    } catch (err) {
      if (!(err instanceof GameError)) throw err;
      return send(reply, 400, { title: 'New pimp', round },
        pages.createPimpPage(session.csrfToken, round, await listCities(pool), err.message, f));
    }
  });
  app.get<{ Params: { number: string } }>('/pimps/:number', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    const other = await findByNumber(pool, p.round, Number(req.params.number));
    if (!other) return reply.callNotFound();
    return send(reply, 200, frame(other.name, p), pages.profilePage(other, await ranksOf(pool, p.round, other)));
  });

  app.get<{ Params: { code: string }; Querystring: { done?: string } }>('/stores/:code', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    const store = findStore(p.round.rules, req.params.code);
    if (!store) return reply.callNotFound();
    const doneId = /^\d{1,15}$/.test(str(req.query.done)) ? Number(req.query.done) : null;
    const done = doneId === null ? null : await ledgerEntry(pool, p.pimp.id, doneId);
    return send(reply, 200, frame(store.name, p),
      pages.storePage(p.session.csrfToken, store, p.pimp, now() < p.round.endsAt, done));
  });
  app.post<{ Params: { code: string } }>('/stores/:code', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    const store = findStore(p.round.rules, req.params.code);
    if (!store) return reply.callNotFound();
    const f = body(req);
    try {
      if (f.side !== 'buy' && f.side !== 'sell') throw new GameError('Buy or sell?');
      const { ledgerId } = await trade(pool, p.round, p.pimp.id, {
        requestId: str(f.request_id), store: store.code, asset: str(f.asset), side: f.side,
        quantity: parseQuantity(f.quantity),
      }, now());
      return reply.redirect(`/stores/${store.code}?done=${ledgerId}`, 303);
    } catch (err) {
      if (!(err instanceof GameError)) throw err;
      return send(reply, 400, frame(store.name, p),
        pages.storePage(p.session.csrfToken, store, p.pimp, now() < p.round.endsAt, null, err.message));
    }
  });

  app.get('/receipts', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    return send(reply, 200, frame('Receipts', p), pages.receiptsPage(await ledgerHistory(pool, p.pimp.id)));
  });

  for (const scope of ['city', 'national'] as const) {
    app.get<{ Querystring: { page?: string } }>(`/rankings/${scope}`, async (req, reply) => {
      const p = await requirePlayer(req, reply);
      if (!p) return reply;
      const pageNo = /^[1-9]\d{0,5}$/.test(str(req.query.page)) ? Number(req.query.page) : 1;
      const { rows, more } = await rankings(pool, p.round, scope === 'city' ? p.pimp.city : null, pageNo);
      return send(reply, 200, frame(scope === 'city' ? `${p.pimp.cityName} Ranks` : 'National Ranks', p),
        pages.rankingsPage(rows, more, pageNo, `/rankings/${scope}`, p.pimp));
    });
  }

  app.get<{ Querystring: { q?: string } }>('/find', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    const q = str(req.query.q).trim();
    return send(reply, 200, frame('Find Pimp', p), pages.findPage(q, await searchPimps(pool, p.round, q)));
  });

  app.get('/guide', async (req, reply) => {
    const p = await requirePlayer(req, reply);
    if (!p) return reply;
    return send(reply, 200, frame('Street Guide', p), pages.guidePage(p.round));
  });

  return app;
}
