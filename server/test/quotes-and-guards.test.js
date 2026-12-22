import test from 'node:test';
import assert from 'node:assert/strict';
import { locateQuote, verifyEvidence } from '../src/validate/quotes.js';
import { findVagueTerms } from '../src/analysis/vague.js';
import { findRiskFlags } from '../src/analysis/riskFlags.js';
import { findDateHints } from '../src/analysis/dates.js';
import { detectLens } from '../src/analysis/lenses.js';
import { computeReadiness } from '../src/analysis/readiness.js';
import { assembleBrief, TBC } from '../src/analysis/brief.js';

test('locateQuote verifies exact verbatim quotes, typographic punctuation, ellipsis fragments, and rejects paraphrases', () => {
  const text = 'We need a "modern" website — 5 pages, a contact form, and launch before Diwali.';
  const exact = locateQuote(text, '5 pages, a contact form');
  assert.equal(exact.found, true);
  assert.equal(text.slice(exact.spans[0].start, exact.spans[0].end), '5 pages, a contact form');

  const dash = locateQuote(text, 'website - 5 pages');
  assert.equal(dash.found, true);

  const stitched = locateQuote(text, '5 pages ... before Diwali');
  assert.equal(stitched.found, true);
  assert.equal(stitched.spans.length, 2);

  const fabricated = locateQuote(text, 'built with Next.js and Stripe');
  assert.equal(fabricated.found, false);

  const check = verifyEvidence(text, ['contact form', 'invented detail']);
  assert.equal(check.verified.length, 1);
  assert.deepEqual(check.rejected, ['invented detail']);
});

test('vague terms guard detects English, Hindi, and Hinglish vague wording with exact spans', () => {
  const text = 'Build a modern website jaldi, achha sa design like Nike with reasonable pricing.';
  const hits = findVagueTerms(text);
  const quotes = hits.map((h) => h.quote.toLowerCase());
  assert.ok(quotes.includes('modern'));
  assert.ok(quotes.includes('jaldi'));
  assert.ok(quotes.includes('achha sa'));
  assert.ok(quotes.includes('like nike'));
  assert.ok(quotes.includes('reasonable'));
  for (const h of hits) {
    assert.equal(text.slice(h.spans[0].start, h.spans[0].end), h.quote);
  }
});

test('risky terms guard flags commercial risks with polite suggested replies', () => {
  const text = 'We want unlimited revisions and payment after launch. Also rate baad mein decide karenge.';
  const flags = findRiskFlags(text);
  const ids = flags.map((f) => f.id);
  assert.ok(ids.includes('unlimited_revisions'));
  assert.ok(ids.includes('payment_after_launch'));
  assert.ok(ids.includes('price_later'));
  for (const f of flags) {
    assert.ok(f.suggestedReply.length > 20);
    assert.equal(text.slice(f.spans[0].start, f.spans[0].end), f.quote);
  }
});

test('Indian festival & relative date resolver resolves Hinglish offsets and month end', () => {
  const hints = findDateHints('Website Diwali ke 10 din pehle chahiye and draft by month end.', { today: '2026-10-01' });
  const diwali = hints.find((h) => h.id === 'date_diwali');
  assert.ok(diwali, 'Diwali hint found');
  assert.equal(diwali.suggestedDate, '2026-10-29'); // 10 days before 2026-11-08
  const monthEnd = hints.find((h) => h.id === 'date_month_end');
  assert.equal(monthEnd.suggestedDate, '2026-10-31');
});

test('lens detection classifies domain requests accurately and respects explicit user choice', () => {
  assert.equal(detectLens('Need 2 Instagram reels for our brand deal with 3-month usage rights').id, 'creator');
  assert.equal(detectLens('Edit my 15 minute YouTube video with subtitles and a thumbnail').id, 'video_editor');
  assert.equal(detectLens('Logo and brand guidelines in Figma with 3 concepts').id, 'designer');
  assert.equal(detectLens('Build a Shopify store with login and checkout').id, 'web_dev');
  assert.equal(detectLens('Build a website', 'designer').id, 'designer');
});

test('brief assembly includes only Confirmed items and marks unresolved fields TO BE CONFIRMED', () => {
  const reqs = [
    { id: 'R1', category: 'page', status: 'confirmed', title: 'Contact form', detail: 'Include a contact form', evidence: [{ quote: 'contact form', spans: [{ start: 0, end: 12 }] }] },
    { id: 'R2', category: 'budget', status: 'missing', title: 'Project budget', detail: '', evidence: [], clarificationNeeded: 'What is the budget?' },
  ];
  const brief = assembleBrief({ projectTitle: 'Bakery Site', overview: 'Confirmed contact form.', requirements: reqs, contradictions: [] });
  assert.equal(brief.checklist.length, 1);
  assert.equal(brief.checklist[0].text, 'Contact form');
  const tb = brief.sections.find((s) => s.key === 'timeline_budget');
  assert.equal(tb.items.length, 0);
  assert.equal(tb.pending[0].value, TBC);

  const score = computeReadiness({ requirements: reqs, contradictions: [{ id: 'C1', resolved: false }], mode: 'live' });
  assert.ok(score.score >= 0 && score.score <= 100);
  assert.ok(score.breakdown.some((b) => b.points === -8));
});
