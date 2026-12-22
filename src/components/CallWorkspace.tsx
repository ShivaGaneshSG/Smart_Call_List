'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CallLog, CallOutcome, InterestLevel, Lead, RankedLead } from '@/lib/types';
import { formatISTDateTime } from '@/lib/ranking';
import AppShell from './AppShell';

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');
}

const OUTCOME_OPTIONS: Array<{ value: CallOutcome; label: string }> = [
  { value: 'answered', label: 'Answered' },
  { value: 'no_answer', label: 'No answer' },
  { value: 'call_back', label: 'Call back' },
  { value: 'not_interested', label: 'Not interested' },
];

const OUTCOME_LABELS: Record<CallOutcome, string> = {
  answered: 'Answered',
  no_answer: 'No answer',
  call_back: 'Call back',
  not_interested: 'Not interested',
};

interface AiDraft {
  callId: number;
  summary: string;
  interest: InterestLevel | '';
  next_action: string;
  next_date: string;
  isMock: boolean;
}

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

function OutcomeIcon({ outcome }: { outcome: CallOutcome }) {
  if (outcome === 'answered') {
    return (
      <span className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    );
  }
  if (outcome === 'call_back') {
    return (
      <span className="h-6 w-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    );
  }
  if (outcome === 'no_answer') {
    return (
      <span className="h-6 w-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M3.5 2A1.5 1.5 0 002 3.5V5c0 1.149.15 2.263.43 3.326a13.022 13.022 0 009.244 9.244c1.063.28 2.177.43 3.326.43h1.5a1.5 1.5 0 001.5-1.5v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A1.5 1.5 0 003.5 2z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="h-6 w-6 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
      <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
      </svg>
    </span>
  );
}

function InterestBadge({ interest }: { interest: InterestLevel | null }) {
  if (!interest) return null;
  const styles: Record<InterestLevel, string> = {
    hot: 'bg-[var(--status-hot-bg)] text-[var(--status-hot)] border-rose-200',
    warm: 'bg-[var(--status-warm-bg)] text-[var(--status-warm)] border-orange-200',
    cold: 'bg-[var(--status-cold-bg)] text-[var(--status-cold)] border-blue-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${styles[interest]}`}
    >
      {interest}
    </span>
  );
}

function TierBadge({ tier }: { tier: number }) {
  if (tier === 1) {
    return (
      <span className="inline-flex items-center rounded-full border border-red-200 bg-[var(--status-overdue-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-overdue)]">
        Overdue
      </span>
    );
  }
  if (tier === 2) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-[var(--status-due-soon-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-due-soon)]">
        Due soon
      </span>
    );
  }
  return null;
}

