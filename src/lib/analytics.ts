import { CallOutcome, InterestLevel, Lead } from './types';

export type AnalyticsRange = 'today' | '7d' | '30d' | 'custom';

export interface AnalyticsCallRow {
  id: number;
  lead_id: number;
  outcome: CallOutcome;
  summary: string | null;
  ai_generated?: boolean;
  ai_edited?: boolean;
  ai_failed?: boolean;
  created_at: string;
}

export interface KpiMetric {
  value: number;
  prevValue: number;
  changePct: number | null;
}

export interface AnalyticsResult {
  kpis: {
    totalCalls: KpiMetric;
    answeredRate: KpiMetric;
    callbacksScheduled: KpiMetric;
    notInterestedCount: KpiMetric;
    overdueCallbacksNow: number;
  };
  callsPerDay: Array<{
    date: string;
    answered: number;
    no_answer: number;
    call_back: number;
    not_interested: number;
  }>;
  outcomeBreakdown: Array<{ name: string; outcome: CallOutcome; value: number }>;
  interestMix: Array<{ name: string; interest: InterestLevel; value: number }>;
  topPendingFollowUps: Array<{
    id: number;
    name: string;
    phone: string;
    loan_amount: number;
    source: string;
    follow_up_at: string;
    overdue: boolean;
  }>;
  sourcePerformance: Array<{
    source: string;
    calls: number;
    answeredRate: number;
    hotLeads: number;
  }>;
  aiUsage: {
    generated: number;
    edited: number;
    failed: number;
  };
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toISTDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function startOfISTDay(date: Date): Date {
  const istMs = date.getTime() + IST_OFFSET_MS;
  const istDate = new Date(istMs);
  istDate.setUTCHours(0, 0, 0, 0);
  return new Date(istDate.getTime() - IST_OFFSET_MS);
}

export function getISTDateRange(
  range: AnalyticsRange,
  from?: string,
  to?: string,
  now: Date = new Date()
): { start: Date; end: Date; prevStart: Date; prevEnd: Date } {
  const todayStart = startOfISTDay(now);

  if (range === 'today') {
    const prevStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    return { start: todayStart, end: now, prevStart, prevEnd: todayStart };
  }

  if (range === '7d') {
    const start = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    const prevStart = new Date(start.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { start, end: now, prevStart, prevEnd: start };
  }

  if (range === '30d') {
    const start = new Date(todayStart.getTime() - 29 * 24 * 60 * 60 * 1000);
    const prevStart = new Date(start.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { start, end: now, prevStart, prevEnd: start };
  }

  // custom
  const parsedFrom = from ? new Date(`${from}T00:00:00+05:30`) : todayStart;
  const parsedTo = to ? new Date(`${to}T23:59:59.999+05:30`) : now;
  const duration = Math.max(24 * 60 * 60 * 1000, parsedTo.getTime() - parsedFrom.getTime());
  const prevStart = new Date(parsedFrom.getTime() - duration);
  return { start: parsedFrom, end: parsedTo, prevStart, prevEnd: parsedFrom };
}

function calcChangePct(current: number, prev: number): number | null {
  if (prev === 0 && current === 0) return null;
  if (prev === 0) return 100;
  return Math.round(((current - prev) / prev) * 100);
}

export function aggregateAnalytics(
  calls: AnalyticsCallRow[],
  leads: Lead[],
  start: Date,
  end: Date,
  prevStart: Date,
  prevEnd: Date,
  now: Date = new Date()
): AnalyticsResult {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const prevStartMs = prevStart.getTime();
  const prevEndMs = prevEnd.getTime();

  const currentCalls = calls.filter((c) => {
    const t = new Date(c.created_at).getTime();
    return t >= startMs && t <= endMs;
  });

  const prevCalls = calls.filter((c) => {
    const t = new Date(c.created_at).getTime();
    return t >= prevStartMs && t < prevEndMs;
  });

  const total = currentCalls.length;
  const prevTotal = prevCalls.length;

  const answered = currentCalls.filter((c) => c.outcome === 'answered').length;
  const prevAnswered = prevCalls.filter((c) => c.outcome === 'answered').length;

  const answeredRate = total > 0 ? Math.round((answered / total) * 100) : 0;
  const prevAnsweredRate = prevTotal > 0 ? Math.round((prevAnswered / prevTotal) * 100) : 0;

  const callbacks = currentCalls.filter((c) => c.outcome === 'call_back').length;
  const prevCallbacks = prevCalls.filter((c) => c.outcome === 'call_back').length;

  const notInterested = currentCalls.filter((c) => c.outcome === 'not_interested').length;
  const prevNotInterested = prevCalls.filter((c) => c.outcome === 'not_interested').length;

  const nowMs = now.getTime();
  const overdueCallbacksNow = leads.filter(
    (l) =>
      l.status === 'call_back' &&
      !l.opted_out &&
      l.follow_up_at &&
      new Date(l.follow_up_at).getTime() < nowMs
  ).length;

  // Calls per day (IST)
  const dayMap = new Map<
    string,
    { date: string; answered: number; no_answer: number; call_back: number; not_interested: number }
  >();
  for (const c of currentCalls) {
    const key = toISTDateKey(c.created_at);
    const entry = dayMap.get(key) ?? {
      date: key,
      answered: 0,
      no_answer: 0,
      call_back: 0,
      not_interested: 0,
    };
    entry[c.outcome] += 1;
    dayMap.set(key, entry);
  }
  const callsPerDay = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  // Outcome breakdown
  const outcomeCounts: Record<CallOutcome, number> = {
    answered: 0,
    no_answer: 0,
    call_back: 0,
    not_interested: 0,
  };
  for (const c of currentCalls) {
    outcomeCounts[c.outcome] += 1;
  }
  const outcomeBreakdown: AnalyticsResult['outcomeBreakdown'] = [
    { name: 'Answered', outcome: 'answered', value: outcomeCounts.answered },
    { name: 'No answer', outcome: 'no_answer', value: outcomeCounts.no_answer },
    { name: 'Call back', outcome: 'call_back', value: outcomeCounts.call_back },
    { name: 'Not interested', outcome: 'not_interested', value: outcomeCounts.not_interested },
  ];

  // Interest mix of leads
  const interestCounts: Record<InterestLevel, number> = { hot: 0, warm: 0, cold: 0 };
  for (const l of leads) {
    if (l.interest && !l.opted_out && l.status !== 'not_interested') {
      interestCounts[l.interest] += 1;
    }
  }
  const interestMix: AnalyticsResult['interestMix'] = [
    { name: 'Hot', interest: 'hot', value: interestCounts.hot },
    { name: 'Warm', interest: 'warm', value: interestCounts.warm },
    { name: 'Cold', interest: 'cold', value: interestCounts.cold },
  ];

  // Top pending follow-ups (overdue first)
  const topPendingFollowUps = leads
    .filter((l) => l.status === 'call_back' && !l.opted_out && l.follow_up_at)
    .sort((a, b) => {
      const aTime = new Date(a.follow_up_at!).getTime();
      const bTime = new Date(b.follow_up_at!).getTime();
      return aTime - bTime;
    })
    .slice(0, 10)
    .map((l) => ({
      id: l.id,
      name: l.name,
      phone: l.phone,
      loan_amount: l.loan_amount,
      source: l.source,
      follow_up_at: l.follow_up_at!,
      overdue: new Date(l.follow_up_at!).getTime() < nowMs,
    }));

  // Lead source performance
  const leadById = new Map<number, Lead>();
  const sourceStats = new Map<string, { calls: number; answered: number; hotLeads: number }>();
  for (const l of leads) {
    leadById.set(l.id, l);
    const s = sourceStats.get(l.source) ?? { calls: 0, answered: 0, hotLeads: 0 };
    if (l.interest === 'hot' && !l.opted_out && l.status !== 'not_interested') {
      s.hotLeads += 1;
    }
    sourceStats.set(l.source, s);
  }
  for (const c of currentCalls) {
    const lead = leadById.get(c.lead_id);
    if (!lead) continue;
    const s = sourceStats.get(lead.source) ?? { calls: 0, answered: 0, hotLeads: 0 };
    s.calls += 1;
    if (c.outcome === 'answered') s.answered += 1;
    sourceStats.set(lead.source, s);
  }
  const sourcePerformance = Array.from(sourceStats.entries())
    .map(([source, s]) => ({
      source,
      calls: s.calls,
      answeredRate: s.calls > 0 ? Math.round((s.answered / s.calls) * 100) : 0,
      hotLeads: s.hotLeads,
    }))
    .sort((a, b) => b.calls - a.calls);

  // AI usage
  const aiUsage = {
    generated: currentCalls.filter((c) => Boolean(c.ai_generated || c.summary)).length,
    edited: currentCalls.filter((c) => Boolean(c.ai_edited)).length,
    failed: currentCalls.filter((c) => Boolean(c.ai_failed)).length,
  };

  return {
    kpis: {
      totalCalls: { value: total, prevValue: prevTotal, changePct: calcChangePct(total, prevTotal) },
      answeredRate: {
        value: answeredRate,
        prevValue: prevAnsweredRate,
        changePct: calcChangePct(answeredRate, prevAnsweredRate),
      },
      callbacksScheduled: {
        value: callbacks,
        prevValue: prevCallbacks,
        changePct: calcChangePct(callbacks, prevCallbacks),
      },
      notInterestedCount: {
        value: notInterested,
        prevValue: prevNotInterested,
        changePct: calcChangePct(notInterested, prevNotInterested),
      },
      overdueCallbacksNow,
    },
    callsPerDay,
    outcomeBreakdown,
    interestMix,
    topPendingFollowUps,
    sourcePerformance,
    aiUsage,
  };
}
