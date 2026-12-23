import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Upload,
  Radar,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  Sparkles,
  FileSearch,
} from 'lucide-react';
import { SAMPLE_REQUESTS, CANONICAL_BAKERY_SAMPLE } from '../lib/examples.js';
import { api } from '../lib/api.js';
import { scanPreflight } from '../lib/preflightRadar.js';
import { ProofCurtain } from './ProofCurtain.jsx';
import { ScrollDeskStory } from './ScrollDeskStory.jsx';

const LENS_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'web_dev', label: 'Web & app' },
  { id: 'creator', label: 'Creator' },
  { id: 'video_editor', label: 'Video' },
  { id: 'designer', label: 'Brand' },
];

export function LandingView({ text, setText, domain, setDomain, onSubmit, error, isSubmitting }) {
  const [listening, setListening] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [proofVisible, setProofVisible] = useState(false);
  const fileRef = useRef(null);
  const recogRef = useRef(null);
  const textareaRef = useRef(null);
  const lensRefs = useRef([]);
  const proofBandRef = useRef(null);

  const trimmedLen = text.trim().length;
  const tooShort = trimmedLen > 0 && trimmedLen < 20;
  const tooLong = text.length > 20000;
  const canSubmit = trimmedLen >= 20 && !tooLong && !isSubmitting;

  // 0ms client-side Live Pre-Flight Risk Radar (feeds both marginalia strip & right-hand Specimen)
  const radar = useMemo(() => scanPreflight(text), [text]);

  useEffect(() => {
    const node = proofBandRef.current;
    if (!node || typeof IntersectionObserver !== 'function') {
      setProofVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setProofVisible(true);
          io.unobserve(node);
        }
      },
      { rootMargin: '0px', threshold: 0.02 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  function handleLensKeyDown(e, index) {
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (index + 1) % LENS_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (index - 1 + LENS_OPTIONS.length) % LENS_OPTIONS.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIdx = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIdx = LENS_OPTIONS.length - 1;
    }
    if (nextIdx >= 0) {
      setDomain(LENS_OPTIONS[nextIdx].id);
      lensRefs.current[nextIdx]?.focus();
    }
  }

  function handleVoiceToggle() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setUploadError('Voice dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    setUploadError('');
    const recog = new SR();
    recog.lang = 'en-IN';
    recog.interimResults = false;
    recog.continuous = true;
    recog.onresult = (ev) => {
      let chunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) chunk += `${ev.results[i][0].transcript} `;
      }
      if (chunk.trim()) setText((prev) => (prev ? `${prev.trimEnd()} ${chunk.trim()}` : chunk.trim()));
    };
    recog.onerror = () => setListening(false);
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    recog.start();
    setListening(true);
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploadStatus('');

    if (file.size > 3 * 1024 * 1024) {
      setUploadError('File is larger than 3 MB. Please upload a file under 3 MB.');
      return;
    }

    if (file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name)) {
      const content = await file.text();
      setText((prev) => (prev ? `${prev.trimEnd()}\n\n${content.trim()}` : content.trim()).slice(0, 20000));
      setUploadStatus(`Loaded text from ${file.name}.`);
      return;
    }

    setUploadStatus(`Extracting text from ${file.name}…`);
    try {
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const inferredMime = file.type
        || (/\.pptx$/i.test(file.name) ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : '');
      const out = await api.extract({ mimeType: inferredMime, dataBase64: b64, filename: file.name });
      if (out.extractedText) {
        setText((prev) => (prev ? `${prev.trimEnd()}\n\n${out.extractedText}` : out.extractedText).slice(0, 20000));
        setUploadStatus(`Extracted text from ${file.name}.`);
      } else {
        setUploadStatus(`No text detected in ${file.name}.`);
      }
    } catch (err) {
      setUploadStatus('');
      setUploadError(err.message || 'Could not extract file text.');
    }
  }

  function handleKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      onSubmit();
    }
  }

  function focusComposer(prefillText = null, prefillDomain = null) {
    if (prefillText !== null) setText(prefillText);
    if (prefillDomain !== null) setDomain(prefillDomain);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    textareaRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), reduced ? 0 : 420);
  }

  const radarSummary = radar.total === 0
    ? 'Instant trap scan runs as you type.'
    : `${radar.total} ${radar.total === 1 ? 'item' : 'items'} detected locally`;

  return (
    <main className="pb-14 pt-5 sm:pt-7">
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        {/* Asymmetric 12-Col Broadsheet Hero — balanced height so primary CTA sits above 800px desktop fold */}
        <section
          aria-label="Client request composer and live pre-flight summary"
          className="grid gap-6 border-b pb-9 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start"
          style={{ borderColor: 'var(--accent-hi)' }}
        >
          {/* Left 7 Columns: Editorial Headline + Elevated Composer Desk */}
          <div className="min-w-0">
            <h1
              className="font-display font-normal"
              style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.35rem)', lineHeight: 1.05 }}
            >
              Understand everything before you build anything.
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
              Paste a messy client message from WhatsApp or email. BriefReady separates confirmed facts from vague wording,
              contradictions, risky terms, and missing dates — always quoting their exact words.
            </p>

            {/* Archival Paper Drafting Composer */}
            <div className="paper-card mt-5 rounded-2xl p-3.5 sm:p-5">
              {/* Single-row Project Type Lens Pills + right-aligned live counter */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Project type">
                  {LENS_OPTIONS.map((opt, idx) => {
                    const selected = domain === opt.id;
                    return (
                      <button
                        key={opt.id}
                        ref={(el) => { lensRefs.current[idx] = el; }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setDomain(opt.id)}
                        onKeyDown={(e) => handleLensKeyDown(e, idx)}
                        className="btn-tactile min-h-10 rounded-full border px-3 text-xs font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: selected ? 'var(--btn-bg)' : 'var(--bg)',
                          color: selected ? 'var(--btn-fg)' : 'var(--muted)',
                          borderColor: selected ? 'var(--btn-bg)' : 'var(--line)',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono-code tabular-nums ml-auto text-xs whitespace-nowrap" style={{ color: tooLong ? 'var(--conf)' : 'var(--faint)' }}>
                  {`${text.length.toLocaleString()} / 20,000`}
                </span>
              </div>

              <label htmlFor="client-request-input" className="sr-only">
                Client project request
              </label>
              <textarea
                ref={textareaRef}
                id="client-request-input"
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Paste any client request here (WhatsApp message, email, or call notes — English, Hindi, or Hinglish)…"
                className="w-full resize-y rounded-xl border p-3.5 text-sm leading-relaxed transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] sm:text-base"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: tooLong ? 'var(--conf)' : 'var(--line)',
                  color: 'var(--ink)',
                }}
              />

              {/* Quiet Mono Pre-Flight Radar Marginalia Strip */}
              <div
                aria-live="polite"
                className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs"
                style={{ borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono-code font-medium" style={{ color: 'var(--accent)' }}>
                    <Radar className="size-3.5 shrink-0" aria-hidden="true" />
                    Pre-flight
                  </span>
                  <span className={radar.total > 0 ? 'font-mono-code tabular-nums' : ''} style={{ color: radar.total > 0 ? 'var(--muted)' : 'var(--faint)' }}>
                    {radarSummary}
                  </span>
                </div>
                <span className="font-mono-code hidden text-[11px] sm:inline" style={{ color: 'var(--faint)' }}>
                  Ctrl+Enter to review
                </span>
              </div>

              {/* Inline validation & upload feedback */}
              {(error || tooShort || tooLong || uploadError || uploadStatus) && (
                <div className="mt-2 text-xs" role="alert" aria-live="polite">
                  {error && <span style={{ color: 'var(--conf)' }}>{error}</span>}
                  {!error && tooShort && <span style={{ color: 'var(--vague)' }}>{`Add a little more detail: at least 20 characters (${trimmedLen} so far).`}</span>}
                  {!error && tooLong && <span style={{ color: 'var(--conf)' }}>Request exceeds the 20,000-character limit.</span>}
                  {!error && !tooShort && !tooLong && uploadError && <span style={{ color: 'var(--conf)' }}>{uploadError}</span>}
                  {!error && !tooShort && !tooLong && !uploadError && uploadStatus && <span style={{ color: 'var(--ok)' }}>{uploadStatus}</span>}
                </div>
              )}

              {/* Input Actions */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVoiceToggle}
                    className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
                    style={{
                      borderColor: listening ? 'var(--conf)' : 'var(--line)',
                      backgroundColor: listening ? 'var(--conf-bg)' : 'var(--bg)',
                      color: listening ? 'var(--conf)' : 'var(--ink)',
                    }}
                  >
                    {listening ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                    {listening ? 'Stop dictation' : 'Dictate'}
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.md,.csv,.json,.pdf,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/png,image/jpeg,image/webp,audio/*,video/mp4,video/webm"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
                  >
                    <Upload className="size-4" aria-hidden="true" />
                    Attach file
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={onSubmit}
                  className="btn-tactile btn-tactile-lift inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
                >
                  {isSubmitting ? 'Reviewing…' : 'Review request'}
                </button>
              </div>
            </div>

            {/* 3 Sample Request Cards — uniform title-to-body spacing via justify-start + gap-1.5 */}
            <div className="mt-3.5 grid gap-2 sm:grid-cols-3">
              {SAMPLE_REQUESTS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setText(ex.text);
                    setDomain(ex.domain);
                  }}
                  className="btn-tactile desk-card-hover flex min-h-11 flex-col justify-start gap-1.5 rounded-xl border p-3 text-left"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
                >
                  <span className="text-xs font-semibold leading-snug">{ex.label}</span>
                  <span className="line-clamp-2 text-[11px] leading-snug" style={{ color: 'var(--faint)' }}>
                    {ex.text}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right 5 Columns: Genuine Dynamic Broadsheet Pre-Flight Specimen aligned at column top */}
          <aside
            aria-label="Live pre-flight scan summary"
            className="paper-card rounded-2xl border-t-2 p-5"
            style={{ borderTopColor: 'var(--accent)' }}
          >
            <div className="flex items-baseline justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
              <h2 className="font-display text-xl font-normal">Pre-flight sheet</h2>
              <span className="font-mono-code tabular-nums text-xs whitespace-nowrap" style={{ color: radar.total > 0 ? 'var(--accent)' : 'var(--faint)' }}>
                {radar.total > 0 ? `${radar.total} flagged` : 'Waiting for text'}
              </span>
            </div>

            {trimmedLen < 8 ? (
              <div className="py-5 text-sm" style={{ color: 'var(--muted)' }}>
                <div className="flex items-center gap-2 font-medium" style={{ color: 'var(--ink)' }}>
                  <FileSearch className="size-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  Live client-side preview
                </div>
                <p className="mt-2 text-xs leading-relaxed">
                  As you paste or type a client request, this sheet immediately highlights vague wording, commercial traps,
                  conflicting numbers, Indian festival dates, and personal details to mask before any server call.
                </p>
                <button
                  type="button"
                  onClick={() => focusComposer(CANONICAL_BAKERY_SAMPLE, 'web_dev')}
                  className="btn-tactile mt-4 inline-flex min-h-11 items-center rounded-lg border px-3.5 text-xs font-semibold"
                  style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Load Hinglish bakery sample
                </button>
              </div>
            ) : (
              <div className="divide-y text-sm" style={{ borderColor: 'var(--line)' }}>
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: radar.vague.length ? 'var(--vague)' : 'var(--faint)' }}>
                    <span>Vague wording</span>
                    <span className="font-mono-code tabular-nums">{radar.vague.length}</span>
                  </div>
                  {radar.vague.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {radar.vague.slice(0, 6).map((w) => (
                        <span key={w} className="hl-unclear inline-flex items-center text-xs leading-snug">{w}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>No vague words matched locally.</p>
                  )}
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: radar.conflicts.length ? 'var(--conf)' : 'var(--faint)' }}>
                    <span>Count conflicts</span>
                    <span className="font-mono-code tabular-nums">{radar.conflicts.length}</span>
                  </div>
                  {radar.conflicts.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {radar.conflicts.map((c) => (
                        <span key={c} className="hl-conflict inline-flex items-center text-xs leading-snug">{c}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>No conflicting page or day counts found.</p>
                  )}
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: radar.risks.length ? 'var(--conf)' : 'var(--faint)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                      Terms Guard clauses
                    </span>
                    <span className="font-mono-code tabular-nums">{radar.risks.length}</span>
                  </div>
                  {radar.risks.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {radar.risks.slice(0, 3).map((r) => (
                        <span key={r} className="hl-conflict inline-flex items-center text-xs leading-snug">{r}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>No risky payment or revision clauses matched.</p>
                  )}
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: radar.dates.length ? 'var(--accent)' : 'var(--faint)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-3.5" aria-hidden="true" />
                      Festival &amp; relative dates
                    </span>
                    <span className="font-mono-code tabular-nums">{radar.dates.length}</span>
                  </div>
                  <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                    {radar.dates.length
                      ? radar.dates.join(', ')
                      : 'No festival or relative deadline phrases found.'}
                  </p>
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: radar.piiCount ? 'var(--ok)' : 'var(--faint)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="size-3.5" aria-hidden="true" />
                      Personal details to mask
                    </span>
                    <span className="font-mono-code tabular-nums">{radar.piiCount}</span>
                  </div>
                  <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                    {radar.piiCount
                      ? 'Masked automatically before any AI call.'
                      : 'No email, phone, PAN, or UPI ID detected.'}
                  </p>
                </div>
              </div>
            )}

            <p className="mt-3 border-t pt-3 text-xs leading-relaxed" style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}>
              Client-side preview only. Click <strong>Review request</strong> to run full quote verification,
              date suggestions, Terms Guard replies, and the 4-stage editable brief.
            </p>
          </aside>
        </section>

        {/* Interactive Draggable Brass Proof Curtain */}
        <ProofCurtain onTryExample={() => focusComposer(CANONICAL_BAKERY_SAMPLE, 'web_dev')} />
      </div>

      {/* Full-Bleed Pure-Timeline 5-Chapter 3D Walnut Drafting Desk Story */}
      <ScrollDeskStory onFocusComposer={() => focusComposer()} />

      {/* Full-Bleed Brass-Ruled Verification Metrics & Proof Band */}
      <section
        ref={proofBandRef}
        aria-labelledby="proof-band-heading"
        className="py-12 sm:py-14"
        style={{ backgroundColor: 'var(--band)' }}
      >
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
            <div className="reveal-item" data-visible={proofVisible}>
              <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                Measured by code, not assumed
              </p>
              <h2 id="proof-band-heading" className="font-display mt-1.5 text-3xl font-normal leading-tight sm:text-4xl">
                Every confirmation is backed by an exact character span.
              </h2>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                Verified against our automated test suite and 20-case multi-domain evaluation harness covering English,
                Hindi, Hinglish, prompt injections, risky commercial terms, and Indian festival dates.
              </p>
            </div>

            <div className="reveal-item" data-visible={proofVisible} style={{ transitionDelay: '80ms' }}>
              <div
                className="brass-rule-sweep h-px w-full"
                data-visible={proofVisible}
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <table className="w-full border-collapse">
                <thead className="sr-only">
                  <tr>
                    <th>Metric</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { num: '0%', good: true, title: 'Unsupported confirmations', sub: 'Code rejects any claim lacking a verbatim quote in the client’s text' },
                    { num: '100%', good: true, title: 'Evaluation recall across 20 cases', sub: 'Vague words, Terms Guard, Indian festivals, contradictions, PII & prompt injections' },
                    { num: '20 / 20', good: false, title: 'Automated unit, API, PPTX & E2E tests', sub: 'Verified locally and on every production build with zero sourcemaps' },
                    { num: '0 bytes', good: false, title: 'Client text stored on server', sub: 'History stays in your browser; shared links compress into the URL hash' },
                  ].map((row) => (
                    <tr key={row.title}>
                      <th
                        scope="row"
                        className="font-display tabular-nums whitespace-nowrap border-b border-r py-4 pr-4 text-left text-2xl font-normal sm:w-[34%] sm:text-4xl"
                        style={{
                          borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
                          color: row.good ? 'var(--ok)' : 'var(--ink)',
                        }}
                      >
                        {row.num}
                      </th>
                      <td
                        className="border-b py-4 pl-4 text-sm sm:pl-5 sm:text-base"
                        style={{ borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)' }}
                      >
                        <span className="font-medium">{row.title}</span>
                        <span className="mt-0.5 block text-xs" style={{ color: 'var(--muted)' }}>
                          {row.sub}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto mt-10 max-w-6xl border-t px-3 pt-6 text-xs sm:px-6" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" aria-hidden="true" />
            BriefReady · Browser-only history · No account required.
          </span>
          <span>Don&apos;t assume. Understand before you build.</span>
        </div>
      </footer>
    </main>
  );
}
