import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeBriefLink, decodeBriefHash } from '../../client/src/lib/briefLink.js';
import { generateBuildPrompt } from '../../client/src/lib/buildPrompt.js';
import { scanPreflight } from '../../client/src/lib/preflightRadar.js';

test('encodeBriefLink and decodeBriefHash round-trip cleanly with zero data loss', async () => {
  const sampleBrief = {
    title: 'Pune Bakery Website',
    overview: 'Confirmed 5-page bakery storefront.',
    sections: [
      {
        key: 'deliverables',
        title: 'Confirmed deliverables & pages',
        items: [{ id: 'R1', text: '5-page storefront with WhatsApp ordering', quote: '5-page website' }],
        pending: [{ id: 'R2', label: 'Launch date', value: 'TO BE CONFIRMED' }],
      },
    ],
    openDecisions: ['Launch date: What exact date do you need it live?'],
    assumptions: [{ text: 'Client provides product photos', requiresApproval: true }],
  };

  const url = await encodeBriefLink(sampleBrief, { score: 62, label: 'Nearly ready' }, 'https://example.test');
  assert.ok(url.startsWith('https://example.test/brief/#b1.') || url.startsWith('https://example.test/brief/#b0.'));

  const hash = url.slice(url.indexOf('#'));
  const decoded = await decodeBriefHash(hash);

  assert.equal(decoded.v, 1);
  assert.equal(decoded.title, 'Pune Bakery Website');
  assert.equal(decoded.readiness.score, 62);
  assert.equal(decoded.sections.length, 1);
  assert.deepEqual(decoded.sections[0].items, ['5-page storefront with WhatsApp ordering']);
  assert.deepEqual(decoded.sections[0].pending, [['Launch date', 'TO BE CONFIRMED']]);
  assert.deepEqual(decoded.openDecisions, ['Launch date: What exact date do you need it live?']);
});

test('decodeBriefHash rejects empty, truncated, or unsupported hashes with clear errors', async () => {
  await assert.rejects(() => decodeBriefHash(''), /no brief data/i);
  await assert.rejects(() => decodeBriefHash('#badformat'), /damaged or incomplete/i);
  await assert.rejects(() => decodeBriefHash('#z9.AAAA'), /not supported/i);
  await assert.rejects(() => decodeBriefHash('#b1.not-valid-deflate-data'), /damaged or incomplete/i);
});

test('generateBuildPrompt includes accepted reply changes and keeps open/pending items under DO NOT ASSUME', () => {
  const prompt = generateBuildPrompt({
    brief: { title: 'Studio Site' },
    analysis: {
      requirements: [
        { id: 'R1', status: 'confirmed', title: 'Landing page', detail: 'One-page site', evidence: [{ quote: 'one-page site' }] },
        { id: 'R2', status: 'missing', title: 'Budget', clarificationNeeded: 'What is the total budget?' },
      ],
      contradictions: [
        { id: 'C1', quoteA: '3 pages', quoteB: '7 pages' },
      ],
    },
    scopeChecks: [
      {
        id: 'SC-1',
        response: {
          changes: [
            { id: 'CH-1', type: 'resolves', title: 'Confirmed budget', detail: 'Budget is Rs 60,000', evidence: [{ quote: 'Rs 60,000' }] },
            { id: 'CH-2', type: 'new', title: 'Blog module', detail: 'Add a blog', evidence: [{ quote: 'add a blog' }] },
          ],
        },
        decisions: { 'CH-1': 'accepted', 'CH-2': 'pending' },
      },
    ],
  });

  assert.match(prompt, /Landing page: One-page site \[Client quote: "one-page site"\]/);
  assert.match(prompt, /\[RESOLVES\] Confirmed budget: Budget is Rs 60,000/);
  assert.match(prompt, /\[CONFLICT\] "3 pages" vs\. "7 pages"/);
  assert.match(prompt, /\[PENDING REPLY\] Blog module/);
  assert.doesNotMatch(prompt, /## Accepted Follow-Up Changes[\s\S]*Blog module[\s\S]*## Open Decisions/);
});

test('scanPreflight (0ms Pre-Flight Risk Radar) detects vague Hinglish, risks, dates, PII, and count conflicts', () => {
  const res = scanPreflight('Bhai accha sa 4-page site jaldi before Diwali, actually 8 pages total, unlimited revisions and payment after launch. Call +91 98220 44556.');
  assert.ok(res.vague.length >= 2);
  assert.ok(res.risks.length >= 2);
  assert.ok(res.dates.length >= 1);
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.piiCount, 1);
  assert.ok(res.total >= 7);
});
