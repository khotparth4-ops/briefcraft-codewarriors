import { useEffect, useMemo, useRef, useState } from 'react';
import { scanPreflight } from '../lib/preflightRadar.js';
import { ThreadLayer } from './ThreadLayer.jsx';

const STEPS = [
  { short: 'Mask', title: 'Hide contact details', kinds: ['pii'], hold: 1100 },
  { short: 'Read', title: 'Read the message', kinds: [], hold: 1300 },
  { short: 'Match', title: 'Match claims to their exact words', kinds: ['confirmed'], hold: 1200 },
  { short: 'Check', title: 'Look for traps', kinds: ['conflict', 'risk', 'date', 'unclear'], hold: 2100 },
  { short: 'Brief', title: 'Write the brief', kinds: [], hold: 1500 },
];

const KIND_STEP = { pii: 0, confirmed: 2, conflict: 3, risk: 3, date: 3, unclear: 3 };
const KIND_RANK = { pii: 6, conflict: 5, risk: 4, unclear: 3, confirmed: 2, date: 1 };
const THREAD = {
  pii: 'var(--thread-pii)',
  confirmed: '#93d79d',
  conflict: 'var(--thread-conflict)',
  risk: 'var(--thread-risk)',
  date: 'var(--thread-date)',
  unclear: 'var(--thread-vague)',
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Every mark comes from the real scan or the real result, never from a canned demo. */
function collectMarks(text, result) {
  const all = scanPreflight(text).marks.filter((m) => m.kind === 'pii');
  const add = (spans, kind) => {
    for (const s of spans || []) if (s.start >= 0 && s.end > s.start && s.end <= text.length) all.push({ start: s.start, end: s.end, kind });
  };
  for (const c of result?.analysis?.contradictions || []) add([...(c.spansA || []), ...(c.spansB || [])], 'conflict');
  for (const r of result?.riskFlags || []) add(r.spans, 'risk');
  for (const d of result?.dateHints || []) add(d.spans, 'date');
  for (const r of result?.analysis?.requirements || []) {
    if (r.status === 'confirmed' || r.status === 'unclear') for (const ev of r.evidence || []) add(ev.spans, r.status);
  }
  const kept = [];
  for (const m of all.sort((a, b) => KIND_RANK[b.kind] - KIND_RANK[a.kind] || a.start - b.start)) {
    if (!kept.some((k) => m.start < k.end && m.end > k.start)) kept.push(m);
  }
  return kept.sort((a, b) => a.start - b.start);
}

function outcomes(text, result, marks) {
  const reqs = result?.analysis?.requirements || [];
  const count = (s) => reqs.filter((r) => r.status === s).length;
  const hidden = marks.filter((m) => m.kind === 'pii').length;
  const traps = [
    [result?.analysis?.contradictions?.length, 'conflict'],
    [result?.riskFlags?.length, '', 'risky'],
    [count('unclear'), '', 'vague'],
    [result?.dateHints?.length, 'date'],
  ].filter(([n]) => n > 0).map(([n, w, short]) => (short ? `${n} ${short}` : plural(n, w)));
  return [
    hidden ? `${plural(hidden, 'detail')} hidden${result && result.mode !== 'quick_check' ? ' from the AI' : ''}` : 'None in this message',
    `${text.length.toLocaleString()} characters read`,
    result?.mode === 'quick_check' ? 'Basic check only, so nothing is confirmed' : `${plural(count('confirmed'), 'point')} confirmed by a quote`,
    traps.length ? traps.join(', ') : 'None found',
    `Score ${result?.readiness?.score ?? 0} of 100, ${plural(result?.questions?.length || 0, 'question')} to send`,
  ];
}

/**
 * The review, step by step, on the client's own letter.
 * Steps 1 and 2 run while the server works. Step 2 waits for the real result; the rest replays what it found.
 */
export function ReviewingModal({ text, result, onDone, onCancel }) {
  const [step, setStep] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const hostRef = useRef(null);
  const sheetRef = useRef(null);
  const scrollRef = useRef(null);
  const buttonRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const marks = useMemo(() => collectMarks(text, result), [text, result]);
  const found = useMemo(() => outcomes(text, result, marks), [text, result, marks]);
  const waiting = step === 1 && !result;

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = 'hidden';
    const started = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => {
      clearInterval(id);
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (step === 1 && !result) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => {
      if (step < STEPS.length - 1) setStep(step + 1);
      else onDoneRef.current();
    }, reduced ? 500 : STEPS[step].hold);
    return () => clearTimeout(id);
  }, [step, result]);

  // Long messages: bring the first phrase of this step into view.
  useEffect(() => {
    const box = scrollRef.current;
    const mark = box?.querySelector('mark[data-now="true"]');
    if (!mark) return;
    const top = mark.offsetTop - box.clientHeight / 3;
    if (box.scrollHeight > box.clientHeight) box.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, [step]);

  function measure(host) {
    const sheet = sheetRef.current?.getBoundingClientRect();
    const view = scrollRef.current?.getBoundingClientRect();
    const pin = hostRef.current?.querySelector('[data-step-pin="now"]')?.getBoundingClientRect();
    if (!sheet || !view || !pin || host.width < 900) return [];
    const edge = Math.round(sheet.right - host.left);
    const px = Math.round(pin.left + pin.width / 2 - host.left);
    const py = Math.round(pin.top + pin.height / 2 - host.top);
    const out = [];
    const crossed = new Set();
    for (const m of scrollRef.current.querySelectorAll('mark[data-now="true"]')) {
      const { kind } = m.dataset;
      const rects = m.getClientRects();
      const r = rects[rects.length - 1];
      if (!r || r.bottom < view.top || r.bottom > view.bottom + 4) continue;
      const y = Math.round(r.bottom - host.top);
      out.push({ id: `r-${step}-${kind}-${y}-${Math.round(r.left)}`, d: `M${Math.round(r.right - host.left)} ${y}H${edge}`, color: THREAD[kind], faint: true });
      if (crossed.has(`${kind}${y}`)) continue;
      crossed.add(`${kind}${y}`);
      const mid = (px - edge) * 0.55;
      out.push({ id: `w-${step}-${kind}-${y}`, d: `M${edge} ${y}C${edge + mid} ${y} ${px - mid} ${py} ${px} ${py}`, color: THREAD[kind], pins: [[edge, y]] });
    }
    return out;
  }

  const letter = [];
  let at = 0;
  marks.forEach((m) => {
    if (m.start > at) letter.push(text.slice(at, m.start));
    const its = KIND_STEP[m.kind];
    letter.push(
      <mark key={m.start} data-kind={m.kind} data-on={step >= its} data-now={step === its} className={`rv-mark rv-${m.kind}`}>
        {text.slice(m.start, m.end)}
      </mark>,
    );
    at = m.end;
  });
  letter.push(text.slice(at));

  const leave = result ? onDone : onCancel;

  return (
    <div
      className="reviewing on-walnut"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reviewing-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') leave();
        if (e.key === 'Tab') { e.preventDefault(); buttonRef.current?.focus(); }
      }}
    >
      <div className="rv-inner">
        <h2 id="reviewing-title" className="font-display">Reviewing the request</h2>

        <div ref={hostRef} className="rv-grid">
          <div ref={sheetRef} className="letter-sheet rv-letter" aria-hidden="true">
            <div ref={scrollRef} className="rv-scroll font-display">{letter}</div>
            {step === 1 && <span className="rv-rule" />}
            <div className="rv-brief" data-up={step === 4}>
              <p className="font-display">{result?.brief?.title || 'Project brief'}</p>
              <dl>
                <div><dt>Ready to build</dt><dd>{result?.readiness?.score ?? 0} of 100</dd></div>
                <div><dt>Questions to send</dt><dd>{result?.questions?.length || 0}</dd></div>
              </dl>
            </div>
          </div>

          <ol className="rv-steps">
            {STEPS.map((s, i) => (
              <li key={s.short} data-state={i < step ? 'done' : i === step ? 'now' : 'next'} aria-current={i === step ? 'step' : undefined}>
                <span className="rv-pin" data-step-pin={i === step ? 'now' : undefined} aria-hidden="true" />
                <div>
                  <p>{s.title}</p>
                  <p className="rv-found">{i > step ? '\u00a0' : i === 1 && waiting ? `Reading${seconds > 2 ? `, ${seconds} seconds so far` : ''}` : found[i]}</p>
                </div>
              </li>
            ))}
          </ol>

          <ThreadLayer hostRef={hostRef} measure={measure} version={`${step}|${Boolean(result)}`} />
        </div>

        <div className="rv-foot">
          <div className="ruler rv-ruler" aria-hidden="true">
            {STEPS.map((s, i) => <span key={s.short} data-now={i === step}>{s.short}</span>)}
            <span className="ruler-track">
              <span className="ruler-cursor" style={{ transform: `translateX(${(step + (waiting ? 0.6 : 0.95)) * 20}%)` }} />
            </span>
          </div>
          <button ref={buttonRef} type="button" onClick={leave} className="wood-link">
            {result ? 'Skip to the result' : 'Cancel'}
          </button>
        </div>
        <p role="status" className="sr-only">{`${STEPS[step].title}. ${waiting ? 'Reading.' : found[step]}`}</p>
      </div>
    </div>
  );
}
