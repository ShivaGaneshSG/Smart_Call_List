import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSql, maskPhone } from '@/lib/db';
import { rankLeads } from '@/lib/ranking';
import { Lead } from '@/lib/types';

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, phone, loan_amount, source, status, opted_out,
             follow_up_at, interest, last_contacted_at, last_outcome, created_at
      FROM leads
      ORDER BY id ASC
    `;

    const leads: Lead[] = rows.map((r) => ({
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

    const queue = rankLeads(leads);
    return NextResponse.json({ queue, leads });
  } catch (err) {
    console.error('GET /api/leads error:', err);
    return NextResponse.json({ error: 'Failed to load leads' }, { status: 500 });
  }
}
