import { getLens } from '../analysis/lenses.js';
import { findVagueTerms } from '../analysis/vague.js';
import { findBudgetConflict } from '../analysis/budget.js';
import { addShopPoints, requestLanguage } from '../trades/index.js';

/** "First draft in 3 days, launch in 10 days" is a plan, not a contradiction. */
const TIME_UNIT = /^(?:day|week|month)/;
const MILESTONE = /\b(?:draft|first|review|feedback|revisions?|support|maintenance|warranty|trial|advance|notice|free|every|per|each|respon[sd]e?|reply|testing|after)\b/i;
const isMilestone = (text, start, end) => MILESTONE.test(text.slice(Math.max(0, start - 28), end + 16));

/**
 * Deterministic numeric contradiction finder (e.g., "3 pages" and "7 pages total").
 * Never resolves contradictions automatically.
 */
export function findNumericContradictions(text) {
  const input = String(text || '');
  const units = ['pages?', 'screens?', 'days?', 'weeks?', 'months?', 'reels?', 'videos?', 'concepts?', 'slides?'];
  const conflicts = [];

  for (const unit of units) {
    const re = new RegExp(`\\b(\\d+)[\\s-]+(${unit})\\b`, 'gi');
    const hits = [];
    for (const m of input.matchAll(re)) {
      hits.push({
        num: Number(m[1]),
        quote: m[0],
        spans: [{ start: m.index, end: m.index + m[0].length }],
      });
    }
    if (TIME_UNIT.test(unit) && hits.some((h) => isMilestone(input, h.spans[0].start, h.spans[0].end))) continue;
    if (hits.length >= 2) {
      const first = hits[0];
      const diff = hits.find((h) => h.num !== first.num);
      if (diff) {
        conflicts.push({
          id: `C${conflicts.length + 1}`,
          summary: `Conflicting counts stated: "${first.quote}" vs. "${diff.quote}".`,
          quoteA: first.quote,
          spansA: first.spans,
          quoteB: diff.quote,
          spansB: diff.spans,
          resolved: false,
          question: `You mentioned both "${first.quote}" and "${diff.quote}" — which exact count should we plan for?`,
        });
      }
    }
  }

  const budget = findBudgetConflict(input);
  if (budget) {
    conflicts.push({
      id: `C${conflicts.length + 1}`,
      summary: `Two different budgets stated: "${budget.a.quote}" vs. "${budget.b.quote}".`,
      quoteA: budget.a.quote,
      spansA: budget.a.spans,
      quoteB: budget.b.quote,
      spansB: budget.b.spans,
      resolved: false,
      question: `You mentioned both "${budget.a.quote}" and "${budget.b.quote}" as the budget. Which one should we plan for?`,
    });
  }

  return conflicts;
}

/**
 * Honest rules-only quick check when no AI provider is configured or AI fails.
 * Guarantees 0 Confirmed items and labels every output transparently.
 */
export function buildQuickCheckAnalysis(text, lensInfo, trades = []) {
  const lens = getLens(lensInfo.id);
  const vague = findVagueTerms(text);
  const contradictions = findNumericContradictions(text);
  let requirements = [];

  for (const hit of vague) {
    requirements.push({
      id: `R${requirements.length + 1}`,
      category: hit.category,
      status: 'unclear',
      title: `"${hit.quote}" — ${hit.label}`,
      detail: `The request says "${hit.quote}", which needs a concrete definition before quoting.`,
      evidence: [{ found: true, quote: hit.quote, spans: hit.spans }],
      clarificationNeeded: hit.question,
      field: hit.category === 'timeline' ? 'deadline' : hit.category === 'budget' ? 'budget' : 'feature_details',
      impact: hit.category === 'timeline' || hit.category === 'budget' ? 'high' : 'medium',
      whyItMatters: 'Vague wording leads to mismatched expectations and rework.',
      flags: ['Flagged by rules quick check.'],
    });
  }

  if (trades.length > 0) requirements = addShopPoints(requirements, text, trades);

  for (const check of lens.missingChecks) {
    const asked = lens.id === 'vendor' && requirements.some((r) => r.category === check.category);
    if (!asked && !check.detect.test(text)) {
      requirements.push({
        id: `R${requirements.length + 1}`,
        category: check.category,
        status: 'missing',
        title: check.title,
        detail: `The request does not clearly specify ${check.title.toLowerCase()}.`,
        evidence: [],
        clarificationNeeded: (requestLanguage(text) === 'hinglish' && check.questionHinglish) || check.question,
        field: check.field,
        impact: check.impact,
        whyItMatters: check.why,
        flags: [`Missing check for ${lens.name}.`],
      });
    }
  }

  return {
    projectTitle: `${lens.shortName} request (Quick Check)`,
    summary: 'Quick check completed without AI. Vague terms, conflicts, and missing decisions are flagged below; nothing is confirmed automatically.',
    requirements,
    contradictions,
    assumptions: [],
  };
}
