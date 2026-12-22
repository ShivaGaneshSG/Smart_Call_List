import { getSql } from '../lib/db';

interface SeedLead {
  name: string;
  phone: string;
  loan_amount: number;
  source: string;
  status: 'new' | 'contacted' | 'call_back' | 'not_interested';
  opted_out: boolean;
  follow_up_offset_min: number | null;
  interest: 'hot' | 'warm' | 'cold' | null;
  last_contact_offset_min: number | null;
  last_outcome: 'answered' | 'no_answer' | 'call_back' | 'not_interested' | null;
  initial_note?: string;
}

function offsetDate(minutes: number | null): string | null {
  if (minutes === null) return null;
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

const SEED_LEADS: SeedLead[] = [
  // Overdue call-backs (3)
  {
    name: 'Aarav Sharma',
    phone: '9000000001',
    loan_amount: 500000,
    source: 'Website',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: -120,
    interest: 'hot',
    last_contact_offset_min: -1440,
    last_outcome: 'call_back',
    initial_note: 'Asked to call back after 2 PM with salary slip details.',
  },
  {
    name: 'Priya Nair',
    phone: '9000000002',
    loan_amount: 350000,
    source: 'Partner App',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: -45,
    interest: 'warm',
    last_contact_offset_min: -720,
    last_outcome: 'call_back',
    initial_note: 'Comparing interest rates with another NBFC.',
  },
  {
    name: 'Rohan Kulkarni',
    phone: '9000000003',
    loan_amount: 800000,
    source: 'Referral',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: -15,
    interest: 'hot',
    last_contact_offset_min: -360,
    last_outcome: 'call_back',
    initial_note: 'Needs business loan for shop expansion. Ready with GST.',
  },

  // Call-backs due within 30 min (2)
  {
    name: 'Sneha Iyer',
    phone: '9000000004',
    loan_amount: 250000,
    source: 'Facebook Ad',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: 10,
    interest: 'warm',
    last_contact_offset_min: -180,
    last_outcome: 'call_back',
    initial_note: 'Was in a meeting, requested callback shortly.',
  },
  {
    name: 'Vikramaditya Rao',
    phone: '9000000005',
    loan_amount: 1200000,
    source: 'Website',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: 25,
    interest: 'hot',
    last_contact_offset_min: -240,
    last_outcome: 'call_back',
    initial_note: 'Confirming co-applicant PAN details.',
  },

  // Future call-backs > 30 min (should stay out of queue) (3)
  {
    name: 'Ananya Deshmukh',
    phone: '9000000006',
    loan_amount: 400000,
    source: 'Google Search',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: 90,
    interest: 'warm',
    last_contact_offset_min: -120,
    last_outcome: 'call_back',
    initial_note: 'Call after 5 PM.',
  },
  {
    name: 'Karthik Subramanian',
    phone: '9000000007',
    loan_amount: 600000,
    source: 'Partner App',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: 240,
    interest: 'hot',
    last_contact_offset_min: -60,
    last_outcome: 'call_back',
    initial_note: 'Travelling, call tonight.',
  },
  {
    name: 'Meera Joshi',
    phone: '9000000008',
    loan_amount: 150000,
    source: 'Missed Call',
    status: 'call_back',
    opted_out: false,
    follow_up_offset_min: 1440,
    interest: 'cold',
    last_contact_offset_min: -90,
    last_outcome: 'call_back',
    initial_note: 'Asked to call tomorrow.',
  },

  // Hot leads (4)
  {
    name: 'Arjun Malhotra',
    phone: '9000000009',
    loan_amount: 950000,
    source: 'Website',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'hot',
    last_contact_offset_min: -300,
    last_outcome: 'answered',
    initial_note: 'Very keen on quick disbursal for medical emergency.',
  },
  {
    name: 'Divya Menon',
    phone: '9000000010',
    loan_amount: 700000,
    source: 'Referral',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'hot',
    last_contact_offset_min: -600,
    last_outcome: 'answered',
    initial_note: 'Documents ready, checking tenure options.',
  },
  {
    name: 'Siddharth Verma',
    phone: '9000000011',
    loan_amount: 450000,
    source: 'Partner App',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'hot',
    last_contact_offset_min: -180,
    last_outcome: 'answered',
    initial_note: 'Salaried at TCS, good CIBIL score.',
  },
  {
    name: 'Neha Kapoor',
    phone: '9000000012',
    loan_amount: 550000,
    source: 'Google Search',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'hot',
    last_contact_offset_min: -420,
    last_outcome: 'answered',
    initial_note: 'Wants 24-month EMI quote.',
  },

  // Warm leads (5)
  {
    name: 'Rahul Chatterjee',
    phone: '9000000013',
    loan_amount: 300000,
    source: 'Facebook Ad',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -500,
    last_outcome: 'answered',
    initial_note: 'Interested in personal loan, discussing with spouse.',
  },
  {
    name: 'Pooja Gupta',
    phone: '9000000014',
    loan_amount: 200000,
    source: 'Website',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -900,
    last_outcome: 'answered',
    initial_note: 'Asked about processing fee waiver.',
  },
  {
    name: 'Amitabh Tiwari',
    phone: '9000000015',
    loan_amount: 650000,
    source: 'Referral',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -1200,
    last_outcome: 'answered',
    initial_note: 'Needs funds next week for home renovation.',
  },
  {
    name: 'Kavita Reddy',
    phone: '9000000016',
    loan_amount: 420000,
    source: 'Partner App',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -350,
    last_outcome: 'answered',
    initial_note: 'Checking eligibility for ₹4.2L.',
  },
  {
    name: 'Manish Patel',
    phone: '9000000017',
    loan_amount: 520000,
    source: 'Google Search',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -700,
    last_outcome: 'answered',
    initial_note: 'Self-employed, has 2 years ITR.',
  },

  // New, never called (6)
  {
    name: 'Ishaan Bansal',
    phone: '9000000018',
    loan_amount: 750000,
    source: 'Website',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },
  {
    name: 'Tanvi Saxena',
    phone: '9000000019',
    loan_amount: 180000,
    source: 'Missed Call',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },
  {
    name: 'Nikhil Agarwal',
    phone: '9000000020',
    loan_amount: 1000000,
    source: 'Partner App',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },
  {
    name: 'Shreya Ghosh',
    phone: '9000000021',
    loan_amount: 280000,
    source: 'Facebook Ad',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },
  {
    name: 'Varun Chopra',
    phone: '9000000022',
    loan_amount: 460000,
    source: 'Google Search',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },
  {
    name: 'Aditi Rao',
    phone: '9000000023',
    loan_amount: 320000,
    source: 'Referral',
    status: 'new',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: null,
    last_outcome: null,
  },

  // No answer >= 4 hours ago (eligible) (3)
  {
    name: 'Suresh Yadav',
    phone: '9000000024',
    loan_amount: 220000,
    source: 'Missed Call',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -300, // 5h ago
    last_outcome: 'no_answer',
    initial_note: 'Rang full, no response.',
  },
  {
    name: 'Deepak Mishra',
    phone: '9000000025',
    loan_amount: 490000,
    source: 'Website',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -480, // 8h ago
    last_outcome: 'no_answer',
    initial_note: 'Switched off.',
  },
  {
    name: 'Rituja Sen',
    phone: '9000000026',
    loan_amount: 310000,
    source: 'Facebook Ad',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -260, // 4h 20m ago
    last_outcome: 'no_answer',
    initial_note: 'Line busy.',
  },

  // No answer < 4 hours ago (recent, should stay out of queue) (2)
  {
    name: 'Gaurav Mehta',
    phone: '9000000027',
    loan_amount: 540000,
    source: 'Partner App',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -90, // 1.5h ago
    last_outcome: 'no_answer',
    initial_note: 'Did not pick up.',
  },
  {
    name: 'Swati Hegde',
    phone: '9000000028',
    loan_amount: 270000,
    source: 'Google Search',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -45, // 45m ago
    last_outcome: 'no_answer',
    initial_note: 'No answer.',
  },

  // Cold leads (3)
  {
    name: 'Prashant Sinha',
    phone: '9000000029',
    loan_amount: 150000,
    source: 'Facebook Ad',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'cold',
    last_contact_offset_min: -1800,
    last_outcome: 'answered',
    initial_note: 'Just exploring rates, no immediate need.',
  },
  {
    name: 'Nandini Pillai',
    phone: '9000000030',
    loan_amount: 200000,
    source: 'Website',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'cold',
    last_contact_offset_min: -2100,
    last_outcome: 'answered',
    initial_note: 'Rate seemed high to them.',
  },
  {
    name: 'Harish Nambiar',
    phone: '9000000031',
    loan_amount: 380000,
    source: 'Missed Call',
    status: 'contacted',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'cold',
    last_contact_offset_min: -1500,
    last_outcome: 'answered',
    initial_note: 'Might need a loan in 3 months.',
  },

  // Not interested (2)
  {
    name: 'Kiran Bedi',
    phone: '9000000032',
    loan_amount: 400000,
    source: 'Website',
    status: 'not_interested',
    opted_out: false,
    follow_up_offset_min: null,
    interest: 'cold',
    last_contact_offset_min: -600,
    last_outcome: 'not_interested',
    initial_note: 'Already got loan from another bank.',
  },
  {
    name: 'Rajesh Khanna',
    phone: '9000000033',
    loan_amount: 250000,
    source: 'Facebook Ad',
    status: 'not_interested',
    opted_out: false,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -400,
    last_outcome: 'not_interested',
    initial_note: 'Not looking for a loan anymore.',
  },

  // Opted out (2)
  {
    name: 'Sunita Williams',
    phone: '9000000034',
    loan_amount: 600000,
    source: 'Partner App',
    status: 'contacted',
    opted_out: true,
    follow_up_offset_min: null,
    interest: 'warm',
    last_contact_offset_min: -800,
    last_outcome: 'answered',
    initial_note: 'Requested DND / opt-out from calls.',
  },
  {
    name: 'Mohan Das',
    phone: '9000000035',
    loan_amount: 330000,
    source: 'Missed Call',
    status: 'new',
    opted_out: true,
    follow_up_offset_min: null,
    interest: null,
    last_contact_offset_min: -1000,
    last_outcome: 'not_interested',
    initial_note: 'Asked not to be contacted again.',
  },
];

async function main() {
  const sql = getSql();

  console.log('Creating tables if not exist...');
  await sql`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      loan_amount INTEGER NOT NULL,
      source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      opted_out BOOLEAN NOT NULL DEFAULT FALSE,
      follow_up_at TIMESTAMPTZ,
      interest TEXT,
      last_contacted_at TIMESTAMPTZ,
      last_outcome TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS calls (
      id SERIAL PRIMARY KEY,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      outcome TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      summary TEXT,
      interest TEXT,
      next_action TEXT,
      next_date TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS auth_attempts (
      client_key TEXT PRIMARY KEY,
      failed_count INTEGER NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  console.log('Resetting leads and calls...');
  await sql`TRUNCATE TABLE calls, leads RESTART IDENTITY CASCADE`;

  console.log(`Seeding ${SEED_LEADS.length} fictional leads...`);
  for (const lead of SEED_LEADS) {
    const followUpAt = offsetDate(lead.follow_up_offset_min);
    const lastContactedAt = offsetDate(lead.last_contact_offset_min);

    const inserted = await sql`
      INSERT INTO leads (
        name, phone, loan_amount, source, status, opted_out,
        follow_up_at, interest, last_contacted_at, last_outcome
      ) VALUES (
        ${lead.name}, ${lead.phone}, ${lead.loan_amount}, ${lead.source},
        ${lead.status}, ${lead.opted_out}, ${followUpAt}, ${lead.interest},
        ${lastContactedAt}, ${lead.last_outcome}
      )
      RETURNING id
    `;

    const leadId = (inserted[0] as { id: number }).id;
    if (lead.last_outcome && lead.initial_note) {
      await sql`
        INSERT INTO calls (
          lead_id, outcome, notes, interest, next_date, created_at
        ) VALUES (
          ${leadId}, ${lead.last_outcome}, ${lead.initial_note},
          ${lead.interest}, ${followUpAt}, ${lastContactedAt ?? new Date().toISOString()}
        )
      `;
    }
  }

  console.log('Seed complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
