import { QUICK_CHECK_CAP } from '../analysis/readiness.js';

/**
 * Output invariant checker: refuses to return any analysis that violates
 * BriefCraft's zero-assumption guarantees.
 */

export function checkInvariants(result) {
  const errors = [];
  const text = result?.originalText || '';
  const reqs = result?.analysis?.requirements || [];
  const reqIds = new Set(reqs.map((r) => r.id));
  const confirmedIds = new Set(reqs.filter((r) => r.status === 'confirmed').map((r) => r.id));
  const conflictIds = new Set((result?.analysis?.contradictions || []).map((c) => c.id));

  for (const r of reqs) {
    if (r.status === 'confirmed') {
      if (!Array.isArray(r.evidence) || r.evidence.length === 0) {
        errors.push(`${r.id}: confirmed item has no verified evidence`);
      }
      if (result.mode === 'quick_check') {
        errors.push(`${r.id}: quick_check mode must never mark any requirement confirmed`);
      }
    }
    if (r.status === 'missing' && Array.isArray(r.evidence) && r.evidence.length > 0) {
      errors.push(`${r.id}: missing item must not carry quoted evidence`);
    }
    for (const ev of r.evidence || []) {
      for (const sp of ev.spans || []) {
        if (sp.start < 0 || sp.end > text.length || sp.start >= sp.end) {
          errors.push(`${r.id}: evidence span out of bounds (${sp.start}-${sp.end})`);
        }
      }
    }
  }

  for (const c of result?.analysis?.contradictions || []) {
    if (c.resolved === true) {
      errors.push(`${c.id}: contradictions must never be resolved automatically`);
    }
  }

  for (const q of result?.questions || []) {
    if (!Array.isArray(q.relatedIds) || q.relatedIds.length === 0) {
      errors.push(`${q.id}: question has no relatedIds`);
      continue;
    }
    for (const rid of q.relatedIds) {
      if (!reqIds.has(rid) && !conflictIds.has(rid)) {
        errors.push(`${q.id}: links to unknown id ${rid}`);
      }
      if (confirmedIds.has(rid)) {
        errors.push(`${q.id}: links to already-confirmed id ${rid}`);
      }
    }
  }

  const score = result?.readiness?.score;
  if (typeof score !== 'number' || Number.isNaN(score) || score < 0 || score > 100) {
    errors.push(`readiness.score out of range: ${score}`);
  }
  if (result?.mode === 'quick_check' && score > QUICK_CHECK_CAP) {
    errors.push(`readiness.score ${score} is above the basic check limit of ${QUICK_CHECK_CAP}`);
  }

  return errors;
}
