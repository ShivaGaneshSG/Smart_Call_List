import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkRateLimit,
  recordFailedAttempt,
  resetFailedAttempts,
  setSessionCookie,
} from '@/lib/auth';

const loginSchema = z.object({
  pin: z.string().min(1, 'PIN is required').max(20),
});

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'local';
  return `pin:${ip}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid PIN format' },
        { status: 400 }
      );
    }

    const expectedPin = process.env.APP_PIN;
    if (!expectedPin) {
      return NextResponse.json({ error: 'Server PIN not configured' }, { status: 500 });
    }

    const clientKey = getClientKey(req);
    const rate = await checkRateLimit(clientKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed attempts. Try again in ${Math.ceil((rate.retryAfterSeconds ?? 60) / 60)} minute(s).`,
        },
        { status: 429 }
      );
    }

    if (parsed.data.pin !== expectedPin) {
      const attempt = await recordFailedAttempt(clientKey);
      if (attempt.locked) {
        return NextResponse.json(
          { error: 'Too many failed attempts. Locked for 15 minutes.' },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: `Incorrect PIN. ${attempt.remainingAttempts} attempt(s) remaining.` },
        { status: 401 }
      );
    }

    await resetFailedAttempts(clientKey);
    await setSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
