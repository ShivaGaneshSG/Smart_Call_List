export type LeadStatus = 'new' | 'contacted' | 'call_back' | 'not_interested';
export type InterestLevel = 'hot' | 'warm' | 'cold';
export type CallOutcome = 'answered' | 'no_answer' | 'call_back' | 'not_interested';

export interface Lead {
  id: number;
  name: string;
  phone: string; // Always masked before sending to client
  loan_amount: number;
  source: string;
  status: LeadStatus;
  opted_out: boolean;
  follow_up_at: string | null;
  interest: InterestLevel | null;
  last_contacted_at: string | null;
  last_outcome: CallOutcome | null;
  created_at: string;
}

export interface CallLog {
  id: number;
  lead_id: number;
  outcome: CallOutcome;
  notes: string;
  summary: string | null;
  interest: InterestLevel | null;
  next_action: string | null;
  next_date: string | null;
  created_at: string;
}

export interface RankedLead extends Lead {
  rank: number;
  reason: string;
  tier: number;
}
