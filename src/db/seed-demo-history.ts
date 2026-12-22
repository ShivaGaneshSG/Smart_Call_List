import { getSql } from '../lib/db';

const OUTCOMES = ['answered', 'no_answer', 'call_back', 'not_interested'] as const;
const SAMPLE_NOTES: Record<(typeof OUTCOMES)[number], string[]> = {
  answered: [
    'Discussed personal loan eligibility and tenure options.',
    'Customer asked for 24-month EMI breakdown.',
    'Documents ready, will share salary slips on WhatsApp.',
  ],
  no_answer: ['Rang full, no response.', 'Phone switched off.', 'Line busy, try later.'],
  call_back: [
    'In a meeting, asked to call back tomorrow.',
    'Driving right now, requested evening callback.',
  ],
  not_interested: [
    'Already took a loan from another bank.',
    'Not looking for funds right now.',
  ],
};

async function main() {
  const sql = getSql();

  await sql`
    ALTER TABLE calls
    ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ai_edited BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ai_failed BOOLEAN NOT NULL DEFAULT FALSE
  `;

  const leads = await sql`SELECT id FROM leads ORDER BY id ASC`;
  if (leads.length === 0) {
    console.error('No leads found. Run `npm run reset-seed` first.');
    process.exit(1);
  }

  console.log('Generating ~30 days of fictional call history...');
  const now = Date.now();
  let inserted = 0;

  for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
    const callsToday = 3 + (dayOffset % 4); // 3 to 6 calls per day
    for (let i = 0; i < callsToday; i++) {
      const lead = leads[(dayOffset * 5 + i) % leads.length] as { id: number };
      const outcome = OUTCOMES[(dayOffset + i) % OUTCOMES.length];
      const notesList = SAMPLE_NOTES[outcome];
      const notes = notesList[(dayOffset + i) % notesList.length];

      const hourOffset = 9 + ((i * 2) % 9); // 9 AM - 5 PM
      const createdAt = new Date(
        now - dayOffset * 24 * 60 * 60 * 1000 - (18 - hourOffset) * 60 * 60 * 1000
      ).toISOString();

      const aiGenerated = outcome === 'answered' || outcome === 'call_back';
      const aiEdited = aiGenerated && i % 2 === 0;
      const aiFailed = !aiGenerated && i % 3 === 0;
      const summary = aiGenerated ? `${outcome.replace('_', ' ')}: ${notes.slice(0, 45)}` : null;

      await sql`
        INSERT INTO calls (
          lead_id, outcome, notes, summary, ai_generated, ai_edited, ai_failed, created_at
        ) VALUES (
          ${lead.id}, ${outcome}, ${notes}, ${summary},
          ${aiGenerated}, ${aiEdited}, ${aiFailed}, ${createdAt}
        )
      `;
      inserted++;
    }
  }

  console.log(`Inserted ${inserted} demo calls across 30 days.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Demo history seed failed:', err);
  process.exit(1);
});
