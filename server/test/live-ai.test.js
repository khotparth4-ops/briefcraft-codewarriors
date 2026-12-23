import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiProvider } from '../src/ai/gemini.js';
import { loadConfig } from '../src/config.js';
import { analyzeRequest } from '../src/ai/pipeline.js';

/** These cases come from the first reviews made with a real Gemini key. */

const item = (over) => ({ category: 'feature', status: 'confirmed', title: 'Point', detail: 'Point', quotes: [], ...over });
const provider = (...answers) => {
  const calls = [];
  return {
    name: 'fake', model: 'fake-1', fallbackModels: [], calls,
    async generateJson(req) {
      calls.push(req);
      return { text: JSON.stringify(answers[calls.length - 1] ?? { overview: '', questions: [] }), model: 'fake-1' };
    },
  };
};
const byTitle = (out, t) => out.analysis.requirements.find((r) => r.title === t);

test('a design wish made only of vague words is never confirmed', async () => {
  const text = 'We need a 5 page site for our clinic. Make it modern and simple. Use a blue and white modern look on the gallery.';
  const out = await analyzeRequest(text, { provider: provider({ requirements: [
    item({ category: 'design', title: 'Style', quotes: ['Make it modern and simple'] }),
    item({ category: 'design', title: 'Colours', quotes: ['blue and white modern look'] }),
    item({ category: 'page', title: 'Pages', quotes: ['5 page site for our clinic'] }),
  ] }) });
  assert.equal(byTitle(out, 'Style').status, 'unclear');
  assert.match(byTitle(out, 'Style').clarificationNeeded, /modern.*must-have/s, 'asks about both words');
  assert.equal(byTitle(out, 'Colours').status, 'confirmed', 'a named colour is concrete');
  assert.equal(byTitle(out, 'Pages').status, 'confirmed');
});

test('a price left for later is not a confirmed budget and earns no budget points', async () => {
  const text = 'Bhai 4 page website chahiye. Rate baad mein decide karenge aur payment delivery pe denge.';
  const out = await analyzeRequest(text, { provider: provider({ requirements: [
    item({ category: 'budget', title: 'Rate', quotes: ['Rate baad mein decide karenge'] }),
    item({ category: 'budget', title: 'Payment', quotes: ['payment delivery pe denge'] }),
  ] }) });
  assert.equal(byTitle(out, 'Rate').status, 'unclear');
  assert.equal(byTitle(out, 'Payment').status, 'confirmed', 'when to pay was stated');
  assert.equal(out.readiness.breakdown.find((b) => /Budget/.test(b.label)).points, 0);
});

test('the wording pass cannot hold a finished review for long', async () => {
  const ai = provider({ requirements: [item({ quotes: ['5 page site'] })] });
  await analyzeRequest('We need a 5 page site for our clinic.', { provider: ai });
  assert.ok(ai.calls[1].budgetMs <= 12000);
});

const client = (behave) => {
  const seen = [];
  return { seen, models: { generateContent: ({ model, config }) => { seen.push(model); return behave(model, config.abortSignal); } } };
};
const hang = (signal) => new Promise((_, no) => { signal.addEventListener('abort', () => no(new Error('aborted'))); });

test('a stalled model is overtaken by the next one', async () => {
  const ai = client((m, s) => (m === 'a' ? hang(s) : Promise.resolve({ text: '{}' })));
  const t = Date.now();
  const res = await createGeminiProvider({ client: ai, model: 'a', fallbackModels: ['b', 'c'], hedgeMs: 30 }).generateJson({ systemPrompt: '', userPrompt: '' });
  assert.equal(res.model, 'b');
  assert.ok(Date.now() - t < 1000);
  assert.deepEqual(ai.seen, ['a', 'b']);
});

test('the fast model is tried again after the first backup', async (t) => {
  t.mock.method(console, 'warn', () => {});
  let n = 0;
  const ai = client((m) => { n += 1; return n < 3 ? Promise.reject(new Error('503')) : Promise.resolve({ text: '{}' }); });
  await createGeminiProvider({ client: ai, model: 'a', fallbackModels: ['b', 'c'], hedgeMs: 5000 }).generateJson({ systemPrompt: '', userPrompt: '' });
  assert.deepEqual(ai.seen, ['a', 'b', 'a']);
});

test('a slow but healthy model can still win', async () => {
  const ai = client((m, s) => (m === 'a' ? new Promise((ok) => { setTimeout(() => ok({ text: '{}' }), 80); }) : hang(s)));
  const res = await createGeminiProvider({ client: ai, model: 'a', fallbackModels: ['b'], hedgeMs: 30 }).generateJson({ systemPrompt: '', userPrompt: '' });
  assert.equal(res.model, 'a');
});

test('a fast failure moves on at once, and every reason is logged without the key', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const ai = client((m) => Promise.reject(new Error(`${m} said 429 AIzaSECRETSECRET`)));
  const started = Date.now();
  await assert.rejects(createGeminiProvider({ client: ai, model: 'a', fallbackModels: ['b'], hedgeMs: 5000 }).generateJson({ systemPrompt: '', userPrompt: '' }), { code: 'AI_UNAVAILABLE' });
  assert.ok(Date.now() - started < 1000);
  const said = log.mock.calls.map((c) => c.arguments.join(' ')).join('\n');
  assert.match(said, /a said 429/);
  assert.match(said, /b said 429/);
  assert.doesNotMatch(said, /AIzaSECRET/);
});

test('when nothing answers, the time budget is respected', async (t) => {
  t.mock.method(console, 'error', () => {});
  const ai = client((_m, s) => hang(s));
  const started = Date.now();
  await assert.rejects(createGeminiProvider({ client: ai, model: 'a', fallbackModels: ['b'], hedgeMs: 20 }).generateJson({ systemPrompt: '', userPrompt: '', budgetMs: 150 }), { code: 'AI_UNAVAILABLE' });
  assert.ok(Date.now() - started < 1000);
});

test('the default models are ones a new Gemini key may use', () => {
  const cfg = loadConfig({});
  assert.doesNotMatch([cfg.geminiModel, ...cfg.geminiFallbackModels].join(), /2\.5/);
});

test('a point the client is unsure about is never confirmed', async () => {
  const text = 'Clinic booking for 4 therapists. Someone needs to set up the schedules, probably reception. Maybe a blog later. Content is ready and may be reused. Launch in May 2027.';
  const out = await analyzeRequest(text, { provider: provider({ requirements: [
    item({ title: 'Schedules', quotes: ['Someone needs to set up the schedules, probably reception'] }),
    item({ title: 'Blog', quotes: ['Maybe a blog later'] }),
    item({ title: 'Therapists', quotes: ['4 therapists'] }),
    item({ title: 'Content', quotes: ['Content is ready'] }),
    item({ title: 'Launch', category: 'timeline', quotes: ['Launch in May 2027'] }),
  ] }) });
  assert.deepEqual(['Schedules', 'Blog', 'Therapists', 'Content', 'Launch'].map((t) => byTitle(out, t).status), ['unclear', 'unclear', 'confirmed', 'confirmed', 'confirmed']);
  assert.match(byTitle(out, 'Schedules').clarificationNeeded, /probably reception/);
});
