import { describe, expect, it } from 'vitest';
import { aggregateAnalytics, AnalyticsCallRow, getISTDateRange } from './analytics';
import { Lead } from './types';

const NOW = new Date('2026-12-22T10:00:00.000Z'); // 3:30 PM IST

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

describe('aggregateAnalytics', () => {
  it('computes KPIs, % change, source performance, and AI usage', () => {
    const leads: Lead[] = [
      makeLead({ id: 1, source: 'Website', interest: 'hot', status: 'call_back', follow_up_at: '2026-12-22T09:00:00.000Z' }),
      makeLead({ id: 2, source: 'Referral', interest: 'warm', status: 'contacted' }),
    ];

    const calls: AnalyticsCallRow[] = [
      // Current period (today)
      { id: 1, lead_id: 1, outcome: 'answered', summary: 'Interested', ai_generated: true, ai_edited: true, ai_failed: false, created_at: '2026-12-22T08:00:00.000Z' },
      { id: 2, lead_id: 2, outcome: 'no_answer', summary: null, ai_generated: false, ai_edited: false, ai_failed: true, created_at: '2026-12-22T09:00:00.000Z' },
      // Previous period (yesterday)
      { id: 3, lead_id: 1, outcome: 'answered', summary: null, ai_generated: false, ai_edited: false, ai_failed: false, created_at: '2026-12-21T08:00:00.000Z' },
    ];

    const { start, end, prevStart, prevEnd } = getISTDateRange('today', undefined, undefined, NOW);
    const result = aggregateAnalytics(calls, leads, start, end, prevStart, prevEnd, NOW);

    expect(result.kpis.totalCalls.value).toBe(2);
    expect(result.kpis.totalCalls.prevValue).toBe(1);
    expect(result.kpis.totalCalls.changePct).toBe(100);
    expect(result.kpis.answeredRate.value).toBe(50);
    expect(result.kpis.overdueCallbacksNow).toBe(1);
    expect(result.aiUsage).toEqual({ generated: 1, edited: 1, failed: 1 });
    expect(result.sourcePerformance.find((s) => s.source === 'Website')?.answeredRate).toBe(100);
  });

  it('handles empty ranges gracefully', () => {
    const { start, end, prevStart, prevEnd } = getISTDateRange('7d', undefined, undefined, NOW);
    const result = aggregateAnalytics([], [], start, end, prevStart, prevEnd, NOW);

    expect(result.kpis.totalCalls.value).toBe(0);
    expect(result.kpis.answeredRate.value).toBe(0);
    expect(result.callsPerDay).toEqual([]);
    expect(result.topPendingFollowUps).toEqual([]);
  });
});
