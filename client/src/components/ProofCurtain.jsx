import { useRef, useState } from 'react';
import { GripVertical, ShieldCheck, AlertTriangle, CalendarClock, CheckCircle2 } from 'lucide-react';

/**
 * Interactive Brass Proof Curtain (Concept C USP).
 * Draggable & keyboard-accessible (role="slider") clip-path Before/After lens
 * sweeping across a messy WhatsApp client request to reveal the verified BriefReady brief.
 */
export function ProofCurtain({ onTryExample }) {
  const [split, setSplit] = useState(52);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);

  function updateFromClientX(clientX) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    setSplit(Math.max(8, Math.min(92, pct)));
  }

  function handlePointerDown(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  }

  function handlePointerMove(e) {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  }

  function handlePointerUp(e) {
    if (!dragging) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setDragging(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setSplit((s) => Math.max(8, s - 6)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSplit((s) => Math.min(92, s + 6)); }
    else if (e.key === 'Home') { e.preventDefault(); setSplit(12); }
    else if (e.key === 'End') { e.preventDefault(); setSplit(88); }
  }

  return (
    <section className="mt-14" aria-labelledby="curtain-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
            Before &amp; After · Interactive proof curtain
          </p>
          <h2 id="curtain-heading" className="font-display text-balance mt-1.5 text-3xl font-normal leading-tight sm:text-4xl">
            Drag the brass rule to see what BriefReady catches.
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
          <button
            type="button"
            onClick={() => setSplit(84)}
            className="btn-tactile min-h-10 rounded-full border px-3 font-medium"
            style={{
              borderColor: split >= 68 ? 'var(--accent)' : 'var(--line)',
              backgroundColor: 'var(--paper)',
              color: split >= 68 ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Raw message
          </button>
          <button
            type="button"
            onClick={() => setSplit(16)}
            className="btn-tactile min-h-10 rounded-full border px-3 font-medium"
            style={{
              borderColor: split <= 32 ? 'var(--accent)' : 'var(--line)',
              backgroundColor: 'var(--paper)',
              color: split <= 32 ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Verified brief
          </button>
        </div>
      </div>

      {/* Interactive Clip-Path Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="paper-card relative mt-5 select-none overflow-hidden rounded-2xl touch-none"
        style={{ cursor: dragging ? 'grabbing' : 'ew-resize' }}
      >
        {/* UNDER LAYER: BriefReady Verified Proof Output */}
        <div className="p-5 sm:p-8" style={{ backgroundColor: 'var(--paper)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
            <span className="font-mono-code text-[11px] font-semibold uppercase" style={{ color: 'var(--ok)' }}>
              AFTER · BRIEFREADY QUOTE-VERIFIED DOSSIER
            </span>
            <span className="font-mono-code tabular-nums rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: 'var(--vague-bg)', color: 'var(--vague)' }}>
              Readiness: 24/100 · Not ready
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5 text-sm">
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Confirmed · Verbatim offset 46..68
                </div>
                <p className="mt-1 font-medium">WhatsApp order form for Pune bakery</p>
                <p className="mt-0.5 text-xs"><span className="hl-confirmed px-1">&ldquo;WhatsApp order form&rdquo;</span></p>
              </div>

              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--conf)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--conf)' }}>
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  Conflict held open · Never auto-resolved
                </div>
                <p className="mt-1 text-xs">
                  <span className="hl-conflict px-1">&ldquo;4-page site&rdquo;</span> vs. <span className="hl-conflict px-1">&ldquo;8 pages total&rdquo;</span>
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  Festival date resolved · Needs confirmation
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  &ldquo;before Diwali&rdquo; → Suggests <strong>Sat, 7 Nov 2026</strong>. Question drafted.
                </p>
              </div>

              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  2 PII masked + 2 Terms Guard replies ready
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Phone &amp; email masked before AI. Polite pushback written for &ldquo;unlimited revisions&rdquo; and &ldquo;payment after launch&rdquo;.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* TOP LAYER: Raw Messy Client WhatsApp Message, clipped via compositor clip-path */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 p-5 sm:p-8"
          style={{
            backgroundColor: 'var(--band)',
            clipPath: `inset(0 ${100 - split}% 0 0)`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
            <span className="font-mono-code text-[11px] font-semibold uppercase" style={{ color: 'var(--faint)' }}>
              BEFORE · RAW CLIENT WHATSAPP MESSAGE
            </span>
            <span className="font-mono-code text-xs" style={{ color: 'var(--faint)' }}>
              6 hidden traps inside
            </span>
          </div>

          <div
            className="mt-5 max-w-2xl rounded-2xl border p-5 text-base leading-relaxed shadow-xs sm:text-lg"
            style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <p className="font-display text-lg leading-relaxed sm:text-xl">
              &ldquo;Bhai ek <span className="hl-unclear px-1">accha sa</span>{' '}
              <span className="hl-conflict px-1">4-page site</span> bana do{' '}
              <span className="hl-unclear px-1">jaldi</span> for our Pune bakery with a{' '}
              <span className="hl-confirmed px-1">WhatsApp order form</span>{' '}
              <span className="hl-unclear px-1">before Diwali</span>. Actually make it{' '}
              <span className="hl-conflict px-1">8 pages total</span>. Need{' '}
              <span className="hl-conflict px-1">unlimited revisions</span> and{' '}
              <span className="hl-conflict px-1">payment after launch</span>. Call +91 98220 44556.&rdquo;
            </p>
            <p className="mt-3 text-xs" style={{ color: 'var(--faint)' }}>
              Without BriefReady, freelancers guess the page count, miss the festival date buffer, and eat unpaid revisions.
            </p>
          </div>
        </div>

        {/* Knurled Brass Divider Handle */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Drag to compare raw client message and verified BriefReady brief"
          aria-valuemin={8}
          aria-valuemax={92}
          aria-valuenow={split}
          onKeyDown={handleKeyDown}
          className="absolute inset-y-0 z-10 flex -translate-x-1/2 items-center justify-center"
          style={{ left: `${split}%` }}
        >
          <div className="h-full w-0.5" style={{ backgroundColor: 'var(--accent-hi)' }} />
          <div
            className="absolute flex size-11 items-center justify-center rounded-full border-2 shadow-md"
            style={{
              backgroundColor: 'var(--walnut)',
              borderColor: 'var(--accent-hi)',
              color: '#f3e2bd',
            }}
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {onTryExample && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onTryExample}
            className="btn-tactile min-h-10 text-xs font-semibold underline underline-offset-4"
            style={{ color: 'var(--accent)' }}
          >
            Load this exact Hinglish request into the composer above
          </button>
        </div>
      )}
    </section>
  );
}
