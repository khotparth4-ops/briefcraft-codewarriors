import { useEffect, useRef, useState } from 'react';
import { GripVertical, ShieldCheck, AlertTriangle, CalendarClock, CheckCircle2 } from 'lucide-react';

/**
 * Interactive Brass Proof Curtain:
 * - Zero layout-property drag animation: handle moves purely via GPU transform: translate3d().
 * - Rect cached ONCE on pointerdown + ResizeObserver width tracking (zero getBoundingClientRect on move).
 * - Multi-touch protected via activePointerId tracking.
 * - Vertical phone scrolling preserved: touch-action: pan-y on stage, touch-action: none ONLY on handle.
 * - Full screen-reader copy of the raw Before message included via sr-only.
 */
export function ProofCurtain({ onTryExample }) {
  const [split, setSplit] = useState(52);
  const [stageWidth, setStageWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);
  const rectRef = useRef(null);
  const activePointerRef = useRef(null);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const syncWidth = () => setStageWidth(node.clientWidth || 0);
    syncWidth();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(syncWidth) : null;
    ro?.observe(node);
    return () => ro?.disconnect();
  }, []);

  function updateFromClientX(clientX) {
    const rect = rectRef.current;
    if (!rect || rect.width <= 0) return;
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    setSplit(Math.max(8, Math.min(92, pct)));
  }

  function handlePointerDown(e) {
    if (activePointerRef.current !== null) return; // Ignore secondary touch points
    const stage = stageRef.current;
    if (!stage) return;
    activePointerRef.current = e.pointerId;
    rectRef.current = stage.getBoundingClientRect();
    setStageWidth(rectRef.current.width);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  }

  function handlePointerMove(e) {
    if (e.pointerId !== activePointerRef.current) return;
    updateFromClientX(e.clientX);
  }

  function handlePointerEnd(e) {
    if (e.pointerId !== activePointerRef.current) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    activePointerRef.current = null;
    rectRef.current = null;
    setDragging(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setSplit((s) => Math.max(8, s - 6)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSplit((s) => Math.min(92, s + 6)); }
    else if (e.key === 'Home') { e.preventDefault(); setSplit(12); }
    else if (e.key === 'End') { e.preventDefault(); setSplit(88); }
  }

  const handleX = Math.round((split / 100) * stageWidth);

  return (
    <section className="mt-14" aria-labelledby="curtain-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            Before and after comparison
          </p>
          <h2 id="curtain-heading" className="font-display text-balance mt-1 text-3xl font-normal leading-tight sm:text-4xl">
            Drag the brass rule to see what BriefReady catches.
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
          <button
            type="button"
            onClick={() => setSplit(84)}
            className="btn-tactile min-h-11 rounded-full border px-3.5 font-medium"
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
            className="btn-tactile min-h-11 rounded-full border px-3.5 font-medium"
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

      {/* Screen-reader readable transcript of the Before message */}
      <p className="sr-only">
        Raw client WhatsApp message before review: Bhai ek accha sa 4-page site bana do jaldi for our Pune bakery with a WhatsApp order form before Diwali. Actually make it 8 pages total. Need unlimited revisions and payment after launch. Call +91 98220 44556.
      </p>

      {/* Interactive Clip-Path Stage (allows vertical page scroll on touch devices) */}
      <div
        ref={stageRef}
        className="paper-card relative mt-5 select-none overflow-hidden rounded-2xl"
        style={{ touchAction: 'pan-y' }}
      >
        {/* UNDER LAYER: BriefReady Verified Proof Output */}
        <div className="p-5 sm:p-8" style={{ backgroundColor: 'var(--paper)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
            <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--ok)' }}>
              After review · Quote-verified dossier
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
                  Confirmed · Exact quote match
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
                  Festival date suggested · Needs confirmation
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  &ldquo;before Diwali&rdquo; maps to <strong>Sat, 7 Nov 2026</strong>. Question drafted.
                </p>
              </div>

              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  Phone masked + 2 Terms Guard replies
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Personal contact details masked before AI. Polite pushback written for &ldquo;unlimited revisions&rdquo; and &ldquo;payment after launch&rdquo;.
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
            <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--faint)' }}>
              Before review · Raw WhatsApp message
            </span>
            <span className="font-mono-code text-xs" style={{ color: 'var(--faint)' }}>
              6 hidden traps
            </span>
          </div>

          <div
            className="mt-5 max-w-2xl rounded-2xl border p-5 text-base leading-relaxed sm:text-lg"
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
              Without BriefReady, teams guess the page count, miss the festival date buffer, and absorb unpaid revisions.
            </p>
          </div>
        </div>

        {/* Knurled Brass Divider Handle — pure GPU translate3d, touch-action: none ONLY on handle */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center"
          style={{
            transform: `translate3d(${handleX}px, 0, 0)`,
            willChange: dragging ? 'transform' : 'auto',
          }}
        >
          <div className="h-full w-0.5 -translate-x-1/2" style={{ backgroundColor: 'var(--accent-hi)' }} />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Drag to compare raw client message and verified BriefReady brief"
            aria-valuemin={8}
            aria-valuemax={92}
            aria-valuenow={split}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onKeyDown={handleKeyDown}
            className="pointer-events-auto absolute -translate-x-1/2 flex size-11 items-center justify-center rounded-full border-2 shadow-md"
            style={{
              backgroundColor: 'var(--walnut)',
              borderColor: 'var(--accent-hi)',
              color: '#f3e2bd',
              cursor: dragging ? 'grabbing' : 'ew-resize',
              touchAction: 'none',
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
            className="btn-tactile min-h-11 text-xs font-semibold underline underline-offset-4"
            style={{ color: 'var(--accent)' }}
          >
            Load this Hinglish request into the composer
          </button>
        </div>
      )}
    </section>
  );
}
