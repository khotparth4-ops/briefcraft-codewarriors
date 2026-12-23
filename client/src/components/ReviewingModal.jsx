import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { scanPreflight } from '../lib/preflightRadar.js';
import { PenDesk, loadPens, slideBrief } from '../lib/penDesk.js';
import { BriefPaper, LetterPaper } from './PenSheet.jsx';

const STEPS = [
  { id: 'mask', short: 'Mask', title: 'Hide contact details' },
  { id: 'read', short: 'Read', title: 'Read the message' },
  { id: 'match', short: 'Match', title: 'Match claims to their exact words' },
  { id: 'check', short: 'Check', title: 'Look for traps' },
  { id: 'brief', short: 'Brief', title: 'Write the brief' },
];

// The pen shows the points that matter most, so a long letter never means a long wait.
const LIMIT = { pii: 3, confirmed: 3, conflict: 1, risk: 2, unclear: 2, date: 1 };
const PEN_SECONDS = [6.5, 8.5]; // the pens' whole performance, however much there is to mark
const LAND = 1.25; const REST = 1.15; // seconds: the brief slides in, then lies still long enough to read

const KIND_RANK = { pii: 6, conflict: 5, risk: 4, unclear: 3, confirmed: 2, date: 1 };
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

/** What the pen will mark, in reading order: at most a few of each kind. */
function choose(marks, conflicts) {
  const left = { ...LIMIT }; const out = marks.filter((m) => m.kind !== 'conflict' && left[m.kind]-- > 0);
  const c = conflicts?.[0]; const a = c?.spansA?.[0]; const b = c?.spansB?.[0];
  if (a && b) out.push({ ...a, kind: 'conflict', side: 'a' }, { ...b, kind: 'conflict', side: 'b' });
  return out.sort((x, y) => x.start - y.start);
}

/** A long message is shown as the lines around its marks, with an ellipsis wherever something is left out. */
function excerpt(text, marks, room) {
  if (text.length <= room) return [[0, text.length]];
  const pad = Math.max(40, Math.floor(room / (2 * Math.max(3, marks.length + 1)))); const word = (i, d) => { let k = i; while (k > 0 && k < text.length && !/\s/.test(text[k - 1])) k += d; return Math.min(text.length, Math.max(0, k)); };
  const wins = [[0, word(pad * 2, 1)], ...marks.map((m) => [word(Math.max(0, m.start - pad), -1), word(Math.min(text.length, m.end + pad), 1)])].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const w of wins) { const l = out[out.length - 1]; if (l && w[0] <= l[1] + 24) l[1] = Math.max(l[1], w[1]); else out.push([...w]); }
  return out;
}

/** The two numbers in a conflict, if they are short enough for a note in the margin. */
function numbers(text, marks) {
  const n = ['a', 'b'].map((side) => { const m = marks.find((x) => x.side === side); return m && text.slice(m.start, m.end).match(/\d+/)?.[0]; });
  return n.every((x) => x && x.length <= 3) ? [...n[0], 'or', ...n[1], '?'] : ['?'];
}

/**
 * The review, done by hand on the client's own letter.
 * The pens hide contacts and read while the server works; once the result is in, they mark what it really found.
 */