export default function CallWorkspace() {
  const router = useRouter();
  const [queue, setQueue] = useState<RankedLead[]>([]);
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [activeTab, setActiveTab] = useState<'queue' | 'all'>('queue');
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [loadingCalls, setLoadingCalls] = useState(false);

  // Log-call form state
  const [outcome, setOutcome] = useState<CallOutcome>('answered');
  const [followUpAt, setFollowUpAt] = useState('');
  const [optedOut, setOptedOut] = useState(false);
  const [notes, setNotes] = useState('');
  const [savingCall, setSavingCall] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // AI suggestion state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiDraft | null>(null);
  const [lastSavedCall, setLastSavedCall] = useState<{
    id: number;
    notes: string;
    outcome: CallOutcome;
  } | null>(null);
  const [savingAi, setSavingAi] = useState(false);

  // Toast state
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  const loadLeads = useCallback(async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch('/api/leads');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      setQueue(data.queue ?? []);
      setAllLeads(data.leads ?? []);
    } catch {
      showToast('error', 'Failed to load leads.');
    } finally {
      setLoadingLeads(false);
    }
  }, [router, showToast]);

  const loadCalls = useCallback(async (leadId: number) => {
    setLoadingCalls(true);
    try {
      const res = await fetch(`/api/leads/${leadId}/calls`);
      if (res.ok) {
        const data = await res.json();
        setCalls(data.calls ?? []);
      }
    } finally {
      setLoadingCalls(false);
    }
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const selectedLead =
    allLeads.find((l) => l.id === selectedLeadId) ??
    queue.find((l) => l.id === selectedLeadId) ??
    null;

  function selectLead(lead: Lead) {
    setSelectedLeadId(lead.id);
    setOptedOut(lead.opted_out);
    setOutcome('answered');
    setFollowUpAt('');
    setNotes('');
    setFormError(null);
    setAiError(null);
    setAiDraft(null);
    setLastSavedCall(null);
    loadCalls(lead.id);
  }

  function handleStartNextCall() {
    if (queue.length > 0) {
      selectLead(queue[0]);
    }
  }

  async function requestAiSuggestion(callId: number, callNotes: string, callOutcome: CallOutcome) {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: callNotes,
          outcome: callOutcome,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI suggestion failed.');
        setAiDraft({
          callId,
          summary: '',
          interest: '',
          next_action: '',
          next_date: '',
          isMock: false,
        });
        return;
      }
      setAiDraft({
        callId,
        summary: data.summary ?? '',
        interest: data.interest ?? '',
        next_action: data.next_action ?? '',
        next_date: data.next_date ? data.next_date.slice(0, 16) : '',
        isMock: Boolean(data.isMock),
      });
    } catch {
      setAiError('Network error requesting AI suggestion. You can retry or enter manually.');
      setAiDraft({
        callId,
        summary: '',
        interest: '',
        next_action: '',
        next_date: '',
        isMock: false,
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveCall(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead) return;
    setFormError(null);

    if (outcome === 'call_back' && !followUpAt) {
      setFormError('Follow-up date and time are required for Call back.');
      return;
    }

    setSavingCall(true);
    try {
      const res = await fetch(`/api/leads/${selectedLead.id}/calls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome,
          notes,
          follow_up_at: outcome === 'call_back' ? new Date(followUpAt).toISOString() : null,
          opted_out: optedOut,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to save call');
        showToast('error', data.error || 'Failed to save call');
        return;
      }

      await Promise.all([loadLeads(), loadCalls(selectedLead.id)]);
      const savedCallId = data.call.id as number;
      const savedNotes = notes;
      const savedOutcome = outcome;

      setLastSavedCall({ id: savedCallId, notes: savedNotes, outcome: savedOutcome });
      showToast('success', 'Call logged.');

      if (savedNotes.trim().length > 0) {
        await requestAiSuggestion(savedCallId, savedNotes, savedOutcome);
      } else {
        setNotes('');
      }
    } catch {
      setFormError('Network error saving call.');
      showToast('error', 'Network error saving call.');
    } finally {
      setSavingCall(false);
    }
  }

  async function handleSaveAiReview(e: React.FormEvent) {
    e.preventDefault();
    if (!aiDraft || !selectedLead) return;
    setSavingAi(true);
    try {
      const res = await fetch(`/api/calls/${aiDraft.callId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: aiDraft.summary || null,
          interest: aiDraft.interest || null,
          next_action: aiDraft.next_action || null,
          next_date: aiDraft.next_date ? new Date(aiDraft.next_date).toISOString() : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(data.error || 'Failed to save reviewed details.');
        showToast('error', data.error || 'Failed to save reviewed details.');
        return;
      }
      setAiDraft(null);
      setAiError(null);
      setNotes('');
      showToast('success', 'AI suggestion saved.');
      await Promise.all([loadLeads(), loadCalls(selectedLead.id)]);
    } finally {
      setSavingAi(false);
    }
  }

  const rightActions = (
    <button
      type="button"
      onClick={handleStartNextCall}
      disabled={queue.length === 0}
      className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-[var(--primary-hover)] disabled:opacity-40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
    >
      Start next call
    </button>
  );

  return (
    <AppShell queueCount={queue.length} rightActions={rightActions}>
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 rounded-lg px-4 py-2.5 text-xs font-medium shadow-lg border transition-all ${
            toast.type === 'success'
              ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-emerald-200'
              : 'bg-[var(--status-overdue-bg)] text-[var(--status-overdue)] border-red-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 max-w-7xl w-full mx-auto lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
        {/* Left Pane: Queue + All Leads */}
        <section
          aria-label="Lead list"
          className="lg:col-span-5 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs flex flex-col overflow-hidden min-h-[420px] lg:min-h-0"
        >
          {/* Sticky Pane Header */}
          <div className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex">
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`flex-1 py-3 text-xs sm:text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)] ${
                activeTab === 'queue'
                  ? 'border-b-2 border-[var(--primary)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Call next ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`flex-1 py-3 text-xs sm:text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)] ${
                activeTab === 'all'
                  ? 'border-b-2 border-[var(--primary)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              All today&apos;s leads ({allLeads.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {loadingLeads ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-subtle)] p-3.5 animate-pulse space-y-2"
                >
                  <div className="flex justify-between">
                    <div className="h-4 w-36 bg-slate-200 rounded" />
                    <div className="h-4 w-16 bg-slate-200 rounded" />
                  </div>
                  <div className="h-3 w-48 bg-slate-100 rounded" />
                </div>
              ))
            ) : activeTab === 'queue' ? (
              queue.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  No leads due in the queue right now.
                </div>
              ) : (
                queue.map((lead) => {
                  const isSelected = selectedLeadId === lead.id;
                  return (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => selectLead(lead)}
                      className={`w-full text-left rounded-xl border p-3 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                        isSelected
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 ring-1 ring-[var(--primary)]'
                          : 'border-[var(--border-subtle)] bg-white hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="h-9 w-9 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center shrink-0 border border-slate-200">
                          {getInitials(lead.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                              #{lead.rank} {lead.name}
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)] shrink-0">
                              {formatINR(lead.loan_amount)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-[var(--text-muted)]">{lead.phone}</span>
                            <TierBadge tier={lead.tier} />
                            <InterestBadge interest={lead.interest} />
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">
                            {lead.reason}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )
            ) : (
              allLeads.map((lead) => {
                const isSelected = selectedLeadId === lead.id;
                return (
                  <button
                    key={lead.id}
                    type="button"
                    onClick={() => selectLead(lead)}
                    className={`w-full text-left rounded-xl border p-3 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                      isSelected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 ring-1 ring-[var(--primary)]'
                        : 'border-[var(--border-subtle)] bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="h-9 w-9 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center shrink-0 border border-slate-200">
                        {getInitials(lead.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                            {lead.name}
                          </span>
                          <span className="text-sm font-bold text-[var(--text-primary)] shrink-0">
                            {formatINR(lead.loan_amount)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <span>{lead.phone}</span>
                          <span>•</span>
                          <span>{lead.source}</span>
                          <span>•</span>
                          <span className="capitalize">{lead.status.replace('_', ' ')}</span>
                          <InterestBadge interest={lead.interest} />
                          {lead.opted_out && (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
                              Opted out
                            </span>
                          )}
                        </div>
                        {lead.follow_up_at && (
                          <p className="mt-1 text-xs text-amber-700">
                            Follow-up: {formatISTDateTime(lead.follow_up_at)} IST
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Pane: Lead Details, Log Call, AI Suggestion, Call History */}
        <section
          aria-label="Lead details"
          className="lg:col-span-7 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs flex flex-col overflow-hidden min-h-[480px] lg:min-h-0"
        >
          {!selectedLead ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="h-12 w-12 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center mb-3">
                <svg className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M2 3.5A1.5 1.5 0 013.5 2h1.148a1.5 1.5 0 011.465 1.175l.716 3.223a1.5 1.5 0 01-1.052 1.767l-.933.267c-.41.117-.643.555-.48.95a11.542 11.542 0 006.254 6.254c.395.163.833-.07.95-.48l.267-.933a1.5 1.5 0 011.767-1.052l3.223.716A1.5 1.5 0 0118 15.352V16.5a1.5 1.5 0 01-1.5 1.5H15c-1.149 0-2.263-.15-3.326-.43A13.022 13.022 0 012.43 8.326 13.019 13.019 0 012 5V3.5z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)]">No lead selected</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Pick a lead from the queue or click &ldquo;Start next call&rdquo;.
              </p>
            </div>
          ) : (
            <>
              {/* Sticky Lead Header Card */}
              <div className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-semibold text-sm flex items-center justify-center shrink-0">
                    {getInitials(selectedLead.name)}
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {selectedLead.name}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {selectedLead.phone} •{' '}
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatINR(selectedLead.loan_amount)}
                      </span>{' '}
                      • {selectedLead.source}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium capitalize text-[var(--text-secondary)]">
                    {selectedLead.status.replace('_', ' ')}
                  </span>
                  <InterestBadge interest={selectedLead.interest} />
                  {selectedLead.opted_out && (
                    <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-medium text-red-700">
                      Opted out
                    </span>
                  )}
                </div>
              </div>

              {/* Scrollable Right Pane Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* Log Call Form */}
                <form onSubmit={handleSaveCall} className="space-y-4">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">Log Call</h3>

                  <div>
                    <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Outcome
                    </span>
                    <div
                      role="group"
                      aria-label="Call outcome"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                      {OUTCOME_OPTIONS.map((opt) => {
                        const active = outcome === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setOutcome(opt.value)}
                            aria-pressed={active}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                              active
                                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                                : 'border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {outcome === 'call_back' && (
                    <div>
                      <label
                        htmlFor="follow-up-at"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Follow-up Date &amp; Time (IST) *
                      </label>
                      <input
                        id="follow-up-at"
                        type="datetime-local"
                        required
                        value={followUpAt}
                        onChange={(e) => setFollowUpAt(e.target.value)}
                        className="mt-1 w-full sm:w-72 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="call-notes"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Call Notes
                    </label>
                    <textarea
                      id="call-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="What did the customer say?"
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs sm:text-sm text-[var(--text-secondary)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={optedOut}
                        onChange={(e) => setOptedOut(e.target.checked)}
                        className="rounded border-slate-300 text-[var(--primary)] focus:ring-[var(--primary)]"
                      />
                      Opted out (remove from call queue)
                    </label>

                    <button
                      type="submit"
                      disabled={savingCall}
                      className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    >
                      {savingCall ? 'Saving call...' : 'Save Call'}
                    </button>
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-[var(--status-overdue-bg)] border border-red-200 px-3 py-2 text-xs text-[var(--status-overdue)]"
                    >
                      {formError}
                    </div>
                  )}
                </form>

                {/* Distinct AI Suggestion Card */}
                {(aiLoading || aiError || aiDraft) && (
                  <div className="rounded-xl border border-indigo-200 bg-[var(--primary-soft)]/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                        AI suggestion
                      </h4>
                      {aiDraft?.isMock && (
                        <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          MOCK
                        </span>
                      )}
                    </div>

                    {aiLoading && (
                      <div className="space-y-2 animate-pulse">
                        <div className="h-4 w-3/4 bg-indigo-100 rounded" />
                        <div className="h-8 w-full bg-indigo-100/70 rounded" />
                      </div>
                    )}

                    {aiError && (
                      <div
                        role="alert"
                        className="rounded-lg bg-[var(--status-overdue-bg)] border border-red-200 p-3 text-xs text-[var(--status-overdue)] flex items-center justify-between gap-2"
                      >
                        <span>{aiError}</span>
                        {lastSavedCall && (
                          <button
                            type="button"
                            onClick={() =>
                              requestAiSuggestion(
                                lastSavedCall.id,
                                lastSavedCall.notes,
                                lastSavedCall.outcome
                              )
                            }
                            className="shrink-0 rounded-md bg-[var(--status-overdue)] px-2.5 py-1 text-white font-medium hover:bg-red-700"
                          >
                            Retry AI
                          </button>
                        )}
                      </div>
                    )}

                    {aiDraft && !aiLoading && (
                      <form onSubmit={handleSaveAiReview} className="space-y-3">
                        <div>
                          <label
                            htmlFor="ai-summary"
                            className="block text-xs font-medium text-[var(--text-secondary)]"
                          >
                            Summary
                          </label>
                          <input
                            id="ai-summary"
                            type="text"
                            value={aiDraft.summary}
                            onChange={(e) =>
                              setAiDraft({ ...aiDraft, summary: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label
                              htmlFor="ai-interest"
                              className="block text-xs font-medium text-[var(--text-secondary)]"
                            >
                              Interest
                            </label>
                            <select
                              id="ai-interest"
                              value={aiDraft.interest}
                              onChange={(e) =>
                                setAiDraft({
                                  ...aiDraft,
                                  interest: e.target.value as InterestLevel | '',
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            >
                              <option value="">None</option>
                              <option value="hot">Hot</option>
                              <option value="warm">Warm</option>
                              <option value="cold">Cold</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="ai-next-action"
                              className="block text-xs font-medium text-[var(--text-secondary)]"
                            >
                              Next Action
                            </label>
                            <input
                              id="ai-next-action"
                              type="text"
                              value={aiDraft.next_action}
                              onChange={(e) =>
                                setAiDraft({ ...aiDraft, next_action: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="ai-next-date"
                              className="block text-xs font-medium text-[var(--text-secondary)]"
                            >
                              Next Date
                            </label>
                            <input
                              id="ai-next-date"
                              type="datetime-local"
                              value={aiDraft.next_date}
                              onChange={(e) =>
                                setAiDraft({ ...aiDraft, next_date: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingAi}
                            className="rounded-lg bg-[var(--status-success)] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {savingAi ? 'Saving...' : 'Save Reviewed Details'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAiDraft(null);
                              setAiError(null);
                            }}
                            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                          >
                            Dismiss
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Call History Timeline */}
                <div className="border-t border-[var(--border-subtle)] pt-5">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Call History
                  </h3>
                  {loadingCalls ? (
                    <div className="space-y-3 animate-pulse">
                      <div className="h-16 bg-slate-100 rounded-xl" />
                      <div className="h-16 bg-slate-100 rounded-xl" />
                    </div>
                  ) : calls.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No calls logged yet.</p>
                  ) : (
                    <ol className="relative border-l border-[var(--border-subtle)] ml-3 space-y-4">
                      {calls.map((c) => (
                        <li key={c.id} className="ml-5 relative">
                          <span className="absolute -left-8 top-0.5">
                            <OutcomeIcon outcome={c.outcome} />
                          </span>
                          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-3 text-xs space-y-1.5">
                            <div className="flex items-center justify-between font-medium text-[var(--text-primary)]">
                              <span>{OUTCOME_LABELS[c.outcome]}</span>
                              <span className="text-[var(--text-muted)]">
                                {formatISTDateTime(c.created_at)} IST
                              </span>
                            </div>
                            {c.notes && (
                              <p className="text-[var(--text-secondary)]">
                                <span className="font-medium text-[var(--text-muted)]">Notes:</span>{' '}
                                {c.notes}
                              </p>
                            )}
                            {c.summary && (
                              <p className="rounded-lg bg-[var(--primary-soft)]/60 border border-indigo-100 px-2.5 py-1.5 text-[var(--text-primary)]">
                                <span className="font-semibold text-[var(--primary)]">
                                  AI Summary:
                                </span>{' '}
                                {c.summary}
                              </p>
                            )}
                            {(c.interest || c.next_action || c.next_date) && (
                              <div className="flex flex-wrap gap-2 text-[var(--text-muted)] pt-0.5">
                                {c.interest && (
                                  <span className="capitalize">Interest: {c.interest}</span>
                                )}
                                {c.next_action && <span>Next: {c.next_action}</span>}
                                {c.next_date && (
                                  <span>Follow-up: {formatISTDateTime(c.next_date)} IST</span>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
