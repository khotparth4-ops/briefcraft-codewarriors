import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  Copy,
  GitCompare,
  Mail,
  MessageSquare,
  Link2,
  List,
  ShieldAlert,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { copyText as copyToClipboard } from '../lib/copyText.js';
import { api } from '../lib/api.js';
import { encodeQuestionLink } from '../lib/answerLink.js';
import { orderMessage } from '../lib/orderMessage.js';

function formatQuestions(selected, style, projectTitle) {
  const lines = selected.map((q, i) => `${i + 1}. ${q.text}`);
  if (style === 'email') {
    return [
      `Subject: Quick questions before we lock the ${projectTitle || 'project'} brief`,
      '',
      'Hi,',
      '',
      'Thanks for sharing the project details. To make sure we quote accurately and build exactly what you expect, could you confirm these points?',
      '',
      ...lines,
      '',
      'Once these are confirmed, I will send over the finalized brief and schedule.',
      '',
      'Best regards,',
    ].join('\n');
  }
  if (style === 'whatsapp') {
    return [
      `Hi! Thanks for sharing the details for ${projectTitle || 'the project'}. Quick questions so we lock everything clearly before starting:`,
      '',
      ...selected.map((q, i) => `${i + 1}) ${q.text}`),
      '',
      'Reply whenever convenient and I will finalize the brief!',
    ].join('\n');
  }
  return lines.join('\n');
}

const CHANGE_BADGE = {
  new: { label: 'Added scope', color: 'var(--conf)', bg: 'var(--conf-bg)' },
  modified: { label: 'Modified', color: 'var(--vague)', bg: 'var(--vague-bg)' },
  removed: { label: 'Removed', color: 'var(--rev)', bg: 'var(--rev-bg)' },
  resolves: { label: 'Answers question', color: 'var(--ok)', bg: 'var(--ok-bg)' },
  already_included: { label: 'Already included', color: 'var(--muted)', bg: 'var(--band)' },
};

