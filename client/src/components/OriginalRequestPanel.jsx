import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Search } from 'lucide-react';

const MARK_PRIORITY = { suspicious: 4, conflict: 3, unclear: 2, needs_review: 2, confirmed: 1 };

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
      await navigator.clipboard.writeText(text);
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
          <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
            Original request
          </p>
          <h2 className="font-display text-lg font-normal">The client&apos;s exact words</h2>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy original request"
          className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
        >
          {copied ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {/* Compact legend */}
      <div className="mt-2.5 flex shrink-0 flex-wrap gap-x-2 gap-y-1 text-[11.5px]" style={{ color: 'var(--muted)' }}>
        <span className="hl-confirmed whitespace-nowrap">Confirmed</span>
        <span className="hl-unclear whitespace-nowrap">Unclear</span>
        <span className="hl-needs_review whitespace-nowrap">Needs review</span>
        <span className="hl-conflict whitespace-nowrap">Conflict</span>
      </div>

      {/* Verbatim highlighted text (scrolls internally only, never yanks the page) */}
      <div
        ref={quoteBoxRef}
        className="mt-3 max-h-[45dvh] min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border p-3.5 text-sm leading-[1.9] lg:max-h-none"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
      >
        {segments.map((seg, i) =>
          seg.mark ? (
            <button
              key={`${seg.mark.id}-${i}`}
              data-quote-id={seg.mark.id}
              type="button"
              onClick={() => onSelectHighlight(seg.mark)}
              title={seg.mark.title}
              className={`inline cursor-pointer text-left hl-${seg.mark.status} ${activeItemId === seg.mark.id ? 'hl-active' : ''}`}
            >
              {seg.text}
            </button>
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
              <span className="font-mono-code font-semibold" style={{ color: 'var(--accent)' }}>
                Evidence loupe · {activeMark.status.replace('_', ' ')}
              </span>
              <span className="font-mono-code tabular-nums text-[11px]" style={{ color: 'var(--faint)' }}>
                CHAR {activeMark.start}–{activeMark.end}
              </span>
            </div>
            <p className="mt-1 font-medium" style={{ color: 'var(--ink)' }}>
              {activeMark.title}
            </p>
          </div>
        ) : activeMissingReq ? (
          <div>
            <span className="font-mono-code font-semibold" style={{ color: 'var(--miss)' }}>
              Missing from request
            </span>
            <p className="mt-1 font-medium" style={{ color: 'var(--ink)' }}>
              No verbatim quote exists — ask the client to specify this.
            </p>
          </div>
        ) : (
          <p className="inline-flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            Select any highlight or finding to inspect its exact character offset.
          </p>
        )}
      </div>
    </aside>
  );
}
