import { useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Mail, Mic, MicOff, Upload } from 'lucide-react';
import { SAMPLE_REQUESTS, CANONICAL_BAKERY_SAMPLE } from '../lib/examples.js';
import { scanPreflight } from '../lib/preflightRadar.js';
import { ThreadLayer } from './ThreadLayer.jsx';

const LENS_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'web_dev', label: 'Web & app' },
  { id: 'creator', label: 'Creator' },
  { id: 'video_editor', label: 'Video' },
  { id: 'designer', label: 'Brand' },
  { id: 'vendor', label: 'Shop order' },
];

const SAMPLE_NAMES = {
  'ex-web': 'Bakery website',
  'ex-creator': 'Creator sponsorship',
  'ex-design': 'Logo and pitch deck',
  'ex-shop': 'Tailor order',
};

const quoteList = (items, max = 5) => {
  const shown = items.slice(0, max).map((w) => `“${w}”`).join(', ');
  return items.length > max ? `${shown} and ${items.length - max} more` : shown;
};

/** One margin note per kind of trap, in the order they tend to appear in a message, so threads rarely cross. */
function buildNotes(radar) {
  return [
    {
      kind: 'pii',
      title: 'Contact details to hide',
      empty: 'Emails, phone numbers, UPI IDs',
      count: radar.piiCount,
      found: radar.piiCount === 1 ? '1 personal detail' : `${radar.piiCount} personal details`,
      action: 'Masked before any AI reads this.',
    },
    {
      kind: 'vague',
      title: 'Words that could mean anything',
      empty: 'Modern, quickly, achha sa',
      count: radar.vague.length,
      found: quoteList(radar.vague),
      action: 'Ask for an example or an exact date.',
    },
    {
      kind: 'conflict',
      title: 'Numbers that disagree',
      empty: 'Two page counts, two budgets',
      count: radar.conflicts.length,
      found: radar.conflicts.map((c) => c.split(' vs ').map((x) => `“${x}”`).join(' or ')).join(', '),
      action: 'Ask which one to plan for.',
    },
    {
      kind: 'date',
      title: 'Dates without a date',
      empty: 'Before Diwali, by month end',
      count: radar.dates.length,
      found: quoteList(radar.dates),
      action: 'Agree on a calendar day.',
    },
    {
      kind: 'risk',
      title: 'Terms that cost you',
      empty: 'Unlimited revisions, payment after launch',
      count: radar.risks.length,
      found: quoteList(radar.risks, 3),
      action: 'The review drafts a polite reply.',
    },
  ];
}

const KIND_COLOR = {
  conflict: 'var(--conf)',
  vague: 'var(--vague)',
  date: 'var(--accent)',
  risk: 'var(--miss)',
  pii: 'var(--muted)',
};

function MarkedText({ text, marks }) {
  const out = [];
  let at = 0;
  const seen = {};
  marks.forEach((m, i) => {
    if (m.start > at) out.push(text.slice(at, m.start));
    const word = text.slice(m.start, m.end);
    const base = `${m.kind}-${word}`;
    seen[base] = (seen[base] || 0) + 1;
    out.push(
      <mark key={`${base}-${seen[base]}`} data-kind={m.kind} className={`ink-mark ink-${m.kind}`} style={{ '--i': i }}>
        {word}
      </mark>,
    );
    at = m.end;
  });
  out.push(text.slice(at));
  // A trailing newline needs a character after it, or the copy is one line shorter than the textarea.
  out.push('\u200b');
  return out;
}

