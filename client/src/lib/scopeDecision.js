/**
 * Applies the user's answer to one change from a client's reply, and can take it back again.
 * Everything a change adds or hides is kept with the decision, so "Accept" then "Undo" leaves the brief as it was.
 */
const SECTION_FOR = {
  timeline: 'timeline_budget', budget: 'timeline_budget', design: 'design', content: 'design', feature: 'functional', technical: 'functional',
  client_responsibility: 'responsibilities', developer_responsibility: 'responsibilities', acceptance: 'responsibilities', constraint: 'responsibilities', other: 'responsibilities',
};

export function applyDecision(session, scopeCheckId, changeId, decision) {
  const check = (session.scopeChecks || []).find((sc) => sc.id === scopeCheckId);
  const change = check?.response?.changes?.find((c) => c.id === changeId);
  if (!change || !session.brief) return session;

  const itemId = `REPLY-${scopeCheckId}-${changeId}`;
  const related = new Set(change.baselineIds || []);
  const reqs = (session.result?.analysis?.requirements || []).filter((r) => related.has(r.id));
  const conflicts = (session.result?.analysis?.contradictions || []).filter((c) => related.has(c.id));
  const hidden = check.hidden?.[changeId];
  let { sections = [], checklist = [], openDecisions = [] } = session.brief;

  // Start from the brief as it was before this change was decided.
  sections = sections.map((sec) => ({
    ...sec,
    items: [...(sec.items || []).filter((it) => it.id !== itemId), ...(hidden?.items?.[sec.key] || [])],
    pending: [...(sec.pending || []), ...(hidden?.pending?.[sec.key] || [])],
  }));
  checklist = [...checklist.filter((it) => it.id !== itemId), ...(hidden?.checklist || [])];
  openDecisions = [...openDecisions, ...(hidden?.openDecisions || [])];

  let nextHidden = null;
  if (decision === 'accepted') {
    nextHidden = { items: {}, pending: {}, checklist: [], openDecisions: [] };
    const replaces = change.type === 'removed' || change.type === 'modified';
    const settles = replaces || change.type === 'resolves';
    const home = SECTION_FOR[reqs[0]?.category] || sections[0]?.key;
    sections = sections.map((sec) => {
      const items = [];
      const pending = [];
      nextHidden.items[sec.key] = [];
      nextHidden.pending[sec.key] = [];
      for (const it of sec.items) (replaces && related.has(it.id) ? nextHidden.items[sec.key] : items).push(it);
      for (const p of sec.pending) (settles && related.has(p.id) ? nextHidden.pending[sec.key] : pending).push(p);
      if (sec.key === home && change.type !== 'removed' && change.type !== 'already_included') {
        items.push({ id: itemId, text: `[Accepted reply] ${change.title}${change.detail && change.detail !== change.title ? `: ${change.detail}` : ''}`, quote: change.evidence?.[0]?.quote || '' });
      }
      return { ...sec, items, pending };
    });
    if (replaces) {
      nextHidden.checklist = checklist.filter((it) => related.has(it.id));
      checklist = checklist.filter((it) => !related.has(it.id));
    }
    if (change.type === 'new' || change.type === 'modified') {
      checklist = [...checklist, { id: itemId, text: change.title, quote: change.evidence?.[0]?.quote || '', done: false }];
    }
    if (settles) {
      const settled = (d) => reqs.some((r) => d.startsWith(`${r.title}: `))
        || conflicts.some((c) => d === `Resolve conflict: "${c.quoteA}" vs. "${c.quoteB}"`);
      nextHidden.openDecisions = openDecisions.filter(settled);
      openDecisions = openDecisions.filter((d) => !settled(d));
    }
  }

  return {
    ...session,
    scopeChecks: session.scopeChecks.map((sc) => (sc.id !== scopeCheckId ? sc : {
      ...sc,
      decisions: { ...(sc.decisions || {}), [changeId]: decision },
      hidden: { ...(sc.hidden || {}), [changeId]: nextHidden },
    })),
    brief: { ...session.brief, sections, checklist, openDecisions },
  };
}
