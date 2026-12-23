import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

test('full-stack E2E smoke: built SPA, /brief/ fallback, security headers, /api/analyse guards, and no sourcemaps', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Health endpoint & security headers
    const rHealth = await fetch(`${base}/api/health`);
    assert.equal(rHealth.status, 200);
    assert.equal(rHealth.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(rHealth.headers.get('x-frame-options'), 'DENY');
    assert.match(rHealth.headers.get('cache-control') || '', /no-store/);
    const health = await rHealth.json();
    assert.equal(health.status, 'ok');

    // 2. Full analyse with PII + Hinglish vague + Terms risk + Festival date + Contradiction
    const rAn = await fetch(`${base}/api/analyse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'auto',
        text: 'Hi, email me at test@bakery.in or +91 98220 44556. Need a 3 page website jaldi before Diwali, actually 6 pages total, with unlimited revisions and payment after launch. Budget around Rs 50,000.',
      }),
    });
    assert.equal(rAn.status, 200);
    const an = await rAn.json();
    assert.equal(an.mode, 'quick_check');
    assert.ok(an.maskedCount >= 2, 'Should mask email and phone');
    assert.ok(an.riskFlags.length >= 2, 'Should flag unlimited revisions and payment after launch');
    assert.ok(an.dateHints.some((d) => /diwali/i.test(d.quote)), 'Should resolve Diwali');
    assert.ok(an.analysis.contradictions.length >= 1, 'Should detect 3 page vs 6 pages contradiction');
    assert.ok(an.questions.length >= 3, 'Should generate client questions');
    assert.equal(an.readiness.confirmedCount, 0, 'Quick Check confirms 0 items');

    // 3. Reject unsupported upload MIME
    const rExt = await fetch(`${base}/api/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType: 'application/x-msdownload', dataBase64: 'AAAA', filename: 'evil.exe' }),
    });
    assert.equal(rExt.status, 400);

    // 4. Built SPA serving & /brief/ fallback (when client/dist exists)
    if (fs.existsSync(clientDist)) {
      const rHome = await fetch(`${base}/`);
      assert.equal(rHome.status, 200);
      const html = await rHome.text();
      assert.match(html, /<title>BriefCraft/);

      const rBrief = await fetch(`${base}/brief/`);
      assert.equal(rBrief.status, 200);
      const briefHtml = await rBrief.text();
      assert.match(briefHtml, /root/);

      const assets = fs.readdirSync(path.join(clientDist, 'assets'));
      assert.equal(assets.filter((f) => f.endsWith('.map')).length, 0, 'Production build must not ship sourcemaps');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
