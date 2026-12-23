import { computeReadiness } from '../../../server/src/analysis/confirmedScore.js';

/**
 * The review as it stands after the user's decisions: a point the client has answered, and the user has accepted,
 * counts as Confirmed with the client's own answer as its quote. The saved review itself is never changed.
 */
export function settledResult(result, scopeChecks = []) {
  const answers = new Map();
  for (const sc of scopeChecks) {
    for (const ch of sc.response?.changes || []) {
      if (sc.decisions?.[ch.id] !== 'accepted' || (ch.type !== 'resolves' && ch.type !== 'modified')) continue;
      const quote = ch.evidence?.[0]?.quote;
      if (quote) for (const id of ch.baselineIds || []) answers.set(id, quote);
    }
  }
  if (!result?.analysis || answers.size === 0) return result;
  const requirements = result.analysis.requirements.map((r) => (!answers.has(r.id) || r.status === 'confirmed' ? r : {
    ...r, status: 'confirmed', answer: answers.get(r.id), clarificationNeeded: '', flags: [...(r.flags || []), 'Settled by the client’s reply, accepted by you.'],
  }));
  const contradictions = (result.analysis.contradictions || []).filter((c) => !answers.has(c.id));
  // An answer gives a deadline or budget its evidence, so the score sees it like any other quote.
  const now = computeReadiness({ requirements: requirements.map((r) => (r.answer ? { ...r, evidence: [...(r.evidence || []), { quote: r.answer }] } : r)), contradictions });
  const readiness = now.score > (result.readiness?.score ?? 0) ? now : { ...result.readiness, confirmedCount: now.confirmedCount };
  return { ...result, readiness, analysis: { ...result.analysis, requirements, contradictions } };
}
