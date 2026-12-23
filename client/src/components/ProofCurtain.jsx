import { useRef, useState } from 'react';
import { GripVertical, ShieldCheck, AlertTriangle, CalendarClock, CheckCircle2 } from 'lucide-react';

function BeforeContent() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
        <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--faint)' }}>
          Before review · Raw WhatsApp message
        </span>
        <span className="font-mono-code text-xs font-medium" style={{ color: 'var(--conf)' }}>
          6 hidden traps
        </span>
      </div>

      <div className="mt-4 grid flex-1 gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div
          className="rounded-xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          <p className="font-display text-base leading-[1.9] sm:text-lg">
            &ldquo;Hi! We run Crumb &amp; Co bakery in Pune (ananya@crumbco.in, +91 98220 44556). Please build a{' '}
            <span className="hl-unclear">modern</span>{' '}
            <span className="hl-conflict">4-page site</span>{' '}
            <span className="hl-unclear">quickly</span> (<span className="hl-unclear">jaldi, achha sa</span>) with a{' '}
            <span className="hl-confirmed">WhatsApp order form</span>{' '}
            <span className="hl-unclear">before Diwali</span>. Actually we need{' '}
            <span className="hl-conflict">8 pages total</span>. Budget around Rs 60,000.{' '}
            <span className="hl-conflict">Unlimited revisions</span> and{' '}
            <span className="hl-conflict">payment after launch</span> please.&rdquo;
          </p>
        </div>

        <div
          className="flex flex-col justify-between rounded-xl border p-4"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <div>
            <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Why raw requests go wrong
            </p>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>• Conflicting page counts (4 vs 8) get guessed silently.</li>
              <li>• Vague phrases (&ldquo;jaldi&rdquo;, &ldquo;achha sa&rdquo;) mean different things to each side.</li>
              <li>• Risky payment &amp; revision clauses eat weeks of unpaid work.</li>
              <li>• Raw email &amp; phone leak if pasted directly into AI tools.</li>
            </ul>
          </div>
          <p className="mt-3 text-xs font-medium" style={{ color: 'var(--faint)' }}>
            Compare against the verified dossier on the other side.
          </p>
        </div>
      </div>
    </div>
  );
}

function AfterContent() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
        <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--ok)' }}>
          After review · Quote-verified dossier
        </span>
        <span className="font-mono-code tabular-nums rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: 'var(--vague-bg)', color: 'var(--vague)' }}>
          Readiness: 24/100 · Not ready
        </span>
      </div>

      {/* Equal-height 2x2 grid — zero vertical stagger between columns */}
      <div className="mt-4 grid flex-1 items-stretch gap-3.5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl border p-4 text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ok)' }}>
            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
            Confirmed · Exact quote match
          </div>
          <p className="mt-2 font-medium">WhatsApp order form for Crumb &amp; Co</p>
          <p className="mt-2 text-xs leading-[1.8]"><span className="hl-confirmed">&ldquo;WhatsApp order form&rdquo;</span></p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border p-4 text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--conf)' }}>
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--conf)' }}>
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
            Conflict held open · Never auto-resolved
          </div>
          <p className="mt-2 text-xs leading-[1.9]">
            <span className="hl-conflict">&ldquo;4-page site&rdquo;</span> vs. <span className="hl-conflict">&ldquo;8 pages total&rdquo;</span>
          </p>
          <p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>Added as #1 high-impact client question.</p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border p-4 text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
            Festival date suggested · Needs confirmation
          </div>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            &ldquo;before Diwali&rdquo; maps to <strong>Sat, 7 Nov 2026</strong>. Confirmation question drafted.
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border p-4 text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}>
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ok)' }}>
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            2 PII masked + 2 Terms Guard replies
          </div>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            Email &amp; phone masked before AI. Polite pushback ready for &ldquo;unlimited revisions&rdquo; and &ldquo;payment after launch&rdquo;.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Responsive Brass Proof Curtain:
 * - Mobile (< 640px): clean full-width segmented switcher (zero mid-word clipping, zero knob over text).
 * - Desktop (>= 640px): same-cell CSS Grid overlay (zero vertical clipping), GPU translate3d() divider
 *   with handle anchored cleanly in the top header band (never covers body text), full line/stage drag.
 */
