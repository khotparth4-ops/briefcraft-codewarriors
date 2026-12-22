import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { analyzeRequest } from '../src/ai/pipeline.js';
import { checkInvariants } from '../src/validate/invariants.js';

function scriptedProvider(responses) {
  let i = 0;
  return {
    name: 'gemini',
    model: 'scripted-test',
    fallbackModels: [],
    async generateJson() {
      const next = responses[i++];
      if (next instanceof Error) throw next;
      return { text: next, model: 'scripted-test' };
    },
  };
}

async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test('pipeline enforces No Quote No Confirmation, retries invalid JSON, and holds contradicted items open', async () => {
  const text = 'We need a bakery website with 3 pages and a contact form. Also build 7 pages total. Launch before Diwali. Contact owner@cake.in.';
  const validJson = JSON.stringify({
    projectTitle: 'Bakery Website',
    summary: 'Bakery website with contact form.',
    requirements: [
      { category: 'feature', status: 'confirmed', title: 'Contact form', detail: 'Include contact form', quotes: ['a contact form'], clarificationNeeded: '', impact: 'high', whyItMatters: 'Core feature' },
      { category: 'page', status: 'confirmed', title: 'Page count', detail: '3 pages', quotes: ['3 pages'], clarificationNeeded: '', impact: 'high', whyItMatters: 'Drives price' },
      { category: 'technical', status: 'confirmed', title: 'Stripe payments', detail: 'Integrate Stripe', quotes: ['Stripe checkout'], clarificationNeeded: '', impact: 'medium', whyItMatters: 'Hallucinated by model' },
      { category: 'budget', status: 'missing', title: 'Budget', detail: 'No budget given', quotes: [], clarificationNeeded: 'What is your budget?', impact: 'high', whyItMatters: 'Needed to quote' },
    ],
    contradictions: [
      { summary: '3 pages vs 7 pages', quoteA: '3 pages', quoteB: '7 pages total', question: 'Do you need 3 pages or 7 pages?' },
    ],
    assumptions: ['Client will supply cake photos.'],
  });

  // First response invalid JSON -> second succeeds
  const provider = scriptedProvider(['not valid json {{{', validJson]);
  const res = await analyzeRequest(text, { provider, domain: 'auto', today: '2026-10-01' });

  assert.equal(res.mode, 'live');
  assert.equal(res.maskedCount, 1);
  assert.deepEqual(checkInvariants(res), []);

  const contact = res.analysis.requirements.find((r) => r.title === 'Contact form');
  assert.equal(contact.status, 'confirmed');

  const hallucinated = res.analysis.requirements.find((r) => r.title === 'Stripe payments');
  assert.equal(hallucinated.status, 'needs_review', 'fabricated quote must be downgraded from confirmed');

  const pageCount = res.analysis.requirements.find((r) => r.title === 'Page count');
  assert.equal(pageCount.status, 'unclear', 'contradicted requirement must be held unclear');

  assert.equal(res.analysis.contradictions.length, 1);
  assert.equal(res.analysis.contradictions[0].resolved, false);
  assert.ok(res.dateHints.some((d) => d.id === 'date_diwali'));
});

