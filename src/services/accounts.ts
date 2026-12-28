import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { uniqueViolation, type Pool } from '../db.ts';
import { GameError } from '../domain/trade.ts';

const scryptAsync = promisify<string, Buffer, number, { N: number; r: number; p: number; maxmem: number }, Buffer>(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
export const SESSION_DAYS = 14;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: COST.maxmem,
  });
  return timingSafeEqual(actual, expected);
}

export async function registerUser(pool: Pool, email: string, password: string): Promise<number> {
  const clean = email.trim();
  if (clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw new GameError('Enter a valid e-mail address.');
  }
  if (password.length < 10) throw new GameError('Password must be at least 10 characters.');
  if (password.length > 200) throw new GameError('Password must be 200 characters or fewer.');
  const hash = await hashPassword(password);
  try {
    const { rows } = await pool.query<{ id: number }>(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id', [clean, hash]);
    return rows[0]!.id;
  } catch (err) {
    if (uniqueViolation(err)) throw new GameError('That e-mail address already has an account.');
    throw err;
  }
}

let dummyHash: Promise<string> | undefined;

/** Returns the user id, or null. Takes the same time whether or not the account exists. */
export async function authenticate(pool: Pool, email: string, password: string): Promise<number | null> {
  if (password.length > 200) return null;
  const { rows } = await pool.query<{ id: number; password_hash: string }>(
    'SELECT id, password_hash FROM users WHERE lower(email) = lower($1)', [email.trim()]);
  const user = rows[0];
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
  const ok = await verifyPassword(password, user?.password_hash ?? (await dummyHash));
  return user && ok ? user.id : null;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest();

export async function createSession(pool: Pool, userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
    [hashToken(token), userId, randomBytes(24).toString('base64url'), SESSION_DAYS]);
  return token;
}

export interface Session { userId: number; csrfToken: string }

export async function findSession(pool: Pool, token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const { rows } = await pool.query<{ user_id: number; csrf_token: string }>(
    'SELECT user_id, csrf_token FROM sessions WHERE token_hash = $1 AND expires_at > now()', [hashToken(token)]);
  return rows[0] ? { userId: rows[0].user_id, csrfToken: rows[0].csrf_token } : null;
}

export async function destroySession(pool: Pool, token: string): Promise<void> {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export function csrfMatches(session: Session, submitted: unknown): boolean {
  if (typeof submitted !== 'string') return false;
  return timingSafeEqual(hashToken(submitted), hashToken(session.csrfToken));
}
