import { useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

/* The same message is printed on both sides in exactly the same place, so moving the bar develops the review over it. */
const LETTER = [
  ['Hi! We run Crumb & Co bakery in Pune ('],
  ['ananya@crumbco.in', 'pii'],
  [', '],
  ['+91 98220 44556', 'pii'],
  ['). Please build a '],
  ['modern', 'unclear'],
  [' '],
  ['4-page site', 'conflict'],
  [' quickly (jaldi, '],
  ['achha sa', 'unclear'],
  [') with a '],
  ['WhatsApp order form', 'confirmed'],
  [' '],
  ['before Diwali', 'unclear'],
  ['. Actually we need '],
  ['8 pages total', 'conflict'],
  ['. '],
  ['Budget around Rs 60,000', 'confirmed'],
  ['. Unlimited revisions and '],
  ['payment after launch', 'conflict'],
  [' please.'],
];

const DECISIONS = [
  { topic: 'Pages', guess: 'Four? Or eight. Pick one.', status: 'Conflict', kind: 'conflict', next: 'Ask which count to plan for' },
  { topic: 'Style', guess: 'Modern. You know, nice.', status: 'Unclear', kind: 'unclear', next: 'Ask for two sites they like' },
  { topic: 'Deadline', guess: 'Sometime before Diwali', status: 'Unclear', kind: 'unclear', next: 'Agree on a calendar date' },
  { topic: 'Orders', guess: 'Some kind of form', status: 'Confirmed', kind: 'confirmed', next: '“WhatsApp order form”' },
  { topic: 'Budget', guess: 'About 60, probably', status: 'Confirmed', kind: 'confirmed', next: '“Budget around Rs 60,000”' },
  { topic: 'Payment', guess: 'After launch, hopefully', status: 'Risky term', kind: 'conflict', next: 'Reply drafted: ask for an advance' },
];

const KIND_VAR = { conflict: 'var(--conf)', unclear: 'var(--vague)', confirmed: 'var(--ok)' };

function Outcomes({ reviewed, className = '' }) {
  return (
    <div className={`reading-table ${className}`}>
      <h3>{reviewed ? 'What the message settles' : 'What you would have to guess'}</h3>
      <dl>
        {DECISIONS.map((d) => (
          <div key={d.topic}>
            <dt>{d.topic}</dt>
            <dd>
              {reviewed ? (
                <>
                  <strong style={{ color: KIND_VAR[d.kind] }}>{d.status}</strong>
                  <span>{d.next}</span>
                </>
              ) : (
                <>
                  <span className="guess">{d.guess}</span>
                  <span aria-hidden="true">&nbsp;</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Sheet({ reviewed }) {
  return (
    <div className="reading" data-reviewed={reviewed}>
      <p className="font-display reading-letter">
        {LETTER.map(([t, kind], i) => (
          kind ? <span key={i} className={reviewed ? `dev-${kind}` : undefined}>{t}</span> : t
        ))}
      </p>
      <Outcomes reviewed={reviewed} className="max-[859px]:hidden" />
    </div>
  );
}

export function ProofCurtain({ onTryExample }) {
  const [split, setSplit] = useState(24);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);
  const pointerRef = useRef(null);

  const moveTo = (clientX) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect?.width) setSplit(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  const down = (e) => {
    if (pointerRef.current !== null || e.button > 0) return;
    pointerRef.current = e.pointerId;
    stageRef.current?.setPointerCapture?.(e.pointerId);
    setDragging(true);
    moveTo(e.clientX);
  };
  const move = (e) => { if (e.pointerId === pointerRef.current) moveTo(e.clientX); };
  const end = (e) => {
    if (e.pointerId !== pointerRef.current) return;
    pointerRef.current = null;
    setDragging(false);
  };

  const onKeyDown = (e) => {
    const next = { ArrowLeft: split - 5, ArrowRight: split + 5, Home: 0, End: 100 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setSplit(Math.max(0, Math.min(100, next)));
  };

  const pct = Math.round(split);

  return (
    <section className="mx-auto max-w-6xl px-3 py-20 sm:px-6 sm:py-28" aria-labelledby="curtain-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <h2 id="curtain-heading" className="font-display max-w-[17ch] text-4xl leading-[1.04] sm:text-[3.4rem]">
          Same message. Two ways to read it.
        </h2>
        <div className="flex gap-1" role="group" aria-label="Choose a reading">
          <button type="button" className="reading-tab" aria-pressed={pct >= 85} onClick={() => setSplit(100)}>As it arrived</button>
          <button type="button" className="reading-tab" aria-pressed={pct <= 15} onClick={() => setSplit(0)}>After review</button>
        </div>
      </div>

      <div
        ref={stageRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className="reading-stage"
        data-dragging={dragging}
      >
        <div className="reading-layer"><Sheet reviewed /></div>
        <div className="reading-layer reading-raw" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <Sheet reviewed={false} />
        </div>
        <div className="reading-bar" style={{ left: `${split}%` }}>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Compare the message as it arrived with the review"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-valuetext={`${pct}% as it arrived, ${100 - pct}% after review`}
            onKeyDown={onKeyDown}
            className="reading-knob"
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Narrow screens: the list sits below and switches with the bar, so nothing cuts through it. */}
      <Outcomes reviewed={split < 50} className="reading-below min-[860px]:hidden" />

      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onTryExample} className="quiet-btn underline underline-offset-4">
          Put this message on the desk
        </button>
      </div>
    </section>
  );
}