test('HTTP API: /health, /analyse (quick check), /compare-scope, /suggest, /extract validation, headers and rate limit', async () => {
  const cfg = loadConfig({ NODE_ENV: 'test', RATE_LIMIT_PER_10MIN: '5' });
  const app = createApp({ cfg, provider: null, accessLog: false });

  await withServer(app, async (base) => {
    const h = await fetch(`${base}/api/health`);
    assert.equal(h.status, 200);
    assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(h.headers.get('x-frame-options'), 'DENY');
    assert.equal(h.headers.get('cache-control'), 'no-store');
    const health = await h.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.mode, 'quick_check');

    // Too short rejected
    const bad = await fetch(`${base}/api/analyse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'short' }),
    });
    assert.equal(bad.status, 400);

    // Quick-check succeeds and confirms 0 items
    const ok = await fetch(`${base}/api/analyse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Build a modern website quickly with unlimited revisions and payment after launch.' }),
    });
    assert.equal(ok.status, 200);
    const data = await ok.json();
    assert.equal(data.mode, 'quick_check');
    assert.equal(data.analysis.requirements.filter((r) => r.status === 'confirmed').length, 0);
    assert.ok(data.riskFlags.length >= 2);
    assert.deepEqual(checkInvariants(data), []);

    // /extract refuses bad MIME before any AI call
    const badMime = await fetch(`${base}/api/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType: 'application/x-msdownload', dataBase64: 'TVqQ', filename: 'evil.exe' }),
    });
    assert.equal(badMime.status, 400);

    // /suggest returns 503 AI_NOT_CONFIGURED (never fakes suggestions)
    const sug = await fetch(`${base}/api/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseline: { requirements: [{ id: 'R1', title: 'Home page' }] } }),
    });
    assert.equal(sug.status, 503);

    // /compare-scope returns 503 AI_NOT_CONFIGURED without AI key
    const sc = await fetch(`${base}/api/compare-scope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseline: { requirements: [{ id: 'R1', title: 'Home page' }] }, text: 'Please add a blog too.' }),
    });
    assert.equal(sc.status, 503);

    // 6th call hits rate limit (429 + Retry-After)
    const flood = await fetch(`${base}/api/analyse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Build a clean portfolio website with 4 pages and a contact form.' }),
    });
    assert.equal(flood.status, 429);
    assert.ok(Number(flood.headers.get('retry-after')) >= 1);

    // Unknown API route returns JSON 404
    const nf = await fetch(`${base}/api/does-not-exist`);
    assert.equal(nf.status, 404);
    const nfJson = await nf.json();
    assert.equal(nfJson.error.code, 'NOT_FOUND');
  });
});

test('HTTP API: /compare-scope and /suggest work end-to-end with AI provider', async () => {
  const provider = scriptedProvider([
    JSON.stringify({
      verdict: 'Client answered page count and requested a new blog.',
      scopeExpansion: true,
      changes: [
        { type: 'resolves', title: 'Page count settled', detail: '5 pages total', quotes: ['5 pages total'], baselineIds: ['R1'], scopeEffect: 'neutral', reason: 'Answers open page count' },
        { type: 'new', title: 'Add a blog', detail: 'Client added a blog', quotes: ['add a blog'], baselineIds: [], scopeEffect: 'expands', reason: 'New deliverable' },
      ],
    }),
    JSON.stringify({
      suggestions: [
        { title: 'WhatsApp inquiry button', rationale: 'Helps local clients message in one tap.', effort: 'small' },
        { title: 'SEO sitemap & metadata', rationale: 'Improves Google discoverability at launch.', effort: 'small' },
      ],
    }),
  ]);
  const app = createApp({ cfg: loadConfig({ NODE_ENV: 'test' }), provider, accessLog: false });

  await withServer(app, async (base) => {
    const scRes = await fetch(`${base}/api/compare-scope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseline: { requirements: [{ id: 'R1', status: 'missing', title: 'Page count' }] },
        text: 'Let us do 5 pages total and also add a blog.',
      }),
    });
    assert.equal(scRes.status, 200);
    const sc = await scRes.json();
    assert.equal(sc.summary.scopeExpansion, true);
    assert.equal(sc.changes.length, 2);
    assert.ok(sc.changes.every((c) => c.decision === 'pending'));
    assert.equal(sc.changes[0].evidence[0].quote, '5 pages total');

    const sugRes = await fetch(`${base}/api/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseline: { requirements: [{ id: 'R1', title: 'Contact form' }] }, projectType: 'web_dev' }),
    });
    assert.equal(sugRes.status, 200);
    const sug = await sugRes.json();
    assert.equal(sug.suggestions.length, 2);
    assert.ok(sug.suggestions.every((s) => s.confirmed === false && s.optional === true));
  });
});