export function Stage2Clarify({
  result,
  activeItemId,
  onSelectItem,
  questions,
  onToggleQuestion,
  onSelectAllQuestions,
  scopeChecks,
  onAddScopeCheck,
  onDecideChange,
  emailReplies = [],
  onUseEmailReply,
  onNextStage,
}) {
  const [answerLink, setAnswerLink] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [replyText, setReplyText] = useState('');
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');

  const riskFlags = result?.riskFlags || [];
  const dateHints = result?.dateHints || [];
  const selectedQuestions = questions.filter((q) => q.selected);

  async function copyText(key, value) {
    try {
      if (!await copyToClipboard(value)) return;
      setCopiedId(key);
      setTimeout(() => setCopiedId((curr) => (curr === key ? '' : curr)), 1800);
    } catch {
      // copyToClipboard reports its own failure
    }
  }

  const projectTitle = result?.analysis?.projectTitle;
  // The basic check has no real title, and its label means nothing to a client.
  const clientTitle = result?.mode === 'quick_check' ? 'your project' : projectTitle || 'your project';
  // A question the client has already answered is not sent again.
  const openIds = new Set([
    ...(result?.analysis?.requirements || []).filter((r) => r.status !== 'confirmed').map((r) => r.id),
    ...(result?.analysis?.contradictions || []).map((c) => c.id),
  ]);
  const toSend = selectedQuestions.filter((q) => !q.relatedIds?.length || q.relatedIds.some((id) => openIds.has(id)));

  async function handleAnswerLink() {
    const url = await encodeQuestionLink({ reviewId: result.id, title: clientTitle, questions: toSend });
    setAnswerLink(url);
    copyText('answer-link', url);
  }

  async function handleCompareReply() {
    if (replyText.trim().length < 5) {
      setCompareError('Paste at least 5 characters of the client reply.');
      return;
    }
    setComparing(true);
    setCompareError('');
    try {
      const response = await api.compareScope(result.analysis, replyText.trim());
      onAddScopeCheck({
        id: response.id,
        replyText: replyText.trim(),
        createdAt: response.createdAt,
        response,
        decisions: {},
      });
      setReplyText('');
    } catch (err) {
      setCompareError(err.message || 'Could not compare client reply.');
    } finally {
      setComparing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Client Questions Selector */}
      <section
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl leading-tight font-normal">Questions to send the client</h2>
            <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
              {selectedQuestions.length} of {questions.length} selected, most important first.
            </p>
          </div>
          {questions.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectAllQuestions(true)}
                className="min-h-9 rounded-lg border px-2.5 text-xs font-medium"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => onSelectAllQuestions(false)}
                className="min-h-9 rounded-lg border px-2.5 text-xs font-medium"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Copy format buttons */}
        {questions.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {[
              { id: 'whatsapp', label: 'Copy for WhatsApp', icon: MessageSquare, main: true },
              { id: 'email', label: 'Copy as email', icon: Mail },
              { id: 'plain', label: 'Copy as a list', icon: List },
            ].map(({ id, label, icon: Icon, main }) => (
              <button
                key={id}
                type="button"
                disabled={toSend.length === 0}
                onClick={() => copyText(`q-${id}`, formatQuestions(toSend, id, projectTitle))}
                className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold disabled:opacity-45"
                style={{
                  borderColor: main ? 'var(--btn-bg)' : 'var(--line)',
                  backgroundColor: main ? 'var(--btn-bg)' : 'var(--bg)',
                  color: main ? 'var(--btn-fg)' : 'var(--ink)',
                }}
              >
                {copiedId === `q-${id}` ? <Check className="size-3.5" /> : <Icon className="size-3.5" aria-hidden="true" />}
                {copiedId === `q-${id}` ? 'Copied!' : label}
              </button>
            ))}
          </div>
        )}

        {questions.length > 0 && (
          <div className="answer-offer">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold">Let the client answer on their own page</h3>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                They open a link, fill in the answers and send them back. Each answer waits here for you to accept.
              </p>
            </div>
            <button type="button" className="ink-btn btn-tactile" disabled={toSend.length === 0} onClick={handleAnswerLink}>
              {copiedId === 'answer-link' ? <Check className="size-4" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
              {copiedId === 'answer-link' ? 'Link copied' : answerLink ? 'Copy a new link' : 'Make an answer link'}
            </button>
            {answerLink && (
              <p className="w-full text-sm" role="status">
                Send this link to your client. Anyone who has it can read these {toSend.length} questions.{' '}
                <a href={answerLink} target="_blank" rel="noreferrer" className="font-semibold underline">See what they see</a>{' or '}
                <a href={`https://wa.me/?text=${encodeURIComponent(`Hi! Please answer a few quick questions about ${clientTitle} here:\n${answerLink}`)}`} target="_blank" rel="noreferrer" className="font-semibold underline">send it on WhatsApp</a>.
              </p>
            )}
          </div>
        )}

        {questions.length === 0 ? (
          <p className="mt-4 text-sm" style={{ color: 'var(--muted)' }}>
            No open clarification questions remain. Every core detail is confirmed.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)] border-t" style={{ borderColor: 'var(--line)' }}>
            {questions.map((q) => (
              <li
                key={q.id}
                className="flex items-start gap-3 py-3"
              >
                <input
                  id={`q-check-${q.id}`}
                  type="checkbox"
                  checked={Boolean(q.selected)}
                  onChange={() => onToggleQuestion(q.id)}
                  className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                />
                <label htmlFor={`q-check-${q.id}`} className="min-w-0 flex-1 cursor-pointer leading-snug">
                  <span className="block text-base">{q.text}</span>
                  {q.relatedIds?.length > 0 && !q.relatedIds.some((id) => openIds.has(id)) && <span className="block text-sm font-semibold" style={{ color: 'var(--ok)' }}>Answered</span>}
                  <span className="mt-1 inline-flex items-center gap-2 text-xs" style={{ color: 'var(--faint)' }}>
                    <span>{`${q.priority[0].toUpperCase()}${q.priority.slice(1)} priority, ${q.group.replace(/_/g, ' ')}`}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {result?.shop && (
        <section className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl leading-tight font-normal">Order message for the customer</h2>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                {result.shop.trades.length > 0 ? `Checked as: ${result.shop.trades.join(', ')}. ` : ''}It repeats only their own words and asks for the rest.
              </p>
            </div>
            <button type="button" className="ink-btn btn-tactile" onClick={() => copyText('order', orderMessage(result, questions))}>
              {copiedId === 'order' ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copiedId === 'order' ? 'Copied' : 'Copy message'}
            </button>
          </div>
          <pre className="order-message font-display">{orderMessage(result, questions)}</pre>
        </section>
      )}

      {/* Terms Guard */}
      {riskFlags.length > 0 && (
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--miss)' }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl leading-tight font-normal">Terms to push back on</h2>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                {riskFlags.length === 1 ? 'One clause' : `${riskFlags.length} clauses`} in this message could cost you unpaid work.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {riskFlags.map((flag) => (
              <div
                key={flag.id}
                id={`review-item-${flag.id}`}
                className="rounded-xl border p-3.5"
                style={{ '--row': 'var(--miss)', backgroundColor: 'var(--bg)', borderColor: activeItemId === flag.id ? 'var(--miss)' : 'var(--line)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{flag.label}</span>
                  <button type="button" onClick={() => onSelectItem(flag.id)} aria-label={`Show “${flag.quote}” in the request`} className="quote-btn font-display hl-risk">&ldquo;{flag.quote}&rdquo;</button>
                </div>
                <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>{flag.why}</p>
                <div
                  className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                  style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
                >
                  <p className="min-w-0 flex-1 leading-relaxed">
                    <span className="font-semibold">Suggested reply: </span>
                    {flag.suggestedReply}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText(`risk-${flag.id}`, flag.suggestedReply)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
                  >
                    {copiedId === `risk-${flag.id}` ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
                    {copiedId === `risk-${flag.id}` ? 'Copied' : 'Copy reply'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Indian Festival & Relative Dates */}
      {dateHints.length > 0 && (
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <div>
                <h2 className="font-display text-2xl leading-tight font-normal">Dates to pin down</h2>
                <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                  Suggestions only. Nothing is fixed until the client agrees.
                </p>
              </div>
            </div>
            {dateHints.length > 1 && (
              <button
                type="button"
                onClick={() => copyText('all-dates', dateHints.map((d, i) => `${i + 1}. ${d.question}`).join('\n'))}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              >
                {copiedId === 'all-dates' ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
                {copiedId === 'all-dates' ? 'Copied all' : 'Copy all questions'}
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {dateHints.map((hint) => (
              <div
                key={hint.id}
                id={`review-item-${hint.id}`}
                className="rounded-xl border p-3.5"
                style={{ '--row': 'var(--accent)', backgroundColor: 'var(--bg)', borderColor: activeItemId === hint.id ? 'var(--accent)' : 'var(--line)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={() => onSelectItem(hint.id)} aria-label={`Show “${hint.quote}” in the request`} className="quote-btn font-display hl-date">&ldquo;{hint.quote}&rdquo;</button>
                  <span
                    className="font-mono-code rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    Suggested: {hint.readableDate} ({hint.suggestedDate})
                  </span>
                </div>
                <p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>{hint.explanation}</p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 text-xs font-medium">{hint.question}</p>
                  <button
                    type="button"
                    onClick={() => copyText(`date-${hint.id}`, hint.question)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
                  >
                    {copiedId === `date-${hint.id}` ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
                    {copiedId === `date-${hint.id}` ? 'Copied' : 'Copy question'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Client's Reply Comparator */}
      <section
        id="client-replies"
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-center gap-2">
          <GitCompare className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <div>
            <h2 className="font-display text-2xl leading-tight font-normal">Paste the client&apos;s reply</h2>
            <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
              You accept or reject every change.
            </p>
          </div>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          When the client replies with answers or extra requests, paste it here. BriefCraft flags new scope, modifications,
          and resolved questions — nothing changes in your brief until you click Accept.
        </p>

        {emailReplies.length > 0 && (
          <ul className="mt-3 space-y-2">
            {emailReplies.map((text, i) => (
              <li key={`${i}-${text.slice(0, 20)}`} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5" style={{ borderColor: 'var(--line)' }}>
                <span className="min-w-0 truncate text-sm">From the email: “{text}”</span>
                <button type="button" className="quiet-btn shrink-0" style={{ color: 'var(--accent)' }} onClick={() => { setReplyText(text); onUseEmailReply(i); }}>Use as reply</button>
              </li>
            ))}
          </ul>
        )}

        <textarea
          rows={4}
          aria-label="The client's reply"
          maxLength={20000}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Paste the client's follow-up WhatsApp message or email reply…"
          className="mt-3 w-full resize-y rounded-xl border p-3 text-sm leading-relaxed"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />

        {compareError && (
          <p className="mt-2 text-xs font-medium" role="alert" style={{ color: 'var(--conf)' }}>
            {compareError}
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={comparing || replyText.trim().length < 5}
            onClick={handleCompareReply}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-45"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            <GitCompare className="size-4" aria-hidden="true" />
            {comparing ? 'Comparing reply…' : 'Compare against brief'}
          </button>
        </div>

        {/* Compared Scope Checks */}
        {scopeChecks.length > 0 && (
          <div className="mt-5 space-y-4 border-t pt-4" style={{ borderColor: 'var(--line)' }}>
            {scopeChecks.map((sc, idx) => (
              <div
                key={sc.id}
                className="rounded-xl border p-4"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    Reply #{idx + 1} · {new Date(sc.createdAt).toLocaleTimeString()}
                  </span>
                  {sc.response?.summary?.scopeExpansion && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--conf-bg)', color: 'var(--conf)' }}
                    >
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                      Scope expansion detected
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {sc.response?.summary?.verdict}
                </p>

                <div className="mt-3 space-y-2.5">
                  {(sc.response?.changes || []).map((ch) => {
                    const decision = sc.decisions?.[ch.id] || 'pending';
                    const badge = CHANGE_BADGE[ch.type] || CHANGE_BADGE.new;
                    return (
                      <div
                        key={ch.id}
                        className="rounded-lg border p-3"
                        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-semibold"
                            style={{ backgroundColor: badge.bg, color: badge.color }}
                          >
                            {badge.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onDecideChange(sc.id, ch.id, decision === 'accepted' ? 'pending' : 'accepted')}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold"
                              style={{
                                borderColor: decision === 'accepted' ? 'var(--ok)' : 'var(--line)',
                                backgroundColor: decision === 'accepted' ? 'var(--ok-bg)' : 'var(--bg)',
                                color: decision === 'accepted' ? 'var(--ok)' : 'var(--ink)',
                              }}
                            >
                              <ThumbsUp className="size-3.5" aria-hidden="true" />
                              {decision === 'accepted' ? 'Accepted' : 'Accept'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDecideChange(sc.id, ch.id, decision === 'rejected' ? 'pending' : 'rejected')}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold"
                              style={{
                                borderColor: decision === 'rejected' ? 'var(--conf)' : 'var(--line)',
                                backgroundColor: decision === 'rejected' ? 'var(--conf-bg)' : 'var(--bg)',
                                color: decision === 'rejected' ? 'var(--conf)' : 'var(--muted)',
                              }}
                            >
                              <ThumbsDown className="size-3.5" aria-hidden="true" />
                              {decision === 'rejected' ? 'Rejected' : 'Reject'}
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-sm font-semibold">{ch.title}</p>
                        {ch.detail && ch.detail !== ch.title && (
                          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>{ch.detail}</p>
                        )}
                        {ch.evidence?.[0]?.quote && (
                          <p className="mt-1.5 text-xs">
                            <span className="hl-confirmed px-1">&ldquo;{ch.evidence[0].quote}&rdquo;</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Request Timeline */}
      <section
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-center gap-2">
          <Clock className="size-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--accent)' }}>Request timeline</h2>
        </div>
        <ol className="mt-3 space-y-2.5 border-l-2 pl-4 text-xs" style={{ borderColor: 'var(--line)' }}>
          <li>
            <p className="font-semibold">Initial client request</p>
            <p style={{ color: 'var(--faint)' }}>
              {new Date(result.createdAt).toLocaleString()} · {result.originalText.length.toLocaleString()} chars · {result.lens?.name}
            </p>
          </li>
          {scopeChecks.map((sc, idx) => {
            const changes = sc.response?.changes || [];
            const acc = changes.filter((c) => sc.decisions?.[c.id] === 'accepted').length;
            const rej = changes.filter((c) => sc.decisions?.[c.id] === 'rejected').length;
            return (
              <li key={sc.id}>
                <p className="font-semibold">Client reply #{idx + 1}</p>
                <p className="line-clamp-1" style={{ color: 'var(--muted)' }}>&ldquo;{sc.replyText}&rdquo;</p>
                <p style={{ color: 'var(--faint)' }}>
                  {new Date(sc.createdAt).toLocaleString()} · {acc} accepted, {rej} rejected, {changes.length - acc - rej} pending
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNextStage}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
        >
          Next: Scope &amp; optional ideas
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
