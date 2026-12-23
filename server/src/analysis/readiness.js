import { getLens } from './lenses.js';
import { CONFLICT_POINTS, computeReadiness, labelFor } from './confirmedScore.js';

export { computeReadiness };

/** The basic check cannot verify anything, so it can never reach "Nearly ready". */
export const QUICK_CHECK_CAP = 50;

const CHECK_WEIGHT = { high: 1, medium: 0.6, low: 0.3 };
const PROJECT_TYPE_WEIGHT = 0.6;
const AMOUNT = /(?:₹|\brs\.?|\binr|\$)\s*\d|\b\d[\d,.]*\s*(?:k|lakhs?|lac|thousand|rupees?|inr)\b/i;

const round1 = (n) => Math.round(n * 10) / 10;

/** 1 when the message states the point, 0.5 when it only gestures at it, 0 when it is absent. */
function statedValue(check, text, riskFlags) {
  const hits = [...text.matchAll(new RegExp(check.detect.source, `${check.detect.flags.replace('g', '')}g`))];
  if (hits.length === 0) return 0;
  if (check.category === 'timeline') return hits.some((m) => /\d/.test(m[0])) ? 1 : 0.5;
  if (check.category === 'budget') return AMOUNT.test(text) ? 1 : 0.5;
  if (check.category === 'acceptance' && riskFlags.some((f) => f.id === 'unlimited_revisions')) return 0.5;
  return 1;
}

/**
 * Basic check (no AI): scores how much the message states, not what is confirmed.
 * Without this the score would always be 0, because this mode confirms nothing.
 */
export function computeStatedReadiness({ text = '', lensId, contradictions = [], riskFlags = [], totalCount = 0, extra = [] }) {
  const lens = getLens(lensId);
  const rows = [
    { label: 'Project type', weight: PROJECT_TYPE_WEIGHT, value: extra.length > 0 || lens.keywords?.test?.(text) ? 1 : 0 },
    ...lens.missingChecks.map((check) => ({
      label: check.title,
      weight: CHECK_WEIGHT[check.impact] ?? CHECK_WEIGHT.medium,
      value: statedValue(check, text, riskFlags),
    })),
    ...extra,
  ];
  const unit = QUICK_CHECK_CAP / rows.reduce((sum, r) => sum + r.weight, 0);
  const breakdown = rows.map((r) => ({ label: r.label, points: round1(r.value * r.weight * unit), max: round1(r.weight * unit) }));
  const openConflicts = contradictions.filter((c) => !c.resolved).length;
  if (openConflicts > 0) breakdown.push({ label: `Open conflicts (${openConflicts})`, points: openConflicts * CONFLICT_POINTS, max: 0 });

  const sum = breakdown.reduce((total, r) => total + r.points, 0);
  const score = Math.max(0, Math.min(QUICK_CHECK_CAP, Math.round(sum)));
  return {
    score,
    label: labelFor(score),
    basis: 'stated',
    statedCount: rows.filter((r) => r.value > 0).length,
    checkCount: rows.length,
    confirmedCount: 0,
    totalCount,
    breakdown,
  };
}
