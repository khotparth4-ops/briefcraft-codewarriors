import { useEffect, useRef, useState } from 'react';
import { PenDesk, afterFirstView, loadPens, slideBrief } from '../lib/penDesk.js';
import { BriefPaper, LetterPaper } from './PenSheet.jsx';

const CHAPTERS = [
  { id: 'hide', title: 'First, their contact details disappear.', body: 'Phone numbers and emails are hidden before any AI reads the letter.' },
  { id: 'vague', title: 'Vague words get a question mark.', body: '“Modern” and “quickly” mean something different to everyone who reads them.' },
  { id: 'conflict', title: 'Two page counts. Only one can be right.', body: 'BriefCraft circles both and asks the client. It never picks one for you.' },
  { id: 'clear', title: 'What is clear gets a tick.', body: 'A point is confirmed only when the client’s own words say it.' },
  { id: 'brief', title: 'Then a clean brief, ready to send.', body: 'What is agreed, what is still open, and nothing made up.' },
];
const PEN_SHARE = 0.86; // how much of the scroll the pens get; the brief lands in the rest

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function PenStory({ onFocusComposer }) {
  const sectionRef = useRef(null); const stageRef = useRef(null); const sheetRef = useRef(null); const letterRef = useRef(null);
  const inkRef = useRef(null); const penRef = useRef(null); const briefRef = useRef(null); const sayRef = useRef(null);
  const [paper, setPaper] = useState(false);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const stage = stageRef.current; const sheet = sheetRef.current; const letter = letterRef.current; const brief = briefRef.current;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const desk = new PenDesk({ sheet, ink: inkRef.current, pen: penRef.current });
    let images = null; let u = 20; let p = 0; let goal = 0; let raf = 0; let last = 0; let gone = false; let size = '';

    function paint() {
      if (!desk.steps.length) return;
      const t = clamp((p - 0.015) / PEN_SHARE) * desk.total; desk.draw(t, images);
      const q = clamp((p - PEN_SHARE + 0.05) / 0.15); slideBrief(brief, q, u);
      let c = 0; ['vague', 'conflict', 'clear'].forEach((id, i) => { if (t >= desk.marks[id]) c = i + 1; }); if (q > 0.12) c = 4;
      setChapter(c);
    }

    function build() {
      const W = stage.clientWidth; const top = Math.max(0, (document.querySelector('header.no-print')?.offsetHeight || 0) - 14); const H = stage.clientHeight - top; const wide = W >= 860 || W > H * 1.5; size = `${W}x${Math.round(H / 90)}`;
      const S = wide ? Math.min(W * 0.46, (H - 64) * 0.79, 740) : Math.min(W - 14, (H - 222) * 0.79); u = S / 21; const Sh = 26.6 * u;
      const L = wide ? Math.max(W * 0.07, (W - S - Math.min(W * 0.3, 430) - 90) / 2) : (W - S) / 2; const T = top + (wide ? (H - Sh) / 2 : Math.min(204, H - Sh - 10));
      Object.assign(sheet.style, { left: `${L}px`, top: `${T}px`, width: `${S}px`, height: `${Sh}px` });
      Object.assign(letter.style, { fontSize: `${0.9 * u}px`, padding: `${2.1 * u}px ${5.9 * u}px 0 ${2.5 * u}px` });
      Object.assign(brief.style, { width: `${17 * u}px`, height: `${21.6 * u}px`, left: `${L + (wide ? 3.1 : 2.6) * u}px`, top: `${T + 2.9 * u}px`, fontSize: `${0.78 * u}px` });
      Object.assign(sayRef.current.style, wide ? { left: `${L + S + Math.max(60, W * 0.05)}px`, top: `${top + H * (H < 450 ? 0.48 : 0.57)}px`, width: `${Math.min(430, W - L - S - 90)}px` } : { left: '20px', right: '20px', top: `${top + 20}px`, width: 'auto' });
      const low = top + H - T + 7.5 * u; // on a phone only the ends of the pens show, clear of the brief
      desk.layout({ W, H: H + top, S, Sh, L, T, u, k: 0.95 * u, rest: wide ? { dark: [S + 2.4 * u, Sh * 0.44], red: [S + 6.6 * u, Sh * 0.475] } : { dark: [S * 0.36, low], red: [S * 0.6, low + 0.4 * u] } });
      const at = (id) => desk.boxes(letter.querySelector(`[data-m="${id}"]`));
      const one = (id) => at(id).sort((a, b) => b.w - a.w)[0];
      const a = one('four'); const b = one('eight'); const margin = S - 5.1 * u; const fs = 1.55 * u; const link = [a, b];
      const query = (box) => ({ write: ['?'], at: [margin + 0.4 * u, box.y - 0.36 * u], size: 1.45 * u });
      desk.plan([
        { chapter: 'hide' }, ...['mail', 'phone'].flatMap((id) => at(id).map((hide) => ({ hide, node: letter.querySelector(`[data-m="${id}"]`) }))),
        { chapter: 'vague' }, { under: one('modern') }, query(one('modern')), { under: one('quickly') }, query(one('quickly')),
        { chapter: 'conflict' }, { ring: a, pen: 'red' }, { ring: b, pen: 'red' }, { join: link, pen: 'red', out: S - 7.4 * u },
        { write: ['4', 'or', '8', '?'], gap: ['4'], at: () => Math.max(...link.pts.map((v) => v[0])) + 0.4 * u, y: (a.y + b.y + b.h) / 2 - 0.36 * fs, size: fs, pen: 'red' },
        { chapter: 'clear' }, { under: one('form') }, { tick: [0.85 * u, one('form').y + 0.4 * u] }, { under: one('budget') }, { tick: [0.85 * u, one('budget').y + 0.4 * u] },
      ]);
      paint();
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      p += (goal - p) * (1 - Math.exp(-dt * 7.5)); if (Math.abs(goal - p) < 2e-4) p = goal;
      paint(); raf = p === goal ? 0 : requestAnimationFrame(frame);
    }
    function aim() {
      if (!sectionRef.current) return; const r = sectionRef.current.getBoundingClientRect(); goal = clamp(-r.top / (r.height - window.innerHeight));
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    let timer; const watch = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (`${stage.clientWidth}x${Math.round(stage.clientHeight / 90)}` !== size) build(); }, 120); });
    Promise.all([afterFirstView().then(() => { if (!gone) setPaper(true); return loadPens(); }), document.fonts?.load('20px "Newsreader Variable"')]).then(([set]) => {
      if (gone) return;
      images = set; build();
      if (still) { p = PEN_SHARE - 0.05; paint(); setChapter(2); } else { window.addEventListener('scroll', aim, { passive: true }); aim(); }
      watch.observe(stage);
    });
    return () => { gone = true; clearTimeout(timer); watch.disconnect(); cancelAnimationFrame(raf); window.removeEventListener('scroll', aim); };
  }, []);

  const now = CHAPTERS[chapter];
  return (
    <section ref={sectionRef} id="desk-story" className="pd-story" aria-labelledby="pen-story-h">
      <div ref={stageRef} className="pd-stage">
        <h2 id="pen-story-h" className="sr-only">How BriefCraft reads a client’s letter</h2>
        <ol className="sr-only">{CHAPTERS.map((c) => <li key={c.id}>{`${c.title} ${c.body}`}</li>)}</ol>
        <div ref={sheetRef} className="pd-sheet" aria-hidden="true">
          {paper && <LetterPaper />}
          <div ref={letterRef} className="pd-letter">
            <p>Hi! We run Crumb &amp; Co bakery in Pune. Reach me at <span data-m="mail">ananya@crumbco.in</span> or <span data-m="phone">+91 98220 44556</span>.</p>
            <p>Please build a <span data-m="modern">modern</span> <span data-m="four" className="pd-room">4-page</span> site <span data-m="quickly">quickly</span>, with a <span data-m="form">WhatsApp order form</span>.</p>
            <p>Actually we need <span data-m="eight" className="pd-room">8 pages</span> total. Budget is <span data-m="budget">Rs 60,000</span>.</p>
            <p>Ananya</p>
          </div>
          <canvas ref={inkRef} className="pd-ink" />
        </div>
        <div aria-hidden="true">
          <BriefPaper paper={paper} innerRef={briefRef}>
            <h3>Crumb &amp; Co bakery website</h3>
            <h4>Confirmed</h4>
            <p>WhatsApp order form</p><p>Budget: Rs 60,000</p>
            <h4>To be confirmed</h4>
            <p>Page count: 4 or 8?</p><p>What “modern” looks like</p><p>An exact launch date</p>
            <h4>Ready to send</h4>
            <p>3 questions for Ananya</p>
          </BriefPaper>
        </div>
        <canvas ref={penRef} className="pd-pen" aria-hidden="true" />
        <div ref={sayRef} className="pd-say">
          <div key={now.id} className="pd-words" aria-hidden="true"><p className="font-display">{now.title}</p><p>{now.body}</p></div>
          {chapter === 4 && <button type="button" onClick={() => onFocusComposer?.()} className="brass-btn btn-tactile">Paste a request</button>}
        </div>
      </div>
    </section>
  );
}
