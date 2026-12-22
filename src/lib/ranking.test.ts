import { describe, expect, it } from 'vitest';
import { rankLeads } from './ranking';
import { Lead } from './types';

const NOW = new Date('2026-12-21T10:00:00.000Z'); // 3:30 PM IST

function makeLead(overrides: Partial<Lead> & { id: number }): Lead {
  return {
    name: `Lead ${overrides.id}`,
    phone: '******0001',
    loan_amount: 300000,
    source: 'Website',
    status: 'new',
    opted_out: false,
    follow_up_at: null,
    interest: null,
    last_contacted_at: null,
    last_outcome: null,
    created_at: NOW.toISOString(),
    ...overrides,
  };
}

function minsFromNow(mins: number): string {
  return new Date(NOW.getTime() + mins * 60 * 1000).toISOString();
}

describe('rankLeads', () => {
  it('excludes not_interested and opted_out leads', () => {
    const leads: Lead[] = [
      makeLead({ id: 1, status: 'not_interested' }),
      makeLead({ id: 2, opted_out: true, interest: 'hot' }),
      makeLead({ id: 3, status: 'new' }),
    ];
    const ranked = rankLeads(leads, NOW);
    expect(ranked.map((l) => l.id)).toEqual([3]);
  });

  it('excludes future call-backs beyond 30 min and recent no-answers (<4h)', () => {
    const leads: Lead[] = [
      makeLead({ id: 1, status: 'call_back', follow_up_at: minsFromNow(45) }),
      makeLead({
        id: 2,
        status: 'contacted',
        last_outcome: 'no_answer',
        last_contacted_at: minsFromNow(-120), // 2h ago
      }),
      makeLead({ id: 3, status: 'new' }),
    ];
    const ranked = rankLeads(leads, NOW);
    expect(ranked.map((l) => l.id)).toEqual([3]);
  });

  it('orders all 7 tiers in exact priority order', () => {
    const leads: Lead[] = [
      makeLead({ id: 7, status: 'contacted', interest: 'cold', last_contacted_at: minsFromNow(-600) }),
      makeLead({
        id: 6,
        status: 'contacted',
        last_outcome: 'no_answer',
        last_contacted_at: minsFromNow(-300), // 5h ago
      }),
      makeLead({ id: 5, status: 'new' }),
      makeLead({ id: 4, status: 'contacted', interest: 'warm', last_contacted_at: minsFromNow(-300) }),
      makeLead({ id: 3, status: 'contacted', interest: 'hot', last_contacted_at: minsFromNow(-300) }),
      makeLead({ id: 2, status: 'call_back', follow_up_at: minsFromNow(15) }),
      makeLead({ id: 1, status: 'call_back', follow_up_at: minsFromNow(-30) }),
    ];
    const ranked = rankLeads(leads, NOW);
    expect(ranked.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(ranked.map((l) => l.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('orders overdue call-backs oldest first', () => {
    const leads: Lead[] = [
      makeLead({ id: 1, status: 'call_back', follow_up_at: minsFromNow(-10), interest: 'hot' }),
      makeLead({ id: 2, status: 'call_back', follow_up_at: minsFromNow(-90), interest: 'cold' }),
    ];
    const ranked = rankLeads(leads, NOW);
    expect(ranked.map((l) => l.id)).toEqual([2, 1]);
  });

  it('breaks ties by higher interest, longest since last contact, higher amount, then ID', () => {
    const leads: Lead[] = [
      // Same tier (2: call-back within 30m)
      makeLead({
        id: 10,
        status: 'call_back',
        follow_up_at: minsFromNow(10),
        interest: 'warm',
        last_contacted_at: minsFromNow(-100),
        loan_amount: 500000,
      }),
      makeLead({
        id: 11,
        status: 'call_back',
        follow_up_at: minsFromNow(20),
        interest: 'hot',
        last_contacted_at: minsFromNow(-50),
        loan_amount: 200000,
      }),
      // Same tier (5: new), tie on interest (null) & last_contacted_at (null) -> higher amount wins
      makeLead({ id: 12, status: 'new', loan_amount: 200000 }),
      makeLead({ id: 13, status: 'new', loan_amount: 600000 }),
      // Same amount -> lower ID wins
      makeLead({ id: 15, status: 'new', loan_amount: 100000 }),
      makeLead({ id: 14, status: 'new', loan_amount: 100000 }),
    ];
    const ranked = rankLeads(leads, NOW);
    expect(ranked.map((l) => l.id)).toEqual([11, 10, 13, 12, 14, 15]);
  });
});
