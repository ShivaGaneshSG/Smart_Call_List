import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthenticated } from '@/lib/auth';
import { getSql, maskPhone } from '@/lib/db';
import { CallLog, LeadStatus } from '@/lib/types';

const createCallSchema = z
  .object({
    outcome: z.enum(['answered', 'no_answer', 'call_back', 'not_interested']),
    notes: z.string().max(2000).default(''),
    follow_up_at: z.string().nullable().optional(),
    opted_out: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (data.outcome === 'call_back') {
        return Boolean(data.follow_up_at && !Number.isNaN(Date.parse(data.follow_up_at)));
      }
      return true;
    },
    { message: 'Follow-up date and time are required for Call back', path: ['follow_up_at'] }
  );

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return NextResponse.json({ error: 'Invalid lead ID' }, { status: 400 });
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, lead_id, outcome, notes, summary, interest, next_action, next_date, created_at
      FROM calls
      WHERE lead_id = ${leadId}
      ORDER BY created_at DESC, id DESC
    `;

    const calls: CallLog[] = rows.map((r) => ({
      id: Number(r.id),
      lead_id: Number(r.lead_id),
      outcome: r.outcome as CallLog['outcome'],
      notes: String(r.notes ?? ''),
      summary: r.summary ? String(r.summary) : null,
      interest: (r.interest as CallLog['interest']) ?? null,
      next_action: r.next_action ? String(r.next_action) : null,
      next_date: r.next_date ? new Date(r.next_date as string).toISOString() : null,
      created_at: new Date(r.created_at as string).toISOString(),
    }));

    return NextResponse.json({ calls });
  } catch (err) {
    console.error('GET /api/leads/[id]/calls error:', err);
    return NextResponse.json({ error: 'Failed to load call history' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return NextResponse.json({ error: 'Invalid lead ID' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = createCallSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid call payload' },
        { status: 400 }
      );
    }

    const { outcome, notes, follow_up_at, opted_out } = parsed.data;
    const nextDate = outcome === 'call_back' && follow_up_at ? new Date(follow_up_at).toISOString() : null;

    let nextStatus: LeadStatus = 'contacted';
    if (outcome === 'call_back') nextStatus = 'call_back';
    if (outcome === 'not_interested') nextStatus = 'not_interested';

    const sql = getSql();
    const insertedCall = await sql`
      INSERT INTO calls (lead_id, outcome, notes, next_date)
      VALUES (${leadId}, ${outcome}, ${notes}, ${nextDate})
      RETURNING id, lead_id, outcome, notes, summary, interest, next_action, next_date, created_at
    `;

    const updatedLead = await sql`
      UPDATE leads
      SET
        status = ${nextStatus},
        opted_out = ${opted_out},
        follow_up_at = ${nextDate},
        last_contacted_at = NOW(),
        last_outcome = ${outcome}
      WHERE id = ${leadId}
      RETURNING id, name, phone, loan_amount, source, status, opted_out,
                follow_up_at, interest, last_contacted_at, last_outcome, created_at
    `;

    if (updatedLead.length === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const c = insertedCall[0];
    const l = updatedLead[0];

    return NextResponse.json({
      call: {
        id: Number(c.id),
        lead_id: Number(c.lead_id),
        outcome: c.outcome,
        notes: String(c.notes ?? ''),
        summary: null,
        interest: null,
        next_action: null,
        next_date: c.next_date ? new Date(c.next_date as string).toISOString() : null,
        created_at: new Date(c.created_at as string).toISOString(),
      },
      lead: {
        id: Number(l.id),
        name: String(l.name),
        phone: maskPhone(String(l.phone)),
        loan_amount: Number(l.loan_amount),
        source: String(l.source),
        status: l.status,
        opted_out: Boolean(l.opted_out),
        follow_up_at: l.follow_up_at ? new Date(l.follow_up_at as string).toISOString() : null,
        interest: l.interest ?? null,
        last_contacted_at: l.last_contacted_at
          ? new Date(l.last_contacted_at as string).toISOString()
          : null,
        last_outcome: l.last_outcome ?? null,
        created_at: new Date(l.created_at as string).toISOString(),
      },
    });
  } catch (err) {
    console.error('POST /api/leads/[id]/calls error:', err);
    return NextResponse.json({ error: 'Failed to save call' }, { status: 500 });
  }
}
