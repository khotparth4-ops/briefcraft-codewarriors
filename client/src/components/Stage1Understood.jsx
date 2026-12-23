import { useState } from 'react';
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react';
import { copyText as copyToClipboard } from '../lib/copyText.js';
import { ReadinessNeedleGauge } from './ReadinessNeedleGauge.jsx';
import { readinessText } from '../lib/readiness.js';

const STATUS_META = {
  confirmed: { label: 'Confirmed', color: 'var(--ok)', bg: 'var(--ok-bg)' },
  unclear: { label: 'Unclear', color: 'var(--vague)', bg: 'var(--vague-bg)' },
  missing: { label: 'Missing', color: 'var(--miss)', bg: 'var(--miss-bg)' },
  needs_review: { label: 'Needs review', color: 'var(--rev)', bg: 'var(--rev-bg)' },
};

const IMPACT_LABEL = { high: 'High impact', medium: 'Medium impact', low: 'Low impact' };

function LedgerRow({ id, active, onSelect, status, color, note, title, quotes = [], quoteClass, ask, more = [] }) {
  return (
    <li id={`review-item-${id}`} data-active={active} style={{ '--row': color }}>
      <button type="button" aria-pressed={active} aria-label={`${status}: ${title}. Show it in the request.`} onClick={() => onSelect(id)} className="ledger-hit" />
      <p className="ledger-status">
        <strong>{status}</strong>
        <span>{note}</span>
      </p>
      <div className="min-w-0">
        <h3>{title}</h3>
        {quotes.length > 0 && (
          <p className="mt-1.5 leading-loose">
            {quotes.map((q) => <span key={q} className={`font-display mr-2 ${quoteClass}`}>{`“${q}”`}</span>)}
          </p>
        )}
        {ask && <p className="ledger-ask">{ask}</p>}
        {active && more.length > 0 && <p className="ledger-more">{more.map((m) => (/[.!?]$/.test(m) ? m : `${m}.`)).join(' ')}</p>}
      </div>
    </li>
  );
}