export function LetterDesk({
  textareaRef,
  text,
  setText,
  domain,
  setDomain,
  onSubmit,
  isSubmitting,
  error,
  listening,
  onVoiceToggle,
  onFileChange,
  onEmailOpen,
  uploadStatus,
  uploadError,
}) {
  const [focused, setFocused] = useState(false);
  const [hot, setHot] = useState(null);
  const hostRef = useRef(null);
  const sheetRef = useRef(null);
  const scrollRef = useRef(null);
  const fileRef = useRef(null);
  const lensRefs = useRef([]);

  // Before anything is typed, the desk shows a worked example instead of an empty box.
  const example = text === '' && !focused;
  const shown = example ? CANONICAL_BAKERY_SAMPLE : text;
  const radar = useMemo(() => scanPreflight(shown), [shown]);
  const notes = useMemo(() => buildNotes(radar), [radar]);

  const trimmedLen = text.trim().length;
  const tooShort = trimmedLen > 0 && trimmedLen < 20;
  const tooLong = text.length > 20000;
  const canSubmit = !isSubmitting && (example || (trimmedLen >= 20 && !tooLong));

  // Paste straight from the clipboard where the browser allows it; otherwise just open the letter for typing.
  const startOwn = async () => {
    textareaRef.current?.focus({ preventScroll: true });
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) setText(clip.slice(0, 20000));
    } catch { /* not allowed here: the letter is focused and ready for a normal paste */ }
  };

  const submit = () => {
    if (!canSubmit) return;
    if (example) onSubmit(CANONICAL_BAKERY_SAMPLE, 'web_dev');
    else onSubmit(text, domain);
  };

  function handleLensKeyDown(e, index) {
    const last = LENS_OPTIONS.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowDown: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setDomain(LENS_OPTIONS[next].id);
    lensRefs.current[next]?.focus();
  }

  function measure(host) {
    const sheet = sheetRef.current?.getBoundingClientRect();
    const view = scrollRef.current?.getBoundingClientRect();
    if (!sheet || !view || host.width < 900) return [];
    const edge = Math.round(sheet.right - host.left);
    const threads = [];
    const crossed = new Set();
    for (const mark of scrollRef.current.querySelectorAll('mark[data-kind]')) {
      const { kind } = mark.dataset;
      const pin = hostRef.current.querySelector(`[data-pin="${kind}"]`)?.getBoundingClientRect();
      const rects = mark.getClientRects();
      const r = rects[rects.length - 1];
      if (!pin || !r || r.bottom < view.top + 4 || r.bottom > view.bottom + 6) continue;
      const y = Math.round(r.bottom - host.top) + 1;
      const x = Math.round(r.right - host.left);
      const dim = Boolean(hot && hot !== kind);
      threads.push({ id: `rule-${kind}-${mark.textContent}-${y}`, d: `M${x} ${y}H${edge}`, color: KIND_COLOR[kind], faint: true, dim });
      const key = `${kind}-${y}`;
      if (crossed.has(key)) continue;
      crossed.add(key);
      const px = Math.round(pin.left + pin.width / 2 - host.left);
      const py = Math.round(pin.top + pin.height / 2 - host.top);
      const mid = (px - edge) * 0.55;
      threads.push({
        id: `wood-${key}`,
        d: `M${edge} ${y}C${edge + mid} ${y} ${px - mid} ${py} ${px} ${py}`,
        color: `var(--thread-${kind})`,
        pins: [[edge, y]],
        dim,
      });
    }
    return threads;
  }

  const message = error
    || (tooShort && `Add a little more: at least 20 characters (${trimmedLen} so far).`)
    || (tooLong && 'That is over the 20,000-character limit.')
    || uploadError
    || uploadStatus;
  const messageColor = error || tooLong || uploadError ? 'var(--conf)' : tooShort ? 'var(--vague)' : 'var(--ok)';

  return (
    <section aria-label="Paste a client request" className="walnut-desk">
      <div ref={hostRef} className="desk-grid mx-auto max-w-6xl px-3 sm:px-6">
        <div ref={sheetRef} className="letter-sheet">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-1.5 sm:px-7" style={{ borderColor: 'var(--line)' }}>
            <div className="-ml-2 flex flex-wrap items-center" role="radiogroup" aria-label="Project type">
              {LENS_OPTIONS.map((opt, idx) => {
                const selected = (example ? 'web_dev' : domain) === opt.id;
                return (
                  <button
                    key={opt.id}
                    ref={(el) => { lensRefs.current[idx] = el; }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => { setDomain(opt.id); textareaRef.current?.focus({ preventScroll: true }); }}
                    onKeyDown={(e) => handleLensKeyDown(e, idx)}
                    className="lens-tab"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {example ? (
              <button type="button" onClick={startOwn} className="paste-btn btn-tactile">
                <ClipboardPaste className="size-4" aria-hidden="true" />
                Paste your own
              </button>
            ) : (
              <span className="text-[13px] tabular-nums" style={{ color: tooLong ? 'var(--conf)' : 'var(--faint)' }}>
                {`${text.length.toLocaleString()} of 20,000`}
              </span>
            )}
          </div>

          <label htmlFor="client-request-input" className="sr-only">Client project request</label>
          <div ref={scrollRef} className="letter-scroll" data-example={example}>
            <div className="letter-stack">
              <div aria-hidden="true" className="letter-type letter-marks"><MarkedText text={shown} marks={radar.marks} /></div>
              <textarea
                ref={textareaRef}
                id="client-request-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submit(); }
                }}
                spellCheck={false}
                aria-describedby="letter-hint"
                placeholder={example ? '' : 'Paste the message exactly as your client sent it. English, Hindi or Hinglish.'}
                className="letter-type letter-input"
              />
            </div>
          </div>

          <div role="status" className="min-h-6 px-4 text-sm sm:px-7" style={{ color: messageColor }}>{message}</div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-2 sm:px-7 sm:pb-6">
            <div className="-ml-2 flex items-center">
              <button type="button" onClick={onVoiceToggle} className="quiet-btn" style={listening ? { color: 'var(--conf)' } : undefined}>
                {listening ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                {listening ? 'Stop' : 'Dictate'}
              </button>
              <input
                ref={fileRef}
                type="file"
                tabIndex={-1}
                aria-label="Attach a file"
                accept=".txt,.md,.csv,.json,.pdf,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/png,image/jpeg,image/webp,audio/*,video/mp4,video/webm"
                className="hidden"
                onChange={onFileChange}
              />
              <button type="button" onClick={() => fileRef.current?.click()} className="quiet-btn">
                <Upload className="size-4" aria-hidden="true" />
                Attach file
              </button>
              <button type="button" onClick={onEmailOpen} className="quiet-btn">
                <Mail className="size-4" aria-hidden="true" />
                Email
              </button>
            </div>
            <button type="button" disabled={!canSubmit} onClick={submit} title="Ctrl + Enter" className="ink-btn btn-tactile">
              {isSubmitting ? 'Reviewing…' : example ? 'Review this example' : 'Review request'}
            </button>
          </div>
        </div>

        <aside aria-label="What we noticed" className="margin-notes on-walnut">
          <ul>
            {notes.map((n) => (
              <li
                key={n.kind}
                data-empty={n.count === 0}
                data-dim={Boolean(hot && hot !== n.kind)}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse' && n.count) setHot(n.kind); }}
                onPointerLeave={() => setHot(null)}
              >
                <span data-pin={n.kind} className="note-pin" style={{ color: `var(--thread-${n.kind})` }} aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="note-title">
                    {n.title}
                    {n.count > 0 && <span className="tabular-nums" style={{ color: `var(--thread-${n.kind})` }}>{n.count}</span>}
                  </h2>
                  <p className="note-found font-display">{n.count > 0 ? n.found : n.empty}</p>
                  {n.count > 0 && <p className="note-action">{n.action}</p>}
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <ThreadLayer hostRef={hostRef} measure={measure} version={`${shown}|${hot}|${example}`} />

        <div className="desk-foot on-walnut">
          <p id="letter-hint">{example ? 'This is an example request.' : 'This check runs in your browser as you type.'}</p>
          <div className="flex flex-wrap items-center gap-x-1">
            <span className="mr-1">Try another:</span>
            {SAMPLE_REQUESTS.map((ex) => (
              <button key={ex.id} type="button" className="wood-link" onClick={() => { setText(ex.text); setDomain(ex.domain); }}>
                {SAMPLE_NAMES[ex.id] || ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
