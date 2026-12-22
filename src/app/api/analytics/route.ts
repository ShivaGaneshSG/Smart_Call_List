import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthenticated } from '@/lib/auth';
import { getSql, maskPhone } from '@/lib/db';
import { aggregateAnalytics, AnalyticsCallRow, getISTDateRange } from '@/lib/analytics';
import { Lead } from '@/lib/types';

const querySchema = z
  .object({
    range: z.enum(['today', '7d', '30d', 'custom']).default('7d'),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine(
    (data) => {
      if (data.range === 'custom') {
        return Boolean(data.from && data.to);
      }
      return true;
    },
    { message: 'from and to dates (YYYY-MM-DD) are required for custom range' }
  );

export async function GET(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({
    range: searchParams.get('range') || '7d',
    from: searchParams.get('from') || undefined,
    to: searchParams.get('to') || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' },
      { status: 400 }
    );
  }

  try {
    const sql = getSql();
    await sql`
      ALTER TABLE calls
      ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS ai_edited BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS ai_failed BOOLEAN NOT NULL DEFAULT FALSE
    `;

    const [callRows, leadRows] = await Promise.all([
      sql`
        SELECT id, lead_id, outcome, summary, ai_generated, ai_edited, ai_failed, created_at
        FROM calls
        ORDER BY created_at ASC
      `,
      sql`
        SELECT id, name, phone, loan_amount, source, status, opted_out,
               follow_up_at, interest, last_contacted_at, last_outcome, created_at
        FROM leads
      `,
    ]);

    const calls: AnalyticsCallRow[] = callRows.map((r) => ({
      id: Number(r.id),
      lead_id: Number(r.lead_id),
      outcome: r.outcome as AnalyticsCallRow['outcome'],
      summary: r.summary ? String(r.summary) : null,
      ai_generated: Boolean(r.ai_generated),
      ai_edited: Boolean(r.ai_edited),
      ai_failed: Boolean(r.ai_failed),
      created_at: new Date(r.created_at as string).toISOString(),
    }));

    const leads: Lead[] = leadRows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      phone: maskPhone(String(r.phone)),
      loan_amount: Number(r.loan_amount),
      source: String(r.source),
      status: r.status as Lead['status'],
      opted_out: Boolean(r.opted_out),
      follow_up_at: r.follow_up_at ? new Date(r.follow_up_at as string).toISOString() : null,
      interest: (r.interest as Lead['interest']) ?? null,
      last_contacted_at: r.last_contacted_at
        ? new Date(r.last_contacted_at as string).toISOString()
        : null,
      last_outcome: (r.last_outcome as Lead['last_outcome']) ?? null,
      created_at: new Date(r.created_at as string).toISOString(),
    }));

    const { start, end, prevStart, prevEnd } = getISTDateRange(
      parsed.data.range,
      parsed.data.from,
      parsed.data.to
    );

    const analytics = aggregateAnalytics(calls, leads, start, end, prevStart, prevEnd);
    return NextResponse.json(analytics);
  } catch (err) {
    console.error('GET /api/analytics error:', err);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
