import { InterestLevel, Lead, RankedLead } from './types';

const THIRTY_MIN_MS = 30 * 60 * 1000;
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

const INTEREST_SCORE: Record<InterestLevel, number> = {
  hot: 3,
  warm: 2,
  cold: 1,
};

export function formatISTTime(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatISTDateTime(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function getInterestScore(interest: InterestLevel | null): number {
  return interest ? INTEREST_SCORE[interest] : 0;
}

function compareTies(a: Lead, b: Lead): number {
  // 1. Higher interest
  const interestDiff = getInterestScore(b.interest) - getInterestScore(a.interest);
  if (interestDiff !== 0) return interestDiff;

  // 2. Longest since last contact (earliest timestamp first; null = never contacted = 0)
  const aContact = a.last_contacted_at ? new Date(a.last_contacted_at).getTime() : 0;
  const bContact = b.last_contacted_at ? new Date(b.last_contacted_at).getTime() : 0;
  if (aContact !== bContact) return aContact - bContact;

  // 3. Higher loan amount
  if (b.loan_amount !== a.loan_amount) return b.loan_amount - a.loan_amount;

  // 4. Lower ID
  return a.id - b.id;
}

export function rankLeads(leads: Lead[], now: Date = new Date()): RankedLead[] {
  const nowMs = now.getTime();
  const eligible: Array<{ lead: Lead; tier: number; reason: string }> = [];

  for (const lead of leads) {
    if (lead.opted_out || lead.status === 'not_interested') {
      continue;
    }

    // Call-back handling
    if (lead.status === 'call_back' && lead.follow_up_at) {
      const followUpMs = new Date(lead.follow_up_at).getTime();
      const diffMs = followUpMs - nowMs;

      if (diffMs < 0) {
        const overdueMin = Math.max(1, Math.round(-diffMs / 60000));
        const label =
          overdueMin >= 60
            ? `${Math.floor(overdueMin / 60)}h ${overdueMin % 60}m`
            : `${overdueMin}m`;
        eligible.push({
          lead,
          tier: 1,
          reason: `Overdue call-back by ${label} (${formatISTTime(lead.follow_up_at)} IST)`,
        });
        continue;
      }

      if (diffMs <= THIRTY_MIN_MS) {
        const dueMin = Math.max(0, Math.round(diffMs / 60000));
        eligible.push({
          lead,
          tier: 2,
          reason: `Call-back due in ${dueMin}m (${formatISTTime(lead.follow_up_at)} IST)`,
        });
        continue;
      }

      // Future follow-ups beyond 30 min stay out of the queue
      continue;
    }

    // Recent no-answer exclusion (< 4 hours ago)
    if (lead.last_outcome === 'no_answer' && lead.last_contacted_at) {
      const sinceMs = nowMs - new Date(lead.last_contacted_at).getTime();
      if (sinceMs < FOUR_HOURS_MS) {
        continue;
      }
    }

    if (lead.interest === 'hot') {
      eligible.push({ lead, tier: 3, reason: 'Hot lead' });
      continue;
    }

    if (lead.interest === 'warm') {
      eligible.push({ lead, tier: 4, reason: 'Warm lead' });
      continue;
    }

    if (lead.status === 'new' && !lead.last_contacted_at) {
      eligible.push({ lead, tier: 5, reason: 'New, never called' });
      continue;
    }

    if (lead.last_outcome === 'no_answer' && lead.last_contacted_at) {
      const hoursAgo = Math.floor((nowMs - new Date(lead.last_contacted_at).getTime()) / 3600000);
      eligible.push({
        lead,
        tier: 6,
        reason: `No answer ${hoursAgo}h+ ago`,
      });
      continue;
    }

    if (lead.interest === 'cold') {
      eligible.push({ lead, tier: 7, reason: 'Cold lead' });
      continue;
    }
  }

  eligible.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;

    // Tier 1: Overdue call-backs (oldest first)
    if (a.tier === 1 && a.lead.follow_up_at && b.lead.follow_up_at) {
      const diff =
        new Date(a.lead.follow_up_at).getTime() - new Date(b.lead.follow_up_at).getTime();
      if (diff !== 0) return diff;
    }

    return compareTies(a.lead, b.lead);
  });

  return eligible.map((item, idx) => ({
    ...item.lead,
    rank: idx + 1,
    tier: item.tier,
    reason: item.reason,
  }));
}