export function Stage1Understood({ result, activeItemId, onSelectItem, onReanalyse, onNextStage }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [filter, setFilter] = useState('all');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const requirements = result?.analysis?.requirements || [];
  const contradictions = result?.analysis?.contradictions || [];
  const readiness = result?.readiness || { score: 0, label: 'Not ready', breakdown: [], confirmedCount: 0, totalCount: 0 };

  const quick = result?.mode === 'quick_check';
  // The masked count has its own line, so its matching warning is not repeated.
  const warnings = (result?.warnings || []).filter((w) => !/masked before the AI call|rules-only Quick Check/.test(w));

  const counts = {
    confirmed: requirements.filter((r) => r.status === 'confirmed').length,
    unclear: requirements.filter((r) => r.status === 'unclear').length,
    missing: requirements.filter((r) => r.status === 'missing').length,
    needs_review: requirements.filter((r) => r.status === 'needs_review').length,
    conflicts: contradictions.length,
  };

  const visibleReqs = filter === 'all' || filter === 'conflicts'
    ? (filter === 'conflicts' ? [] : requirements)
    : requirements.filter((r) => r.status === filter);

  const showConflicts = filter === 'all' || filter === 'conflicts';

  return (
    <div className="space-y-5">
      {/* Score, what kind of check ran, and privacy, in one compact card so findings start high on the page */}
      <section className="paper-card verdict">
        <ReadinessNeedleGauge
          score={readiness.score}
          label={readiness.label}
          caption={readiness.basis === 'stated'
            ? `${readiness.statedCount} of ${readiness.checkCount} stated`
            : `${readiness.confirmedCount} of ${readiness.totalCount} confirmed`}
        />
        <div className="min-w-0">
          <h2 className="font-display text-3xl leading-none sm:text-4xl">{readiness.label}</h2>
          <p className="mt-2 leading-relaxed" style={{ color: 'var(--muted)' }}>
            {quick
              ? 'Basic estimate: it counts what the message states, up to 50. The AI review is unavailable right now, so nothing is marked confirmed until the client answers.'
              : result?.analysis?.summary || 'Settle the points below before you quote or build.'}
          </p>
          <div className="verdict-notes">
            {result?.maskedCount > 0 && (
              <span>
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                {result.maskedCount} contact detail{result.maskedCount === 1 ? '' : 's'} {quick ? 'found, and never sent to an AI' : 'hidden from the AI'}
              </span>
            )}
            {result?.suspiciousInstructions?.length > 0 && (
              <span style={{ color: 'var(--conf)' }}>
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                Ignored {result.suspiciousInstructions.length} hidden instruction{result.suspiciousInstructions.length === 1 ? '' : 's'} aimed at the AI
              </span>
            )}
            {warnings.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div className="-ml-2.5 flex flex-wrap">
            {quick && <button type="button" className="quiet-btn verdict-link" onClick={onReanalyse}>Try the AI again</button>}
            <button type="button" className="quiet-btn verdict-link" aria-expanded={showBreakdown} onClick={() => setShowBreakdown((v) => !v)}>
              {showBreakdown ? 'Hide the score' : 'How it is scored'}
            </button>
            <button
              type="button"
            onClick={async () => {
              const summaryText = [
                `${result?.analysis?.projectTitle || 'Project Brief'} — Readiness ${readinessText(readiness)}`,
                '',
                ...requirements.map((r) => `- [${r.status.toUpperCase()}] ${r.title}${r.evidence?.[0]?.quote ? ` ("${r.evidence[0].quote}")` : ''}`),
                ...contradictions.map((c) => `- [CONFLICT] "${c.quoteA}" vs. "${c.quoteB}"`),
              ].join('\n');
              try {
                if (!await copyToClipboard(summaryText)) return;
                setCopiedSummary(true);
                setTimeout(() => setCopiedSummary(false), 1600);
              } catch { /* ignore */ }
            }}
              className="quiet-btn verdict-link"
            >
              {copiedSummary ? 'Copied' : 'Copy summary'}
            </button>
          </div>
        </div>

        {showBreakdown && readiness.breakdown?.length > 0 && (
          <div className="verdict-math border-t pt-3.5" style={{ borderColor: 'var(--line)' }}>
            <ul className="space-y-2 text-xs">
              {readiness.breakdown.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--muted)' }}>{row.label}</span>
                  <span
                    className="font-mono-code tabular-nums font-medium"
                    style={{ color: row.points < 0 ? 'var(--conf)' : 'var(--ink)' }}
                  >
                    {row.max > 0 ? `${row.points} / ${row.max}` : `${row.points}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter findings">
        {[
          { id: 'all', label: `All (${requirements.length + contradictions.length})` },
          { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
          { id: 'unclear', label: `Unclear (${counts.unclear})` },
          { id: 'missing', label: `Missing (${counts.missing})` },
          ...(counts.needs_review > 0 ? [{ id: 'needs_review', label: `Needs review (${counts.needs_review})` }] : []),
          ...(counts.conflicts > 0 ? [{ id: 'conflicts', label: `Conflicts (${counts.conflicts})` }] : []),
        ].map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab.id)}
              className="btn-tactile min-h-11 rounded-full border px-3.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--btn-bg)' : 'var(--paper)',
                color: active ? 'var(--btn-fg)' : 'var(--muted)',
                borderColor: active ? 'var(--btn-bg)' : 'var(--line)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* One ledger: status on the left, the finding and what to ask on the right */}
      {((showConflicts && contradictions.length > 0) || visibleReqs.length > 0) && (
        <ol className="ledger">
          {showConflicts && contradictions.map((c) => (
            <LedgerRow
              key={c.id}
              id={c.id}
              active={activeItemId === c.id}
              onSelect={onSelectItem}
              status="Conflict"
              color="var(--conf)"
              note="Left open for the client"
              title={c.summary}
              ask={c.question}
            />
          ))}
          {visibleReqs.map((r) => {
            const meta = STATUS_META[r.status] || STATUS_META.unclear;
            const quotes = (r.answer ? [r.answer] : (r.evidence || []).map((ev) => ev.quote)).filter((q) => q && !r.title.toLowerCase().includes(q.toLowerCase()));
            return (
              <LedgerRow
                key={r.id}
                id={r.id}
                active={activeItemId === r.id}
                onSelect={onSelectItem}
                status={meta.label}
                color={meta.color}
                note={r.answer ? 'Answered by the client' : IMPACT_LABEL[r.impact] || IMPACT_LABEL.medium}
                title={r.title.replace(/"([^"]+)"/g, '“$1”').replace(' — ', ': ')}
                quotes={quotes}
                quoteClass={`hl-${r.status}`}
                ask={r.status !== 'confirmed' ? r.clarificationNeeded : ''}
                more={[r.detail !== r.title && r.detail, r.whyItMatters, ...(r.flags || [])].filter(Boolean)}
              />
            );
          })}
        </ol>
      )}

      {visibleReqs.length === 0 && (!showConflicts || contradictions.length === 0) && (
        <div
          className="rounded-xl border p-5 text-center text-sm"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)', color: 'var(--muted)' }}
        >
          No items match this filter.
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNextStage}
          className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
        >
          Next: Clarify open questions
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
