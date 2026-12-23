import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Search } from 'lucide-react';
import { copyText as copyToClipboard } from '../lib/copyText.js';

const MARK_PRIORITY = { suspicious: 4, conflict: 3, risk: 2.5, date: 1.5, unclear: 2, needs_review: 2, confirmed: 1 };

/**
 * Renders the client's original text verbatim with atomic interval-sliced
 * clickable highlight spans color- and underline-coded by status,
 * zero-reflow active framing, and a Live Evidence Loupe readout.
 */
export function OriginalRequestPanel({ result, activeItemId, onSelectHighlight }) {
  const [copied, setCopied] = useState(false);
  const quoteBoxRef = useRef(null);
  const text = result?.originalText || '';

  const segments = useMemo(() => {
    if (!text) return [];
    const marks = [];
    for (const r of result?.analysis?.requirements || []) {
      for (const ev of r.evidence || []) {
        for (const sp of ev.spans || []) {
          if (sp.start >= 0 && sp.end > sp.start && sp.end <= text.length) {
            marks.push({ start: sp.start, end: sp.end, status: r.status, id: r.id, title: r.title });
          }
        }
      }
    }
    for (const c of result?.analysis?.contradictions || []) {
      for (const sp of [...(c.spansA || []), ...(c.spansB || [])]) {
        if (sp.start >= 0 && sp.end > sp.start && sp.end <= text.length) {
          marks.push({ start: sp.start, end: sp.end, status: 'conflict', id: c.id, title: c.summary });
        }
      }
    }
    for (const s of result?.suspiciousInstructions || []) {
      for (const sp of s.spans || []) {
        if (sp.start >= 0 && sp.end > sp.start && sp.end <= text.length) {
          marks.push({ start: sp.start, end: sp.end, status: 'suspicious', id: s.id, title: 'Ignored AI instruction' });
        }
      }
    }

    // Risky terms and loose dates were marked while typing, so they stay marked after the review.
    for (const [list, status] of [[result?.riskFlags, 'risk'], [result?.dateHints, 'date']]) {
      for (const f of list || []) {
        for (const sp of f.spans || []) {
          if (sp.start >= 0 && sp.end > sp.start && sp.end <= text.length) {
            marks.push({ start: sp.start, end: sp.end, status, id: f.id, title: f.label || f.question });
          }
        }
      }
    }

    if (marks.length === 0) {
      return [{ text, mark: null }];
    }

    // Atomic interval slicing so nested/overlapping conflict or unclear spans are never dropped
    const boundarySet = new Set([0, text.length]);
    for (const m of marks) {
      boundarySet.add(m.start);
      boundarySet.add(m.end);
    }
    const bounds = Array.from(boundarySet).sort((a, b) => a - b);

    const flat = [];
    for (let i = 0; i < bounds.length - 1; i += 1) {
      const start = bounds[i];
      const end = bounds[i + 1];
      if (end <= start) continue;

      let best = null;
      let bestScore = -1;
      for (const m of marks) {
        if (m.start <= start && m.end >= end) {
          const prio = MARK_PRIORITY[m.status] || 0;
          const spanLen = m.end - m.start;
          const isBetter = prio > bestScore
            || (prio === bestScore && best && spanLen < (best.end - best.start));
          if (isBetter) {
            best = m;
            bestScore = prio;
          }
        }
      }

      const prev = flat[flat.length - 1];
      if (
        prev
        && prev.mark?.id === best?.id
        && prev.mark?.status === best?.status
      ) {
        prev.text += text.slice(start, end);
      } else {
        flat.push({ text: text.slice(start, end), mark: best });
      }
    }
    return flat;
  }, [result, text]);

  const activeMark = useMemo(() => {
    if (!activeItemId) return null;
    return segments.find((s) => s.mark?.id === activeItemId)?.mark || null;
  }, [segments, activeItemId]);

  const activeMissingReq = useMemo(() => {
    if (!activeItemId || activeMark) return null;
    return (result?.analysis?.requirements || []).find(
      (r) => r.id === activeItemId && r.status === 'missing',
    ) || null;
  }, [result, activeItemId, activeMark]);

  useEffect(() => {
    if (!activeItemId || !quoteBoxRef.current) return;
    const container = quoteBoxRef.current;
    const target = container.querySelector(`[data-quote-id="${CSS.escape(activeItemId)}"]`);
    if (!target) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - container.clientHeight / 3;
    container.scrollTo({
      top: Math.max(0, nextTop),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, [activeItemId]);

  async function handleCopy() {
    try {
      if (!await copyToClipboard(text)) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  }

  return (
    <aside
      aria-label="Original client request and evidence loupe"
      className="paper-card no-print rounded-2xl p-4 lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-normal leading-tight">The client&apos;s exact words</h2>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
        >
          {copied ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}<span className="sr-only"> original request</span>
        </button>
      </div>

      {/* Compact legend */}
      <div className="mt-2.5 flex shrink-0 flex-wrap gap-x-2 gap-y-1 text-xs" style={{ color: 'var(--muted)' }}>
        <span className="hl-confirmed whitespace-nowrap">Confirmed</span>
        <span className="hl-unclear whitespace-nowrap">Unclear</span>
        {(result?.analysis?.requirements || []).some((r) => r.status === 'needs_review') && (
          <span className="hl-needs_review whitespace-nowrap">Needs review</span>
        )}
        <span className="hl-conflict whitespace-nowrap">Conflict</span>
        {result?.riskFlags?.length > 0 && <span className="hl-risk whitespace-nowrap">Risky term</span>}
        {result?.dateHints?.length > 0 && <span className="hl-date whitespace-nowrap">Date</span>}
      </div>

      {/* Verbatim highlighted text (scrolls internally only, never yanks the page) */}
      <div
        ref={quoteBoxRef}
        data-request-text
        className="mt-3 max-h-[45dvh] min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border font-display p-4 text-lg leading-[1.85] lg:max-h-none"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
      >
        {segments.map((seg, i) =>
          seg.mark ? (
            <mark
              key={`${seg.mark.id}-${i}`}
              data-quote-id={seg.mark.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectHighlight(seg.mark)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectHighlight(seg.mark); }
              }}
              title={seg.mark.title}
              className={`cursor-pointer text-inherit hl-${seg.mark.status} ${activeItemId === seg.mark.id ? 'hl-active' : ''}`}
            >
              {seg.text}
            </mark>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </div>

      {/* Live Evidence Loupe Readout */}
      <div
        aria-live="polite"
        className="mt-3 shrink-0 rounded-xl border p-3 text-xs"
        style={{
          backgroundColor: activeMark ? 'var(--accent-soft)' : activeMissingReq ? 'var(--miss-bg)' : 'var(--bg)',
          borderColor: activeMark ? 'var(--accent)' : activeMissingReq ? 'var(--miss)' : 'var(--line)',
        }}
      >
        {activeMark ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                {({ confirmed: 'Confirmed', unclear: 'Unclear', conflict: 'Conflict', needs_review: 'Needs review', risk: 'Risky term', date: 'Date to pin down', suspicious: 'Ignored instruction' })[activeMark.status]}
              </span>
              <span className="font-mono-code tabular-nums text-xs" style={{ color: 'var(--faint)' }}>
                Characters {activeMark.start} to {activeMark.end}
              </span>
            </div>
            <p className="mt-1 font-medium" style={{ color: 'var(--ink)' }}>
              {activeMark.title}
            </p>
          </div>
        ) : activeMissingReq ? (
          <div>
            <span className="font-semibold" style={{ color: 'var(--miss)' }}>
              Missing from request
            </span>
            <p className="mt-1 font-medium" style={{ color: 'var(--ink)' }}>
              The client never mentions this. Ask them.
            </p>
          </div>
        ) : (
          <p className="inline-flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            Select a finding or a highlight to connect the two.
          </p>
        )}
      </div>
    </aside>
  );
}
