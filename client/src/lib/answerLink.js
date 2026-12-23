import { packLink, unpackLink } from './briefLink.js';

/**
 * The client answers on a page of their own, with no account and nothing kept on a server: the questions travel
 * inside the link we make, and the answers come back inside a second link. Everything after # stays in the browser.
 * Anyone holding a link can read it, and anyone can edit one, so every field is checked and answers wait for approval.
 */
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const LIMIT = { questions: 30, question: 320, answer: 1000, title: 160, name: 80, note: 1000 };

function cleanQuestions(list) {
  return (Array.isArray(list) ? list : []).slice(0, LIMIT.questions)
    .filter((q) => q && typeof q === 'object' && str(q.id, 20) && str(q.text, LIMIT.question))
    .map((q) => ({ id: str(q.id, 20), text: str(q.text, LIMIT.question) }));
}

export async function encodeQuestionLink({ reviewId, title, questions }, origin = window.location.origin) {
  const data = { v: 1, kind: 'ask', reviewId, title: str(title, LIMIT.title), questions: cleanQuestions(questions) };
  return `${origin}/answer/#${await packLink(data)}`;
}

export async function encodeAnswerLink({ ask, answers, name, note }, origin = window.location.origin) {
  const data = {
    v: 1,
    kind: 'answers',
    reviewId: ask.reviewId,
    title: ask.title,
    name: str(name, LIMIT.name),
    note: str(note, LIMIT.note),
    questions: ask.questions.map((q) => ({ ...q, answer: str(answers[q.id], LIMIT.answer) })).filter((q) => q.answer),
  };
  return `${origin}/answer/#${await packLink(data)}`;
}

export async function decodeAnswerHash(hash) {
  const data = await unpackLink(hash);
  if (!data || data.v !== 1 || (data.kind !== 'ask' && data.kind !== 'answers')) throw new Error('This link is damaged or incomplete. Ask the sender to copy the full link again.');
  const reviewId = /^[\w-]{4,40}$/.test(data.reviewId) ? data.reviewId : '';
  const base = { kind: data.kind, reviewId, title: str(data.title, LIMIT.title) || 'Your project' };
  if (data.kind === 'ask') return { ...base, questions: cleanQuestions(data.questions) };
  const raw = new Map((Array.isArray(data.questions) ? data.questions : []).map((q) => [q?.id, str(q?.answer, LIMIT.answer)]));
  return {
    ...base,
    name: str(data.name, LIMIT.name),
    note: str(data.note, LIMIT.note),
    questions: cleanQuestions(data.questions).map((q) => ({ ...q, answer: raw.get(q.id) || '' })).filter((q) => q.answer),
  };
}

export function answersAsText(reply) {
  return [
    ...reply.questions.map((q, i) => `${i + 1}. ${q.text}\n→ ${q.answer}`),
    ...(reply.note ? [`Also: ${reply.note}`] : []),
  ].join('\n\n');
}

/** The same answers always give the same id, so opening a link twice cannot add them twice. */
function answersId(reply) {
  let h = 5381;
  for (const ch of answersAsText(reply)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return `ANS-${h.toString(36).toUpperCase()}`;
}

/** Turns the client's answers into pending changes on the right points. Nothing changes until the user accepts. */
export function answersToScopeCheck(session, reply, now = new Date()) {
  const id = answersId(reply);
  if ((session.scopeChecks || []).some((sc) => sc.id === id)) return null;
  const known = new Map((session.questions || []).map((q) => [q.id, q]));
  const change = (over) => ({ status: 'verified', scopeEffect: 'neutral', flags: [], reason: '', decision: 'pending', baselineIds: [], ...over });
  const changes = reply.questions.map((q, i) => {
    // Matched by id and wording: after "Review again" the same id can belong to another question.
    const mine = known.get(q.id)?.text === q.text ? known.get(q.id) : [...known.values()].find((k) => k.text === q.text);
    return change({
      id: `CH-${i + 1}`,
      type: mine ? 'resolves' : 'new',
      title: q.text,
      detail: q.answer,
      baselineIds: mine?.relatedIds || [],
      evidence: [{ found: true, quote: q.answer, spans: [] }],
    });
  });
  if (reply.note) changes.push(change({ id: `CH-${changes.length + 1}`, type: 'new', title: 'Extra note from the client', detail: reply.note, evidence: [{ found: true, quote: reply.note, spans: [] }] }));
  return {
    id,
    source: 'answer-link',
    createdAt: now.toISOString(),
    replyText: answersAsText(reply),
    decisions: {},
    response: { summary: { verdict: `${reply.name || 'The client'} answered ${reply.questions.length} question${reply.questions.length === 1 ? '' : 's'} through your link.`, scopeExpansion: false }, changes },
  };
}
