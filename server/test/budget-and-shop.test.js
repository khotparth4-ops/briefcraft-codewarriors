import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { analyzeRequest } from '../src/ai/pipeline.js';
import { findBudgetConflict } from '../src/analysis/budget.js';
import { detectLens } from '../src/analysis/lenses.js';
import { shopTrades } from '../src/trades/index.js';
import { NON_VENDOR_REQUESTS, VENDOR_REQUESTS } from './shop-orders.fixture.js';

test('two different budgets in one message are an open conflict', async () => {
  for (const [text, a, b] of [
    ['We need a 5 page site. Budget is Rs 40,000. Actually our budget is Rs 60,000 max.', 'Rs 40,000', 'Rs 60,000'],
    ['Website chahiye, budget 40k hai. Actually 60k kar lo.', '40k', '60k'],
    ['Total cost ₹50,000. We can pay a total price of ₹35,000.', '₹50,000', '₹35,000'],
  ]) {
    const hit = findBudgetConflict(text);
    assert.deepEqual([hit?.a.quote, hit?.b.quote], [a, b], text);
    for (const x of [hit.a, hit.b]) assert.equal(text.slice(x.spans[0].start, x.spans[0].end), x.quote);
  }
  const out = await analyzeRequest('We need a 5 page site. Budget is Rs 40,000. Actually our budget is Rs 60,000 max.');
  assert.equal(out.analysis.contradictions.length, 1);
  assert.equal(out.questions[0].priority, 'high');
});

test('other money in the message is not a second budget', () => {
  for (const text of [
    'Budget is Rs 50,000 and we can give Rs 10,000 advance.',
    'Budget Rs 40,000 to 50,000 for the site.',
    'Budget 50k. Yes, the budget is Rs 50,000.',
    'Budget is Rs 60,000. Hosting budget is Rs 5,000 a month.',
    'Our budget is 40k but it can stretch to 50k.',
    'Budget 2 lakh. We sell cakes at Rs 500 each.',
    '5 pages, 3 revisions, launch in 20 days.',
  ]) assert.equal(findBudgetConflict(text), null, text);
});

test('shop orders: the trade is recognised in all 40 labelled messages', () => {
  const wrong = VENDOR_REQUESTS.filter((r) => shopTrades(r.request)[0]?.id !== r.trade).map((r) => r.id);
  assert.deepEqual(wrong, []);
  for (const text of NON_VENDOR_REQUESTS) assert.notEqual(detectLens(text).id, 'vendor', text);
});

test('shop orders: open details are found with precision and recall of at least 85%', async () => {
  let tp = 0; let fp = 0; let fn = 0;
  const { TRADES } = await import('../src/trades/index.js');
  for (const r of VENDOR_REQUESTS) {
    const trade = TRADES.find((t) => t.id === r.trade);
    const out = await analyzeRequest(r.request, { domain: 'vendor' });
    const got = new Set();
    for (const q of out.analysis.requirements) {
      if (q.trade !== trade.id && !q.unit) continue;
      for (const d of trade.must_ask) {
        if (q.unit ? new RegExp(d.detect, 'iu').test(q.evidence[0].quote) : q.title.startsWith(d.label)) got.add(d.id);
      }
    }
    for (const id of got) (r.open.includes(id) ? tp++ : fp++);
    fn += r.open.filter((id) => !got.has(id)).length;
    assert.equal(out.readiness.confirmedCount, 0, 'the rules never confirm');
  }
  const p = tp / (tp + fp); const rec = tp / (tp + fn);
  console.log(`shop orders: precision ${(p * 100).toFixed(1)}%, recall ${(rec * 100).toFixed(1)}%`);
  assert.ok(p >= 0.85 && rec >= 0.85);
});

test('shop orders: an undecided detail or a unit without a number is never confirmed', async () => {
  const text = 'Bhaiya flex chahiye 10x4, design baad mein bhejenge, kal shaam tak ready karna.';
  const ai = { name: 'f', model: 'f', async generateJson() {
    return { model: 'f', text: JSON.stringify({ overview: '', questions: [], requirements: [
      { category: 'deliverable', status: 'confirmed', title: 'Size', detail: 'Flex of 10x4', quotes: ['flex chahiye 10x4'] },
      { category: 'content', status: 'confirmed', title: 'Design', detail: 'Design comes later', quotes: ['design baad mein bhejenge'] },
    ] }) };
  } };
  const out = await analyzeRequest(text, { provider: ai });
  assert.equal(out.lens.id, 'vendor');
  assert.deepEqual(out.analysis.requirements.filter((r) => r.status === 'confirmed').map((r) => r.title), []);
  assert.equal(out.shop.language, 'hinglish');
});

test('the 120 software requests are not mistaken for shop orders', () => {
  const rows = fs.readFileSync(new URL('../eval/accuracy/requests.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(rows.length, 120);
  assert.deepEqual(rows.filter((r) => detectLens(r.request).id === 'vendor').map((r) => r.id), []);
});

test('details the client did state are not asked again', async () => {
  const out = await analyzeRequest('We need a 5-page website for our clinic. Dr Mehta will send all the text and photos by 5 January 2027.');
  const titles = out.analysis.requirements.map((r) => r.title);
  assert.ok(!titles.includes('Exact pages or screens') && !titles.includes('Content and asset ownership'), titles.join());
});
