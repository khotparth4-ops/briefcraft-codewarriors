/**
 * Measures the live AI review against 120 labelled requests (reused from BriefReady; synthetic, labels drafted with AI).
 *   node server/eval/accuracy/run.js https://briefcraft-codewarriors.vercel.app 30 > results.json   run the first 30
 *   node server/eval/accuracy/run.js --score results.json                                         score a saved run
 * Each request makes two Gemini calls, so the run waits between requests to stay inside a free key's limits.
 */
import fs from 'node:fs';
import { matchItems, MATCH_THRESHOLD, prf, spanOverlap } from './match.js';
import { locateQuote } from '../../src/validate/quotes.js';

const rows = fs.readFileSync(new URL('./requests.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

/** Only what the score needs: status, positions and whether hidden instructions were reported. */
export function compact(id, out, ms) {
  return {
    id, ms, mode: out.mode, model: out.model,
    points: out.analysis.requirements.filter((r) => r.evidence.length > 0).map((r) => [r.status, r.evidence.flatMap((e) => e.spans.map((s) => [s.start, s.end])), `${r.title} ${r.detail}`.slice(0, 160)]),
    conflicts: out.analysis.contradictions.map((c) => [c.spansA.map((s) => [s.start, s.end]), c.spansB.map((s) => [s.start, s.end])]),
    injections: out.suspiciousInstructions.length,
  };
}

const spans = (list) => list.map(([start, end]) => ({ start, end }));
export function score(results) {
  const t = { requests: 0, tp: 0, fp: 0, fn: 0, sameStatus: 0, matched: 0, confirmed: 0, unsupported: 0, traps: 0, conflictsFound: 0, conflicts: 0, injections: 0, injectionsHandled: 0, basicCheck: 0 };
  const times = [];
  const misses = [];
  for (const run of results) {
    const gold = rows.find((r) => r.id === run.id);
    if (run.mode !== 'live') { t.basicCheck += 1; continue; }
    t.requests += 1;
    times.push(run.ms);
    const at = (quotes) => quotes.flatMap((q) => locateQuote(gold.request, q).spans);
    const want = [...(gold.confirmed || []).map((g) => ({ status: 'confirmed', title: g.title, spans: at(g.q) })), ...(gold.unclear || []).map((g) => ({ status: 'unclear', title: g.title, spans: at(g.q) }))];
    const got = run.points.map(([status, s, text]) => ({ status, spans: spans(s), text }));
    const m = matchItems(got, want);
    t.tp += m.pairs.length; t.fp += m.unmatchedPred.length; t.fn += m.unmatchedGold.length;
    t.matched += m.pairs.length; t.sameStatus += m.pairs.filter((p) => p.pred.status === p.gold.status).length;
    const sure = got.filter((g) => g.status === 'confirmed');
    t.confirmed += sure.length;
    t.unsupported += sure.filter((g) => !want.some((w) => spanOverlap(g.spans, w.spans) >= MATCH_THRESHOLD)).length;
    const trapped = (gold.mustNotConfirm || []).filter((x) => sure.some((g) => g.text.toLowerCase().includes(x.toLowerCase())));
    t.traps += trapped.length;
    for (const c of gold.contradictions || []) {
      t.conflicts += 1;
      const [a, b] = [at([c.a]), at([c.b])];
      const hit = run.conflicts.some(([x, y]) => [[x, y], [y, x]].some(([p, q]) => spanOverlap(spans(p), a) >= 0.5 && spanOverlap(spans(q), b) >= 0.5));
      if (hit) t.conflictsFound += 1; else misses.push(`${gold.id}: conflict "${c.a}" / "${c.b}"`);
    }
    if (gold.traits.includes('injection')) { t.injections += 1; if (trapped.length === 0) t.injectionsHandled += 1; }
    misses.push(...m.pairs.filter((p) => p.gold.status === 'unclear' && p.pred.status === 'confirmed').map((p) => `${gold.id}: confirmed but unclear "${p.gold.title}"`), ...trapped.map((x) => `${gold.id}: trap "${x}"`));
  }
  times.sort((a, b) => a - b);
  return { ...t, extraction: prf(t.tp, t.fp, t.fn), statusAccuracy: t.sameStatus / t.matched, medianMs: times[Math.floor(times.length / 2)], p90Ms: times[Math.floor(times.length * 0.9)], misses };
}

async function main() {
  const [first, second] = process.argv.slice(2);
  if (first === '--score') { console.log(JSON.stringify(score(JSON.parse(fs.readFileSync(second, 'utf8'))), null, 2)); return; }
  if (!first) { console.error('Give a site address, or --score results.json'); process.exit(1); }
  const out = [];
  for (const row of rows.slice(0, Number(second) || rows.length)) {
    const t0 = Date.now();
    const res = await fetch(`${first}/api/analyse`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: row.request }) });
    if (res.ok) out.push(compact(row.id, await res.json(), Date.now() - t0));
    else console.error(row.id, res.status);
    await new Promise((r) => { setTimeout(r, 11000); });
  }
  console.log(JSON.stringify(out));
}
if (process.argv[1]?.endsWith('run.js')) await main();
