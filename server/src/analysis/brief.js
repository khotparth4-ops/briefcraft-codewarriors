/**
 * Confirmed-only brief and deliverables checklist assembly.
 * Every unresolved section explicitly reads "TO BE CONFIRMED".
 */

export const TBC = 'TO BE CONFIRMED';

const SECTION_MAP = [
  { key: 'deliverables', title: 'Confirmed deliverables & pages', categories: ['deliverable', 'page', 'objective'] },
  { key: 'functional', title: 'Functional requirements', categories: ['feature', 'technical'] },
  { key: 'design', title: 'Design & content direction', categories: ['design', 'content'] },
  { key: 'timeline_budget', title: 'Timeline & budget', categories: ['timeline', 'budget'] },
  { key: 'responsibilities', title: 'Responsibilities & sign-off', categories: ['client_responsibility', 'developer_responsibility', 'acceptance', 'constraint', 'other'] },
];

export function assembleBrief({ projectTitle, overview, requirements = [], contradictions = [], assumptions = [] }) {
  const confirmed = requirements.filter((r) => r.status === 'confirmed' && (r.evidence?.length || 0) > 0);
  const open = requirements.filter((r) => r.status !== 'confirmed');

  const sections = SECTION_MAP.map((sec) => {
    const items = confirmed
      .filter((r) => sec.categories.includes(r.category))
      .map((r) => ({
        id: r.id,
        text: r.detail || r.title,
        quote: r.evidence[0]?.quote || '',
      }));

    const pending = open
      .filter((r) => sec.categories.includes(r.category))
      .map((r) => ({
        id: r.id,
        label: r.title,
        value: TBC,
      }));

    return {
      key: sec.key,
      title: sec.title,
      items,
      pending,
    };
  });

  const checklist = confirmed
    .filter((r) => ['deliverable', 'page', 'feature'].includes(r.category))
    .map((r) => ({
      id: r.id,
      text: r.title,
      quote: r.evidence[0]?.quote || '',
      done: false,
    }));

  const openDecisions = [
    ...contradictions.filter((c) => !c.resolved).map((c) => `Resolve conflict: "${c.quoteA}" vs. "${c.quoteB}"`),
    ...open.map((r) => `${r.title}: ${r.clarificationNeeded || TBC}`),
  ];

  const safeOverview = confirmed.length > 0 && overview
    ? overview
    : 'No details are confirmed yet. Review the open questions with the client before starting work.';

  return {
    title: projectTitle || 'Project Brief',
    overview: safeOverview,
    sections,
    checklist,
    openDecisions,
    assumptions: (assumptions || []).map((a) => ({
      text: typeof a === 'string' ? a : a.text,
      requiresApproval: true,
    })),
  };
}
