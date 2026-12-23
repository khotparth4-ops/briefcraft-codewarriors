import { getLens } from './lenses.js';

/** The basic check cannot verify anything, so it can never reach "Nearly ready". */
export const QUICK_CHECK_CAP = 50;

const CHECK_WEIGHT = { high: 1, medium: 0.6, low: 0.3 };
const PROJECT_TYPE_WEIGHT = 0.6;
const CONFLICT_POINTS = -8;
const AMOUNT = /(?:₹|\brs\.?|\binr|\$)\s*\d|\b\d[\d,.]*\s*(?:k|lakhs?|lac|thousand|rupees?|inr)\b/i;

const round1 = (n) => Math.round(n * 10) / 10;
const labelFor = (score) => (
  score >= 80 ? 'Ready to build' : score >= 55 ? 'Nearly ready' : score >= 30 ? 'Needs clarification' : 'Not ready'
);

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
export function computeStatedReadiness({ text = '', lensId, contradictions = [], riskFlags = [], totalCount = 0 }) {
  const lens = getLens(lensId);
  const rows = [
    { label: 'Project type', weight: PROJECT_TYPE_WEIGHT, value: lens.keywords?.test?.(text) ? 1 : 0 },
    ...lens.missingChecks.map((check) => ({
      label: check.title,
      weight: CHECK_WEIGHT[check.impact] ?? CHECK_WEIGHT.medium,
      value: statedValue(check, text, riskFlags),
    })),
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

/**
 * Transparent 0-100 Readiness Score with explicit factor breakdown.
 */

export function computeReadiness({ requirements = [], contradictions = [] }) {
  const total = requirements.length;
  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  const openConflicts = contradictions.filter((c) => !c.resolved).length;

  const hasConfirmed = (pred) => confirmed.some(pred);

  // 1. Requirement completeness (0-30)
  const completeness = total > 0 ? Math.round((confirmed.length / total) * 30 * 10) / 10 : 0;

  // 2. Deadline clarity (0-20)
  const hasDeadline = hasConfirmed((r) => r.category === 'timeline' || r.field === 'deadline');
  const hasOpenDeadline = requirements.some((r) => r.status !== 'confirmed' && (r.category === 'timeline' || r.field === 'deadline'));
  const deadline = hasDeadline ? (hasOpenDeadline ? 10 : 20) : 0;

  // 3. Deliverable clarity (0-20)
  const hasDeliverable = hasConfirmed((r) => ['deliverable', 'page', 'feature'].includes(r.category));
  const deliverable = hasDeliverable ? 20 : 0;

  // 4. Responsibility clarity (0-15)
  const hasResponsibility = hasConfirmed((r) => ['client_responsibility', 'developer_responsibility', 'acceptance'].includes(r.category) || r.field === 'responsibilities');
  const responsibility = hasResponsibility ? 15 : 0;

  // 5. Budget / technical specification (0-15)
  const hasBudget = hasConfirmed((r) => (r.category === 'budget' || r.field === 'budget') && !(r.evidence?.length > 0 && !r.evidence.some((e) => /\d|\b(?:lakhs?|lac|hazaa?r|thousand|crore)\b/i.test(e.quote))));
  const hasTech = hasConfirmed((r) => ['technical', 'constraint', 'design'].includes(r.category));
  const technical = (hasBudget ? 7.5 : 0) + (hasTech ? 7.5 : 0);

  // 6. Conflict penalty (-8 each)
  const conflictPenalty = openConflicts * CONFLICT_POINTS;

  const raw = Math.max(0, Math.min(100, Math.round(completeness + deadline + deliverable + responsibility + technical + conflictPenalty)));

  return {
    score: raw,
    label: labelFor(raw),
    basis: 'confirmed',
    confirmedCount: confirmed.length,
    totalCount: total,
    breakdown: [
      { label: 'Requirement completeness', points: completeness, max: 30 },
      { label: 'Deadline clarity', points: deadline, max: 20 },
      { label: 'Deliverable clarity', points: deliverable, max: 20 },
      { label: 'Responsibility clarity', points: responsibility, max: 15 },
      { label: 'Budget & technical clarity', points: technical, max: 15 },
      ...(openConflicts > 0 ? [{ label: `Open conflicts (${openConflicts})`, points: conflictPenalty, max: 0 }] : []),
    ],
  };
}