export function ReviewingModal({ text, result, onDone, onCancel }) {
  const [step, setStep] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [room] = useState(() => (window.innerWidth < 1000 ? 330 : 620));
  const stageRef = useRef(null); const sheetRef = useRef(null); const letterRef = useRef(null); const inkRef = useRef(null); const penRef = useRef(null);
  const briefRef = useRef(null); const buttonRef = useRef(null); const cursorRef = useRef(null);
  const live = useRef({ t: 0, brief: 0 });
  const onDoneRef = useRef(onDone); onDoneRef.current = onDone;
  const resultRef = useRef(result); resultRef.current = result;

  // The browser's own scan picks the lines to show, so the letter does not change when the result arrives.
  const windows = useMemo(() => { const seen = scanPreflight(text).marks.map((m) => ({ ...m, kind: m.kind === 'vague' ? 'unclear' : m.kind })); return excerpt(text, [...choose(seen, null), ...seen.filter((m) => m.kind === 'conflict').slice(0, 2)], room); }, [text, room]);
  const found = useMemo(() => outcomes(text, result, collectMarks(text, result)), [text, result]);
  const marks = useMemo(() => {
    const shown = (m) => windows.some(([a, b]) => m.start >= a && m.end <= b);
    if (!result) { // the scan's own guesses hold their place in the text, so no line moves when the result lands
      const guess = scanPreflight(text).marks.map((m) => ({ ...m, kind: m.kind === 'vague' ? 'unclear' : m.kind })).filter(shown);
      return [...choose(guess, null), ...guess.filter((m) => m.kind === 'conflict').slice(0, 2)].sort((a, b) => a.start - b.start);
    }
    const all = collectMarks(text, result);
    return choose(all.filter(shown), (result?.analysis?.contradictions || []).filter((c) => c.spansA?.[0] && c.spansB?.[0] && shown(c.spansA[0]) && shown(c.spansB[0])));
  }, [text, result, windows]);

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = 'hidden';
    const started = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => { clearInterval(id); document.documentElement.style.overflow = ''; };
  }, []);

  // Everything that moves lives in this effect. It is set up again when the result arrives, and carries on from the same moment.
  useLayoutEffect(() => {
    const stage = stageRef.current; const sheet = sheetRef.current; const letter = letterRef.current; const brief = briefRef.current; const now = live.current;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const desk = new PenDesk({ sheet, ink: inkRef.current, pen: penRef.current, rot: -0.9 });
    let raf = 0; let last = 0; let images = null; let u = 20; let gone = false; let beat = 0; let steps = []; let pace = 600;

    function build() {
      const home = stage.getBoundingClientRect(); const slot = sheet.parentElement.getBoundingClientRect(); const W = window.innerWidth; const H = window.innerHeight; const S = slot.width; const Sh = slot.height;
      u = Math.min(25, Math.max(17, S / 24)); let font = Math.min(24, Math.max(18, u * 1.02));
      const fit = () => Object.assign(letter.style, { fontSize: `${font}px`, padding: `${1.5 * u}px ${5.3 * u}px 0 ${2.1 * u}px` });
      const all = document.createRange(); all.selectNodeContents(letter); const tall = () => all.getBoundingClientRect().height + 2.4 * u;
      fit(); while (font > 14 && tall() > Sh) { font -= 0.5; fit(); }
      const k = font / 0.95; const L = slot.left; const T = slot.top;
      const wide = W >= 1000; const foot = buttonRef.current.getBoundingClientRect().bottom; const low = Math.max(foot + 9 * u, H - 1.6 * u) - T;
      desk.layout({ W, H, S, Sh, L, T, u, k, rest: wide ? { dark: [S + 300, Sh * 0.99], red: [S + 300 + 3.7 * u, Sh * 1.01] } : { dark: [S * 0.06, low], red: [S * 0.36, low + 0.4 * u] } });
      const bw = Math.min(17, (Sh / u) * 0.78, (S / u) * 0.86); Object.assign(brief.style, { width: `${bw * u}px`, height: `${Math.min(bw * 1.27, Sh / u - 1) * u}px`, left: `${L - home.left + S - (bw + 0.6) * u}px`, top: `${T - home.top + 1.1 * u}px`, fontSize: `${Math.max(13, 0.046 * bw * u)}px` });
      const boxes = (m) => { const n = letter.querySelector(`[data-at="${m.start}"]`); return n ? desk.boxes(n) : []; };
      const main = (m) => boxes(m).sort((a, b) => b.w - a.w)[0]; const of = (kind) => marks.filter((m) => m.kind === kind && (kind === 'pii' || resultRef.current) && main(m));
      const range = document.createRange(); range.selectNodeContents(letter); const rows = [];
      for (const r of desk.boxes(range)) { const l = rows[rows.length - 1]; if (l && Math.abs(l.y - r.y) < r.h * 0.5) { l.w = Math.max(l.w, r.x + r.w - l.x); } else rows.push({ ...r }); }
      const lines = rows.filter((r) => r.w > 2 * k).slice(0, 4); const path = lines.flatMap((r) => [0, 0.34, 0.67, 1].map((q) => [r.x + r.w * q, r.y + r.h * 0.95])); path.push(path[0]);
      const margin = S - 4.9 * u; const used = []; const query = (b, pen) => { let y = b.y - 0.34 * k; while (used.some((v) => Math.abs(v - y) < 1.2 * k)) y += 0.5 * k; used.push(y); return { write: ['?'], at: [margin + 0.6 * u, y], size: 1.35 * k, pen }; };
      const pair = ['a', 'b'].map((side) => marks.find((m) => m.side === side)).map((m) => m && main(m)); const conflict = pair[0] && pair[1] ? pair : null;
      if (conflict) used.push((conflict[0].y + conflict[1].y) / 2 - 0.3 * k);
      const fs = 1.4 * k;
      desk.plan([
        { chapter: 'mask' }, ...of('pii').flatMap((m) => boxes(m).map((hide, i, all) => ({ hide, node: i === all.length - 1 ? letter.querySelector(`[data-at="${m.start}"]`) : null }))), ...(of('pii').length ? [] : [{ wait: 6 }]),
        { chapter: 'read' }, { read: path, pace: 15 + lines.length * 9 },
        { chapter: 'match' }, ...of('confirmed').flatMap((m) => [{ under: main(m) }, { tick: [0.75 * u, main(m).y + 0.35 * k] }]), { wait: of('confirmed').length ? 4 : 22 },
        { chapter: 'check' },
        ...of('unclear').flatMap((m) => [{ under: main(m) }, query(main(m), 'dark')]), ...of('date').flatMap((m) => [{ under: main(m) }, query(main(m), 'dark')]),
        ...(conflict ? [{ ring: conflict[0], pen: 'red' }, { ring: conflict[1], pen: 'red' }, { join: conflict, pen: 'red', out: Math.min(margin - 1.3 * k, Math.max(...lines.map((r) => r.x + r.w)) - 0.6 * k) },
          { write: numbers(text, marks), at: [margin + 0.15 * u], y: (conflict[0].y + conflict[1].y + conflict[1].h) / 2 - 0.72 * fs, size: fs, pen: 'red' }] : []),
        ...of('risk').flatMap((m) => boxes(m).map((under) => ({ under, pen: 'red' }))), { wait: 12 },
      ]);
      pace = desk.total / Math.min(PEN_SECONDS[1], Math.max(PEN_SECONDS[0], desk.total / u / 34));
      steps = [desk.marks.mask, desk.marks.read, desk.marks.match, desk.marks.check, desk.total - 17 * u * 0.62];
    }

    function paint() {
      desk.draw(now.t, images); slideBrief(brief, now.brief / LAND, u);
      let s = 0; steps.forEach((at, i) => { if (now.t >= at) s = i; }); if (s > 1 && !resultRef.current) s = 1;
      setStep(s);
      const span = (steps[s + 1] ?? desk.total) - steps[s]; const inside = s === 4 ? Math.min(1, now.brief / (LAND + REST * 0.6)) : Math.min(0.98, (now.t - steps[s]) / span);
      if (cursorRef.current) cursorRef.current.style.transform = `translateX(${(s + inside) * 20}%)`;
    }

    function frame(time) {
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016); last = time;
      if (reduced) { // no movement: each step's marks simply appear
        beat += dt; if (beat > 0.6) { beat = 0; const n = steps.findIndex((at) => at > now.t + 0.01); if (n > 1 && !resultRef.current) now.t = steps[1]; else if (n >= 0) now.t = steps[n]; else { now.t = desk.total; now.brief = LAND + REST + 1; } }
      } else {
        now.t += dt * pace;
        if (!resultRef.current && now.t > steps[2] - 1) now.t = steps[1] + 17 * u * 0.5; // still waiting: read it again
        if (now.t > steps[4]) now.brief += dt;
      }
      paint();
      if (now.brief > LAND + REST) { onDoneRef.current(); return; }
      raf = requestAnimationFrame(frame);
    }

    let timer; let first = true; const watch = new ResizeObserver(() => { if (first) { first = false; return; } clearTimeout(timer); timer = setTimeout(() => { build(); paint(); }, 120); });
    build(); paint();
    const ready = Promise.all([loadPens().then((set) => { images = set; }), document.fonts?.load('20px "Newsreader Variable"')]);
    // On a slow connection the ink starts without waiting for the pictures of the pens.
    Promise.race([ready, new Promise((go) => { setTimeout(go, 1500); })]).catch(() => {}).then(() => { if (gone) return; build(); watch.observe(stage); last = performance.now(); raf = requestAnimationFrame(frame); });
    return () => { gone = true; cancelAnimationFrame(raf); clearTimeout(timer); watch.disconnect(); };
  }, [marks, text]);

  const waiting = step === 1 && !result;
  const leave = result ? onDone : onCancel;
  const letterText = windows.flatMap(([from, to], w) => {
    const out = []; let at = from;
    if (w > 0) out.push(<span key={`gap${w}`} className="pd-gap">{' … '}</span>);
    for (const m of marks) { if (m.start < at || m.end > to) continue; out.push(text.slice(at, m.start), <span key={m.start} data-at={m.start} className={m.kind === 'conflict' ? 'pd-keep' : undefined}>{text.slice(m.start, m.end)}</span>); at = m.end; }
    out.push(text.slice(at, to));
    return out;
  });
  if (windows[windows.length - 1][1] < text.length) letterText.push(<span key="end" className="pd-gap">{' …'}</span>);
  const confirmed = (result?.analysis?.requirements || []).filter((r) => r.status === 'confirmed').slice(0, 3); const open = (result?.questions || []).slice(0, confirmed.length ? 2 : 3);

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
      <div ref={stageRef} className="rv-inner">
        <h2 id="reviewing-title" className="font-display">Reviewing the request</h2>

        <div className="rv-grid">
          <div className="rv-slot" aria-hidden="true">
            <div ref={sheetRef} className="pd-sheet rv-sheet">
              <LetterPaper />
              <div ref={letterRef} className="pd-letter rv-text">{letterText}</div>
              <canvas ref={inkRef} className="pd-ink" />
            </div>
          </div>

          <ol className="rv-steps">
            {STEPS.map((s, i) => (
              <li key={s.id} data-state={i < step ? 'done' : i === step ? 'now' : 'next'} aria-current={i === step ? 'step' : undefined}>
                <span className="rv-pin" aria-hidden="true" />
                <div>
                  <p>{s.title}</p>
                  <p className="rv-found">{i > step ? '\u00a0' : i === 1 && waiting ? `Reading${seconds > 2 ? `, ${seconds} seconds so far` : ''}` : found[i]}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rv-foot">
          <div className="ruler rv-ruler" aria-hidden="true">
            {STEPS.map((s, i) => <span key={s.id} data-now={i === step}>{s.short}</span>)}
            <span className="ruler-track"><span ref={cursorRef} className="ruler-cursor" /></span>
          </div>
          <button ref={buttonRef} type="button" onClick={leave} className="wood-link">
            {result ? 'Skip to the result' : 'Cancel'}
          </button>
        </div>

        <div aria-hidden="true">
          <BriefPaper innerRef={briefRef}>
            <h3>{result?.brief?.title || 'Project brief'}</h3>
            {confirmed.length > 0 && <><h4>Confirmed</h4>{confirmed.map((r) => <p key={r.id}>{r.title}</p>)}</>}
            <h4>Ask the client</h4>
            {open.map((q) => <p key={q.id} className="pd-clip">{q.text}</p>)}
            <h4>{`Ready to build: ${result?.readiness?.score ?? 0} of 100`}</h4>
          </BriefPaper>
        </div>
        <p role="status" className="sr-only">{`${STEPS[step].title}. ${waiting ? 'Reading.' : found[step]}`}</p>
      </div>
      <canvas ref={penRef} className="pd-pen rv-pens" aria-hidden="true" />
    </div>
  );
}