export function ProofCurtain({ onTryExample }) {
  const [split, setSplit] = useState(50);
  const [mobileTab, setMobileTab] = useState('before');
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);
  const rectRef = useRef(null);
  const activePointerRef = useRef(null);

  function updateFromClientX(clientX) {
    const rect = rectRef.current;
    if (!rect || rect.width <= 0) return;
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    setSplit(Math.max(0, Math.min(100, pct)));
  }

  function handlePointerDown(e) {
    if (activePointerRef.current !== null) return;
    const stage = stageRef.current;
    if (!stage) return;
    activePointerRef.current = e.pointerId;
    rectRef.current = stage.getBoundingClientRect();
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
    if (e.key === 'ArrowLeft') { e.preventDefault(); setSplit((s) => Math.max(0, s - 6)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSplit((s) => Math.min(100, s + 6)); }
    else if (e.key === 'Home') { e.preventDefault(); setSplit(0); }
    else if (e.key === 'End') { e.preventDefault(); setSplit(100); }
  }

  return (
    <section className="mt-12" aria-labelledby="curtain-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            Before and after comparison
          </p>
          <h2 id="curtain-heading" className="font-display mt-1 text-3xl font-normal leading-tight sm:text-4xl">
            Compare the raw message against the verified brief.
          </h2>
        </div>

        {/* Desktop presets */}
        <div className="hidden items-center gap-2 text-xs sm:flex">
          <span className="font-mono-code tabular-nums mr-1 text-[11px]" style={{ color: 'var(--faint)' }}>
            {split}% raw · {100 - split}% verified
          </span>
          <button
            type="button"
            onClick={() => setSplit(100)}
            className="btn-tactile min-h-11 rounded-full border px-3.5 font-medium"
            style={{
              borderColor: split >= 85 ? 'var(--accent)' : 'var(--line)',
              backgroundColor: 'var(--paper)',
              color: split >= 85 ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Raw message
          </button>
          <button
            type="button"
            onClick={() => setSplit(0)}
            className="btn-tactile min-h-11 rounded-full border px-3.5 font-medium"
            style={{
              borderColor: split <= 15 ? 'var(--accent)' : 'var(--line)',
              backgroundColor: 'var(--paper)',
              color: split <= 15 ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Verified brief
          </button>
        </div>
      </div>

      {/* MOBILE (< 640px): clean full-width segmented switcher — ZERO clipping or overlap */}
      <div className="mt-4 sm:hidden">
        <div
          className="grid grid-cols-2 gap-1 rounded-xl border p-1"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--band)' }}
          role="tablist"
          aria-label="Compare raw message and verified brief"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'before'}
            onClick={() => setMobileTab('before')}
            className="btn-tactile min-h-11 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: mobileTab === 'before' ? 'var(--paper)' : 'transparent',
              color: mobileTab === 'before' ? 'var(--ink)' : 'var(--muted)',
            }}
          >
            Raw message
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'after'}
            onClick={() => setMobileTab('after')}
            className="btn-tactile min-h-11 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: mobileTab === 'after' ? 'var(--paper)' : 'transparent',
              color: mobileTab === 'after' ? 'var(--ink)' : 'var(--muted)',
            }}
          >
            Verified brief
          </button>
        </div>
        <div
          className="paper-card mt-3 rounded-2xl p-4"
          style={{ backgroundColor: mobileTab === 'before' ? 'var(--band)' : 'var(--paper)' }}
        >
          {mobileTab === 'before' ? <BeforeContent /> : <AfterContent />}
        </div>
      </div>

      {/* Screen-reader full transcript of the Before message for desktop */}
      <p className="sr-only">
        Raw client WhatsApp message before review: Hi! We run Crumb &amp; Co bakery in Pune (ananya@crumbco.in, +91 98220 44556). Please build a modern 4-page site quickly (jaldi, achha sa) with a WhatsApp order form before Diwali. Actually we need 8 pages total. Budget around Rs 60,000. Unlimited revisions and payment after launch please.
      </p>

      {/* DESKTOP (>= 640px): Dedicated top drag rail + same-cell CSS Grid overlay (ZERO clipping or text overlap) */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="paper-card relative mt-5 hidden select-none overflow-hidden rounded-2xl sm:block"
        style={{ touchAction: 'pan-y', cursor: dragging ? 'grabbing' : 'ew-resize' }}
      >
        {/* Dedicated text-free top drag rail above both Before/After headers — knob NEVER overlaps any text or clips */}
        <div
          className="relative flex h-12 items-center border-b"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-1/2 h-px -translate-y-1/2"
            style={{ backgroundColor: 'var(--line)' }}
          />
          {/* Draggable 40px brass knob clamped cleanly inside [26px, calc(100% - 26px)] so it never clips */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Drag to compare raw client message and verified BriefReady brief"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={split}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onKeyDown={handleKeyDown}
            className="pointer-events-auto absolute top-1/2 z-20 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 shadow-md"
            style={{
              left: `clamp(26px, ${split}%, calc(100% - 26px))`,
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

        {/* Same-cell grid comparison stage below the drag rail */}
        <div className="relative grid">
          <div className="col-start-1 row-start-1 p-6 sm:p-7" style={{ backgroundColor: 'var(--paper)' }}>
            <AfterContent />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none col-start-1 row-start-1 p-6 sm:p-7"
            style={{
              backgroundColor: 'var(--band)',
              clipPath: `inset(0 ${100 - split}% 0 0)`,
            }}
          >
            <BeforeContent />
          </div>

          {/* Pure GPU percentage translate3d vertical brass hairline */}
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{ transform: `translate3d(${split}%, 0, 0)` }}
          >
            <div className="h-full w-0.5 -translate-x-1/2" style={{ backgroundColor: 'var(--accent-hi)' }} />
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
