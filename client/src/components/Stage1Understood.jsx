import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const STATUS_META = {
  confirmed: { label: 'Confirmed', color: 'var(--ok)', bg: 'var(--ok-bg)' },
  unclear: { label: 'Unclear', color: 'var(--vague)', bg: 'var(--vague-bg)' },
  missing: { label: 'Missing', color: 'var(--miss)', bg: 'var(--miss-bg)' },
  needs_review: { label: 'Needs review', color: 'var(--rev)', bg: 'var(--rev-bg)' },
};

const IMPACT_STYLE = {
  high: { color: 'var(--conf)', bg: 'var(--conf-bg)', label: 'High impact' },
  medium: { color: 'var(--vague)', bg: 'var(--vague-bg)', label: 'Medium impact' },
  low: { color: 'var(--muted)', bg: 'var(--band)', label: 'Low impact' },
};

export function Stage1Understood({ result, activeItemId, onSelectItem, onNextStage }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [filter, setFilter] = useState('all');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const requirements = result?.analysis?.requirements || [];
  const contradictions = result?.analysis?.contradictions || [];
  const readiness = result?.readiness || { score: 0, label: 'Not ready', breakdown: [], confirmedCount: 0, totalCount: 0 };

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

  const scoreColor = readiness.score >= 80
    ? 'var(--ok)'
    : readiness.score >= 55
      ? 'var(--accent)'
      : readiness.score >= 30
        ? 'var(--vague)'
        : 'var(--conf)';

  return (
    <div className="space-y-5">
      {/* Quick-check mode banner */}
      {result?.mode === 'quick_check' && (
        <div
          className="rounded-xl border p-4 text-sm"
          style={{ backgroundColor: 'var(--vague-bg)', borderColor: 'var(--vague)', color: 'var(--ink)' }}
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--vague)' }} aria-hidden="true" />
            <div>
              <p className="font-semibold">Quick Check mode (rules only · 0 items confirmed)</p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                No live AI key is configured on this server, so BriefReady ran deterministic guards for vague wording,
                missing basics, risky terms, contradictions, and Indian festival dates without inventing confirmations.
                Add <code className="font-mono-code">GEMINI_API_KEY</code> in <code className="font-mono-code">server/.env</code> for full AI extraction.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Injection Warnings */}
      {(result?.warnings?.length > 0 || result?.suspiciousInstructions?.length > 0) && (
        <div
          className="rounded-xl border p-3.5 text-xs"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            {result.maskedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--ok)' }}>
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                {result.maskedCount} personal detail{result.maskedCount === 1 ? '' : 's'} masked before AI processing
              </span>
            )}
            {result.suspiciousInstructions?.length > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--conf)' }}>
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                Ignored {result.suspiciousInstructions.length} prompt-injection attempt{result.suspiciousInstructions.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          {result.warnings?.length > 0 && (
            <ul className="mt-2 space-y-1 pl-5 list-disc" style={{ color: 'var(--muted)' }}>
              {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}
        </div>
      )}

      {/* Readiness Score Card with Editorial Semicircular Gauge */}
      <section
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono-code text-[11px] uppercase" style={{ color: 'var(--accent)' }}>
              Readiness score · {result?.lens?.name || 'General'}
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="font-display tabular-nums text-4xl font-normal" style={{ color: scoreColor }}>
                {readiness.score}
                <span className="text-lg" style={{ color: 'var(--faint)' }}>/100</span>
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--band)', color: scoreColor }}
              >
                {readiness.label}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {result?.analysis?.summary || 'Review each confirmed fact, gap, and conflict below before quoting or building.'}
            </p>
          </div>

          {/* Semicircular Dial Gauge */}
          <div className="flex shrink-0 flex-col items-center gap-1">
            <svg viewBox="0 0 120 70" className="h-16 w-28" aria-hidden="true">
              <path
                d="M 12 60 A 48 48 0 0 1 108 60"
                fill="none"
                stroke="var(--band)"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 12 60 A 48 48 0 0 1 108 60"
                fill="none"
                stroke={scoreColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(3, (readiness.score / 100) * 150.8)} 151`}
              />
            </svg>
            <div className="font-mono-code tabular-nums text-[11px]" style={{ color: 'var(--faint)' }}>
              {readiness.confirmedCount} of {readiness.totalCount} confirmed
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowBreakdown((s) => !s)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            {showBreakdown ? 'Hide score math' : 'How score is calculated'}
            {showBreakdown ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={async () => {
              const summaryText = [
                `${result?.analysis?.projectTitle || 'Project Brief'} — Readiness ${readiness.score}/100 (${readiness.label})`,
                '',
                ...requirements.map((r) => `- [${r.status.toUpperCase()}] ${r.title}${r.evidence?.[0]?.quote ? ` ("${r.evidence[0].quote}")` : ''}`),
                ...contradictions.map((c) => `- [CONFLICT] "${c.quoteA}" vs. "${c.quoteB}"`),
              ].join('\n');
              try {
                await navigator.clipboard.writeText(summaryText);
                setCopiedSummary(true);
                setTimeout(() => setCopiedSummary(false), 1600);
              } catch { /* ignore */ }
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            {copiedSummary ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
            {copiedSummary ? 'Copied' : 'Copy breakdown'}
          </button>
        </div>

        {showBreakdown && readiness.breakdown?.length > 0 && (
          <div className="mt-4 border-t pt-3.5" style={{ borderColor: 'var(--line)' }}>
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
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter findings by status">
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
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className="min-h-10 rounded-full border px-3 text-xs font-medium transition-colors"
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

      {/* Contradictions */}
      {showConflicts && contradictions.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase" style={{ color: 'var(--conf)' }}>
            <AlertTriangle className="size-4" aria-hidden="true" />
            Contradictions held open ({contradictions.length})
          </h3>
          {contradictions.map((c) => {
            const active = activeItemId === c.id;
            return (
              <article
                key={c.id}
                id={`review-item-${c.id}`}
                onClick={() => onSelectItem(c.id)}
                className="cursor-pointer rounded-xl border p-4 transition-colors"
                style={{
                  backgroundColor: 'var(--paper)',
                  borderColor: active ? 'var(--accent)' : 'var(--conf)',
                  boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--conf)' }}>
                    CONFLICT · NEVER AUTO-RESOLVED
                  </span>
                  <span className="font-mono-code text-xs" style={{ color: 'var(--faint)' }}>{c.id}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold">{c.summary}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="hl-conflict rounded-xs px-1.5 py-0.5">&ldquo;{c.quoteA}&rdquo;</span>
                  <span style={{ color: 'var(--faint)' }}>vs.</span>
                  <span className="hl-conflict rounded-xs px-1.5 py-0.5">&ldquo;{c.quoteB}&rdquo;</span>
                </div>
                <p className="mt-2.5 text-xs" style={{ color: 'var(--muted)' }}>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>Ask client: </span>
                  {c.question}
                </p>
              </article>
            );
          })}
        </section>
      )}

      {/* Requirements List */}
      {visibleReqs.length > 0 && (
        <section className="space-y-2.5">
          {visibleReqs.map((r) => {
            const meta = STATUS_META[r.status] || STATUS_META.unclear;
            const impact = IMPACT_STYLE[r.impact] || IMPACT_STYLE.medium;
            const active = activeItemId === r.id;

            return (
              <article
                key={r.id}
                id={`review-item-${r.id}`}
                onClick={() => onSelectItem(r.id)}
                className="cursor-pointer rounded-xl border p-4 transition-colors"
                style={{
                  backgroundColor: 'var(--paper)',
                  borderColor: active ? 'var(--accent)' : 'var(--line)',
                  boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                    >
                      {r.status === 'confirmed' ? (
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      ) : (
                        <HelpCircle className="size-3.5" aria-hidden="true" />
                      )}
                      {meta.label}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{ backgroundColor: impact.bg, color: impact.color }}
                    >
                      {impact.label}
                    </span>
                    <span className="font-mono-code text-[11px] uppercase" style={{ color: 'var(--faint)' }}>
                      {r.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="font-mono-code text-xs" style={{ color: 'var(--faint)' }}>{r.id}</span>
                </div>

                <h4 className="mt-2 text-sm font-semibold">{r.title}</h4>
                {r.detail && r.detail !== r.title && (
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {r.detail}
                  </p>
                )}

                {/* Verbatim Quote Evidence */}
                {r.evidence?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {r.evidence.map((ev, idx) => (
                      <span
                        key={idx}
                        className={`rounded-xs px-1.5 py-0.5 text-xs hl-${r.status}`}
                      >
                        &ldquo;{ev.quote}&rdquo;
                      </span>
                    ))}
                  </div>
                )}

                {r.clarificationNeeded && r.status !== 'confirmed' && (
                  <p className="mt-2.5 text-xs" style={{ color: 'var(--muted)' }}>
                    <span className="font-semibold" style={{ color: 'var(--ink)' }}>Clarify: </span>
                    {r.clarificationNeeded}
                  </p>
                )}

                {r.whyItMatters && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--faint)' }}>
                    Why it matters: {r.whyItMatters}
                  </p>
                )}

                {r.flags?.length > 0 && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--rev)' }}>
                    <Sparkles className="size-3 shrink-0" aria-hidden="true" />
                    {r.flags.join(' · ')}
                  </p>
                )}
              </article>
            );
          })}
        </section>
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
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
        >
          Next: Clarify open questions
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
