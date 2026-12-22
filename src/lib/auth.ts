import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getSql } from './db';

const COOKIE_NAME = 'scl_session';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET environment variable is not set');
  }
  return secret;
}

function signPayload(payload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function createSessionToken(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ role: 'telecaller', exp })).toString('base64url');
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = signPayload(payload);

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = createSessionToken();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function checkRateLimit(clientKey: string): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  const sql = getSql();
  const rows = await sql`
    SELECT failed_count, locked_until
    FROM auth_attempts
    WHERE client_key = ${clientKey}
  `;
  if (rows.length === 0) return { allowed: true };

  const row = rows[0] as { failed_count: number; locked_until: string | null };
  if (row.locked_until) {
    const lockedUntil = new Date(row.locked_until).getTime();
    const now = Date.now();
    if (lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((lockedUntil - now) / 1000),
      };
    }
  }
  return { allowed: true };
}

export async function recordFailedAttempt(clientKey: string): Promise<{
  locked: boolean;
  remainingAttempts: number;
}> {
  const sql = getSql();
  const rows = await sql`
    INSERT INTO auth_attempts (client_key, failed_count, locked_until, updated_at)
    VALUES (${clientKey}, 1, NULL, NOW())
    ON CONFLICT (client_key) DO UPDATE SET
      failed_count = CASE
        WHEN auth_attempts.locked_until IS NOT NULL AND auth_attempts.locked_until <= NOW()
        THEN 1
        ELSE auth_attempts.failed_count + 1
      END,
      locked_until = CASE
        WHEN (
          CASE
            WHEN auth_attempts.locked_until IS NOT NULL AND auth_attempts.locked_until <= NOW()
            THEN 1
            ELSE auth_attempts.failed_count + 1
          END
        ) >= ${MAX_FAILED_ATTEMPTS}
        THEN NOW() + (${LOCKOUT_MINUTES} || ' minutes')::interval
        ELSE NULL
      END,
      updated_at = NOW()
    RETURNING failed_count, locked_until
  `;

  const row = rows[0] as { failed_count: number; locked_until: string | null };
  return {
    locked: Boolean(row.locked_until),
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - row.failed_count),
  };
}

export async function resetFailedAttempts(clientKey: string): Promise<void> {
  const sql = getSql();
  await sql`DELETE FROM auth_attempts WHERE client_key = ${clientKey}`;
}
