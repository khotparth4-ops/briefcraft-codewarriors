/**
 * Transparent 0-100 Readiness Score with explicit factor breakdown.
 */

export function computeReadiness({ requirements = [], contradictions = [], mode = 'live' }) {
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
  const hasBudget = hasConfirmed((r) => r.category === 'budget' || r.field === 'budget');
  const hasTech = hasConfirmed((r) => ['technical', 'constraint', 'design'].includes(r.category));
  const technical = (hasBudget ? 7.5 : 0) + (hasTech ? 7.5 : 0);

  // 6. Conflict penalty (-8 each)
  const conflictPenalty = openConflicts * -8;

  const raw = mode === 'quick_check'
    ? Math.min(15, Math.max(0, Math.round(completeness)))
    : Math.max(0, Math.min(100, Math.round(completeness + deadline + deliverable + responsibility + technical + conflictPenalty)));

  const label = raw >= 80
    ? 'Ready to build'
    : raw >= 55
      ? 'Nearly ready'
      : raw >= 30
        ? 'Needs clarification'
        : 'Not ready';

  return {
    score: raw,
    label,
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
