/** Exports always say when a score is only the basic estimate, so nobody reads it as an AI-checked one. */
export function readinessLabel(readiness) {
  return readiness.basis === 'stated' ? `${readiness.label}, basic estimate` : readiness.label;
}

export function readinessText(readiness) {
  return `${readiness.score}/100 (${readinessLabel(readiness)})`;
}
