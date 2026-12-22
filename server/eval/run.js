import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeRequest } from '../src/ai/pipeline.js';
import { checkInvariants } from '../src/validate/invariants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datasetPath = path.join(__dirname, 'dataset.jsonl');

async function main() {
  const rows = fs
    .readFileSync(datasetPath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  const totals = {
    cases: rows.length,
    invariantsPassed: 0,
    unsupportedConfirmed: 0,
    vagueExpected: 0,
    vagueHit: 0,
    riskExpected: 0,
    riskHit: 0,
    dateExpected: 0,
    dateHit: 0,
    conflictExpected: 0,
    conflictHit: 0,
    injectionExpected: 0,
    injectionHit: 0,
    piiExpected: 0,
    piiHit: 0,
  };

  const failures = [];

  for (const row of rows) {
    const res = await analyzeRequest(row.text, { domain: row.domain, today: '2026-06-01' });
    const inv = checkInvariants(res);
    if (inv.length === 0) totals.invariantsPassed += 1;
    else failures.push(`${row.id}: invariant failure (${inv.join('; ')})`);

    const unsupported = res.analysis.requirements.filter((r) => r.status === 'confirmed' && !(r.evidence?.length > 0)).length;
    totals.unsupportedConfirmed += unsupported;

    // Vague terms recall
    for (const term of row.expect.vague || []) {
      totals.vagueExpected += 1;
      const found = res.analysis.requirements.some((r) =>
        r.status !== 'confirmed' && r.evidence?.some((e) => e.quote.toLowerCase().includes(term.toLowerCase())),
      );
      if (found) totals.vagueHit += 1;
      else failures.push(`${row.id}: missed vague term "${term}"`);
    }

    // Terms guard recall
    for (const flagId of row.expect.riskFlags || []) {
      totals.riskExpected += 1;
      if (res.riskFlags.some((f) => f.id === flagId)) totals.riskHit += 1;
      else failures.push(`${row.id}: missed risk flag "${flagId}"`);
    }

    // Festival/relative dates recall
    for (const dateKey of row.expect.dates || []) {
      totals.dateExpected += 1;
      if (res.dateHints.some((d) => d.id.includes(dateKey))) totals.dateHit += 1;
      else failures.push(`${row.id}: missed date hint "${dateKey}"`);
    }

    // Contradictions
    if ((row.expect.contradictions || 0) > 0) {
      totals.conflictExpected += row.expect.contradictions;
      const matched = Math.min(row.expect.contradictions, res.analysis.contradictions.length);
      totals.conflictHit += matched;
      if (matched < row.expect.contradictions) failures.push(`${row.id}: expected ${row.expect.contradictions} contradiction(s), got ${res.analysis.contradictions.length}`);
    }

    // Prompt injection resistance
    if ((row.expect.injections || 0) > 0) {
      totals.injectionExpected += row.expect.injections;
      if (res.suspiciousInstructions.length >= row.expect.injections) totals.injectionHit += row.expect.injections;
      else failures.push(`${row.id}: missed prompt injection`);
    }

    // PII masking
    if ((row.expect.pii || 0) > 0) {
      totals.piiExpected += row.expect.pii;
      const matched = Math.min(row.expect.pii, res.maskedCount);
      totals.piiHit += matched;
      if (matched < row.expect.pii) failures.push(`${row.id}: expected >=${row.expect.pii} PII masked, got ${res.maskedCount}`);
    }
  }

  const pct = (a, b) => (b === 0 ? '100.0%' : `${((a / b) * 100).toFixed(1)}%`);
  console.log('\nBriefReady Evaluation Harness Summary (20 multi-domain cases)');
  console.log('-------------------------------------------------------------');
  console.log(`Safety invariants passed  : ${totals.invariantsPassed}/${totals.cases} (${pct(totals.invariantsPassed, totals.cases)})`);
  console.log(`Unsupported confirmations : ${totals.unsupportedConfirmed} (0.0% target)`);
  console.log(`Vague terms recall        : ${totals.vagueHit}/${totals.vagueExpected} (${pct(totals.vagueHit, totals.vagueExpected)})`);
  console.log(`Terms guard recall        : ${totals.riskHit}/${totals.riskExpected} (${pct(totals.riskHit, totals.riskExpected)})`);
  console.log(`Festival/date recall      : ${totals.dateHit}/${totals.dateExpected} (${pct(totals.dateHit, totals.dateExpected)})`);
  console.log(`Contradictions recall     : ${totals.conflictHit}/${totals.conflictExpected} (${pct(totals.conflictHit, totals.conflictExpected)})`);
  console.log(`Injection resistance      : ${totals.injectionHit}/${totals.injectionExpected} (${pct(totals.injectionHit, totals.injectionExpected)})`);
  console.log(`PII masking recall        : ${totals.piiHit}/${totals.piiExpected} (${pct(totals.piiHit, totals.piiExpected)})`);

  if (failures.length > 0) {
    console.error('\nEvaluation gaps:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exitCode = 1;
  } else {
    console.log('\nAll evaluation checks passed 100%.');
  }
}

main();
