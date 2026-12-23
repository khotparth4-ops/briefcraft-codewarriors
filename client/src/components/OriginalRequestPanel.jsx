import { useEffect, useMemo, useState } from 'react';
import { Copy, Check, Search } from 'lucide-react';

/**
 * Renders the client's original text verbatim with clickable highlight spans
 * color- and underline-coded by status (Confirmed, Unclear, Needs review, Conflict/Suspicious),
 * pure-CSS Forensic Proof-Brackets on the active quote, and a Live Evidence Loupe readout.
 */
export function OriginalRequestPanel({ result, activeItemId, onSelectHighlight }) {
  const [copied, setCopied] = useState(false);
  const text = result?.originalText || '';

  const segments = useMemo(() => {
    const marks = [];
    for (const r of result?.analysis?.requirements || []) {
      for (const ev of r.evidence || []) {
        for (const sp of ev.spans || []) {
          marks.push({ start: sp.start, end: sp.end, status: r.status, id: r.id, title: r.title });
        }
      }
    }
    for (const c of result?.analysis?.contradictions || []) {
      for (const sp of [...(c.spansA || []), ...(c.spansB || [])]) {
        marks.push({ start: sp.start, end: sp.end, status: 'conflict', id: c.id, title: c.summary });
      }
    }
    for (const s of result?.suspiciousInstructions || []) {
      for (const sp of s.spans || []) {
        marks.push({ start: sp.start, end: sp.end, status: 'suspicious', id: s.id, title: 'Ignored AI instruction' });
      }
    }

    const priority = { suspicious: 4, conflict: 3, unclear: 2, needs_review: 2, confirmed: 1 };
    marks.sort((a, b) => a.start - b.start || (priority[b.status] || 0) - (priority[a.status] || 0));

    const flat = [];
    let cursor = 0;
    for (const m of marks) {
      if (m.start < cursor || m.end <= m.start || m.end > text.length) continue;
      if (m.start > cursor) flat.push({ text: text.slice(cursor, m.start), mark: null });
      flat.push({ text: text.slice(m.start, m.end), mark: m });
      cursor = m.end;
    }
    if (cursor < text.length) flat.push({ text: text.slice(cursor), mark: null });
    return flat;
  }, [result, text]);

  const activeMark = useMemo(() => {
    if (!activeItemId) return null;
    return segments.find((s) => s.mark?.id === activeItemId)?.mark || null;
  }, [segments, activeItemId]);

  useEffect(() => {
    if (!activeItemId) return;
    const target = document.getElementById(`src-quote-${activeItemId}`);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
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
      className="paper-card no-print rounded-2xl p-4 lg:sticky lg:top-24"
    >
      <div className="flex items-center justify-between gap-2">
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

      {/* Legend */}
      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-xs" style={{ color: 'var(--muted)' }}>
        <span><span className="hl-confirmed px-1">Confirmed</span></span>
        <span><span className="hl-unclear px-1">Unclear</span></span>
        <span><span className="hl-needs_review px-1">Needs review</span></span>
        <span><span className="hl-conflict px-1">Conflict / Ignored</span></span>
      </div>

      {/* Verbatim highlighted text */}
      <div
        className="mt-3 max-h-[52dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border p-3.5 text-sm leading-relaxed"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
      >
        {segments.map((seg, i) =>
          seg.mark ? (
            <button
              key={`${seg.mark.id}-${i}`}
              id={`src-quote-${seg.mark.id}`}
              type="button"
              onClick={() => onSelectHighlight(seg.mark)}
              title={seg.mark.title}
              className={`inline cursor-pointer rounded-xs px-0.5 text-left hl-${seg.mark.status} ${activeItemId === seg.mark.id ? 'hl-active' : ''}`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </div>

      {/* Live Evidence Loupe Readout (from Participant B) */}
      <div
        aria-live="polite"
        className="mt-3 rounded-xl border p-3 text-xs"
        style={{
          backgroundColor: activeMark ? 'var(--accent-soft)' : 'var(--bg)',
          borderColor: activeMark ? 'var(--accent)' : 'var(--line)',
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
