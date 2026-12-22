'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppShell from './AppShell';
import { AnalyticsRange, AnalyticsResult } from '@/lib/analytics';
import { formatISTDateTime } from '@/lib/ranking';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'This week' },
  { value: '30d', label: 'This month' },
  { value: 'custom', label: 'Custom range' },
];

const OUTCOME_COLORS: Record<string, string> = {
  answered: '#059669',
  no_answer: '#94a3b8',
  call_back: '#d97706',
  not_interested: '#dc2626',
};

const INTEREST_COLORS: Record<string, string> = {
  hot: '#e11d48',
  warm: '#ea580c',
  cold: '#2563eb',
};

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function ChangeBadge({ changePct }: { changePct: number | null }) {
  if (changePct === null) {
    return <span className="text-[11px] text-[var(--text-muted)]">No prior data</span>;
  }
  const positive = changePct >= 0;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
        positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      }`}
    >
      {positive ? `+${changePct}%` : `${changePct}%`} vs prev
    </span>
  );
}

export default function AnalyticsDashboard() {
  const router = useRouter();
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<AnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (range === 'custom' && (!from || !to)) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('from', from);
        params.set('to', to);
      }
      const res = await fetch(`/api/analytics?${params.toString()}`);
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to load analytics');
        return;
      }
      setData(json);
    } catch {
      setError('Network error loading analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, from, to, router]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <AppShell>
      <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header & Range Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Telecaller Analytics
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              All dates and metrics are aggregated in IST (Asia/Kolkata).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Date range"
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-0.5"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRange(opt.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    range === opt.value
                      ? 'bg-[var(--primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {range === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  aria-label="From date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                />
                <span className="text-xs text-[var(--text-muted)]">to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-[var(--status-overdue-bg)] p-4 text-sm text-[var(--status-overdue)]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-white border border-[var(--border-subtle)]" />
            ))}
          </div>
        ) : (
          data && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Total Calls</p>
                  <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                    {data.kpis.totalCalls.value}
                  </p>
                  <div className="mt-2">
                    <ChangeBadge changePct={data.kpis.totalCalls.changePct} />
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Answered Rate</p>
                  <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                    {data.kpis.answeredRate.value}%
                  </p>
                  <div className="mt-2">
                    <ChangeBadge changePct={data.kpis.answeredRate.changePct} />
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Callbacks Scheduled</p>
                  <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                    {data.kpis.callbacksScheduled.value}
                  </p>
                  <div className="mt-2">
                    <ChangeBadge changePct={data.kpis.callbacksScheduled.changePct} />
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Not Interested</p>
                  <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                    {data.kpis.notInterestedCount.value}
                  </p>
                  <div className="mt-2">
                    <ChangeBadge changePct={data.kpis.notInterestedCount.changePct} />
                  </div>
                </div>

                <div className="rounded-xl border border-red-200 bg-[var(--status-overdue-bg)]/50 p-4 shadow-xs col-span-2 lg:col-span-1">
                  <p className="text-xs font-medium text-[var(--status-overdue)]">
                    Overdue Callbacks Now
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[var(--status-overdue)]">
                    {data.kpis.overdueCallbacksNow}
                  </p>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">Live queue snapshot</p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Calls per day (stacked) */}
                <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Calls per Day (IST)
                  </h2>
                  {data.callsPerDay.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
                      No calls recorded in this range.
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.callsPerDay}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar dataKey="answered" stackId="a" fill="#059669" name="Answered" />
                          <Bar dataKey="call_back" stackId="a" fill="#d97706" name="Call back" />
                          <Bar dataKey="no_answer" stackId="a" fill="#94a3b8" name="No answer" />
                          <Bar
                            dataKey="not_interested"
                            stackId="a"
                            fill="#dc2626"
                            name="Not interested"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Outcome Breakdown (Donut) */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Outcome Breakdown
                  </h2>
                  {data.kpis.totalCalls.value === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
                      No calls in this range.
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.outcomeBreakdown.filter((o) => o.value > 0)}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={2}
                          >
                            {data.outcomeBreakdown
                              .filter((o) => o.value > 0)
                              .map((entry) => (
                                <Cell
                                  key={entry.outcome}
                                  fill={OUTCOME_COLORS[entry.outcome] ?? '#64748b'}
                                />
                              ))}
                          </Pie>
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Interest Mix + AI Usage */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Active Lead Interest Mix
                  </h2>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.interestMix}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" name="Leads">
                          {data.interestMix.map((entry) => (
                            <Cell
                              key={entry.interest}
                              fill={INTEREST_COLORS[entry.interest] ?? '#64748b'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">AI Usage</h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Post-call suggestions generated, edited by caller, and failed in this range.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 my-4">
                    <div className="rounded-xl bg-[var(--primary-soft)]/60 border border-indigo-100 p-4">
                      <p className="text-xs font-medium text-[var(--primary)]">Generated</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                        {data.aiUsage.generated}
                      </p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4">
                      <p className="text-xs font-medium text-emerald-700">Edited by Caller</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                        {data.aiUsage.edited}
                      </p>
                    </div>
                    <div className="rounded-xl bg-red-50 border border-red-100 p-4">
                      <p className="text-xs font-medium text-red-700">Failed</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                        {data.aiUsage.failed}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tables Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Top Pending Follow-ups */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs overflow-x-auto">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Top Pending Follow-ups
                  </h2>
                  {data.topPendingFollowUps.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No pending follow-ups.</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Lead</th>
                          <th className="py-2 pr-3 font-medium">Amount</th>
                          <th className="py-2 pr-3 font-medium">Follow-up (IST)</th>
                          <th className="py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.topPendingFollowUps.map((f) => (
                          <tr key={f.id}>
                            <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                              {f.name}
                              <div className="text-[11px] text-[var(--text-muted)]">{f.phone}</div>
                            </td>
                            <td className="py-2.5 pr-3 font-semibold">{formatINR(f.loan_amount)}</td>
                            <td className="py-2.5 pr-3">{formatISTDateTime(f.follow_up_at)}</td>
                            <td className="py-2.5">
                              {f.overdue ? (
                                <span className="rounded-full bg-[var(--status-overdue-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-overdue)]">
                                  Overdue
                                </span>
                              ) : (
                                <span className="rounded-full bg-[var(--status-due-soon-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-due-soon)]">
                                  Scheduled
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Lead Source Performance */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs overflow-x-auto">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Lead Source Performance
                  </h2>
                  {data.sourcePerformance.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No source data.</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Source</th>
                          <th className="py-2 pr-3 font-medium">Calls</th>
                          <th className="py-2 pr-3 font-medium">Answered %</th>
                          <th className="py-2 font-medium">Hot Leads</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.sourcePerformance.map((s) => (
                          <tr key={s.source}>
                            <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                              {s.source}
                            </td>
                            <td className="py-2.5 pr-3">{s.calls}</td>
                            <td className="py-2.5 pr-3">{s.answeredRate}%</td>
                            <td className="py-2.5">{s.hotLeads}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
