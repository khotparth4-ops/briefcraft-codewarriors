/**
 * Builds a copy-ready developer / AI coding-tool prompt strictly from confirmed facts
 * and accepted client replies. Open items and conflicts are explicitly marked DO NOT ASSUME.
 */
export function generateBuildPrompt({ brief, analysis, scopeChecks = [] }) {
  const reqs = new Map((analysis?.requirements || []).map((r) => [r.id, r]));
  // The edited brief is the source once it exists: a line changed, added or removed there changes here too.
  const confirmed = Array.isArray(brief?.sections)
    ? brief.sections.flatMap((s) => s.items || [])
      .filter((it) => it.text?.trim() && !String(it.id).startsWith('REPLY-'))
      .map((it) => {
        const r = reqs.get(it.id);
        const text = it.text.trim();
        return {
          line: r && r.title !== text ? `${r.title}: ${text}` : text,
          quote: it.quote,
          own: String(it.id).startsWith('CUSTOM-'),
        };
      })
    : [...reqs.values()].filter((r) => r.status === 'confirmed').map((r) => ({ line: `${r.title}: ${r.detail}`, quote: r.evidence?.[0]?.quote }));
  const open = (analysis?.requirements || []).filter((r) => r.status !== 'confirmed');
  const conflicts = analysis?.contradictions || [];

  const acceptedChanges = scopeChecks.flatMap((sc) =>
    (sc.response?.changes || []).filter((c) => sc.decisions?.[c.id] === 'accepted'),
  );
  const pendingChanges = scopeChecks.flatMap((sc) =>
    (sc.response?.changes || []).filter((c) => (sc.decisions?.[c.id] || 'pending') === 'pending'),
  );

  const lines = [
    `# Build Brief: ${brief?.title || 'Project'}`,
    '',
    '## Rules for Implementation',
    '- Build ONLY the confirmed requirements and accepted changes below.',
    '- Do NOT guess, assume, or silently invent anything listed under "Open / Do Not Assume".',
    '',
    '## Confirmed Requirements (Verbatim Backed)',
    ...(confirmed.length
      ? confirmed.map((r) => `- ${r.line}${r.quote ? ` [Client quote: "${r.quote}"]` : r.own ? ' [Added by you, no client quote]' : ''}`)
      : ['- None confirmed yet — wait for client answers before building.']),
  ];

  if (acceptedChanges.length) {
    lines.push('', '## Accepted Follow-Up Changes');
    for (const ch of acceptedChanges) {
      lines.push(`- [${ch.type.toUpperCase()}] ${ch.title}: ${ch.detail}${ch.evidence?.[0]?.quote ? ` [Quote: "${ch.evidence[0].quote}"]` : ''}`);
    }
  }

  lines.push('', '## Open Decisions & Conflicts (DO NOT ASSUME)');
  if (conflicts.length) {
    for (const c of conflicts) {
      lines.push(`- [CONFLICT] "${c.quoteA}" vs. "${c.quoteB}" — ask client before deciding.`);
    }
  }
  for (const r of open) {
    lines.push(`- [${r.status.toUpperCase()}] ${r.title} — ${r.clarificationNeeded || 'TO BE CONFIRMED'}`);
  }
  for (const ch of pendingChanges) {
    lines.push(`- [PENDING REPLY] ${ch.title} — awaiting user approval.`);
  }
  if (!conflicts.length && !open.length && !pendingChanges.length) {
    lines.push('- None remaining.');
  }

  return lines.join('\n');
}
