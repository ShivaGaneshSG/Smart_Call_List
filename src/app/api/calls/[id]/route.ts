import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthenticated } from '@/lib/auth';
import { getSql } from '@/lib/db';

const updateCallSchema = z.object({
  summary: z.string().max(500).nullable().optional(),
  interest: z.enum(['hot', 'warm', 'cold']).nullable().optional(),
  next_action: z.string().max(300).nullable().optional(),
  next_date: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const callId = Number(id);
  if (!Number.isInteger(callId) || callId <= 0) {
    return NextResponse.json({ error: 'Invalid call ID' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateCallSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid update payload' },
        { status: 400 }
      );
    }

    const { summary, interest, next_action, next_date } = parsed.data;
    const validNextDate =
      next_date && !Number.isNaN(Date.parse(next_date))
        ? new Date(next_date).toISOString()
        : null;

    const sql = getSql();
    await sql`
      ALTER TABLE calls
      ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS ai_edited BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS ai_failed BOOLEAN NOT NULL DEFAULT FALSE
    `;
    const updated = await sql`
      UPDATE calls
      SET
        summary = ${summary ?? null},
        interest = ${interest ?? null},
        next_action = ${next_action ?? null},
        next_date = ${validNextDate},
        ai_edited = TRUE
      WHERE id = ${callId}
      RETURNING id, lead_id, outcome, notes, summary, interest, next_action, next_date, created_at
    `;

    if (updated.length === 0) {
      return NextResponse.json({ error: 'Call not found' }, { status: 404 });
    }

    const c = updated[0];
    if (interest !== undefined && interest !== null) {
      await sql`
        UPDATE leads
        SET interest = ${interest}
        WHERE id = ${Number(c.lead_id)}
      `;
    }

    return NextResponse.json({
      call: {
        id: Number(c.id),
        lead_id: Number(c.lead_id),
        outcome: c.outcome,
        notes: String(c.notes ?? ''),
        summary: c.summary ? String(c.summary) : null,
        interest: c.interest ?? null,
        next_action: c.next_action ? String(c.next_action) : null,
        next_date: c.next_date ? new Date(c.next_date as string).toISOString() : null,
        created_at: new Date(c.created_at as string).toISOString(),
      },
    });
  } catch (err) {
    console.error('PATCH /api/calls/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update call' }, { status: 500 });
  }
}
