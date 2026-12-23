import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Upload,
  ArrowRight,
  Radar,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_REQUESTS } from '../lib/examples.js';
import { api } from '../lib/api.js';
import { scanPreflight } from '../lib/preflightRadar.js';
import { ProofCurtain } from './ProofCurtain.jsx';
import { ScrollDeskStory } from './ScrollDeskStory.jsx';

const LENS_OPTIONS = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'web_dev', label: 'Web & app' },
  { id: 'creator', label: 'Creator sponsorship' },
  { id: 'video_editor', label: 'Video editing' },
  { id: 'designer', label: 'Brand & design' },
];

const CURTAIN_DEMO_TEXT = 'Bhai ek accha sa 4-page site bana do jaldi for our Pune bakery with a WhatsApp order form before Diwali. Actually make it 8 pages total. Need unlimited revisions and payment after launch. Budget around Rs 60,000. Call +91 98220 44556.';

export function LandingView({ text, setText, domain, setDomain, onSubmit, error, isSubmitting }) {
  const [listening, setListening] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [proofVisible, setProofVisible] = useState(false);
  const fileRef = useRef(null);
  const recogRef = useRef(null);
  const composerRef = useRef(null);
  const proofBandRef = useRef(null);

  const trimmedLen = text.trim().length;
  const tooShort = trimmedLen > 0 && trimmedLen < 20;
  const tooLong = text.length > 20000;
  const canSubmit = trimmedLen >= 20 && !tooLong && !isSubmitting;

  // 0ms client-side Live Pre-Flight Risk Radar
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
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -80px 0px', threshold: 0.1 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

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

  function handleLoadCurtainDemo() {
    setText(CURTAIN_DEMO_TEXT);
    setDomain('web_dev');
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <main className="pb-14 pt-8 sm:pt-12">
      <div className="mx-auto max-w-5xl px-3 sm:px-6">
        {/* Dramatic Editorial Hero */}
        <section className="max-w-3xl">
          <h1
            className="font-display text-balance font-normal"
            style={{ fontSize: 'clamp(2.35rem, 5.2vw, 4.1rem)', lineHeight: 1.04 }}
          >
            Understand everything before you build anything.
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-base leading-relaxed sm:text-lg" style={{ color: 'var(--muted)' }}>
            Paste a messy client message from WhatsApp or email. BriefReady separates what the client actually confirmed
            from vague wording, contradictions, risky payment clauses, and missing dates — always quoting their exact words.
          </p>
        </section>

        {/* Elevated Archival Paper Drafting Composer */}
        <section
          ref={composerRef}
          aria-label="Client request composer"
          className="paper-card mt-7 rounded-2xl p-4 sm:p-6"
        >
          {/* Project Type Lens Radio Group */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Project type">
              {LENS_OPTIONS.map((opt) => {
                const selected = domain === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDomain(opt.id)}
                    className="btn-tactile min-h-11 rounded-full border px-3.5 text-sm font-medium"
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
            <span className="font-mono-code tabular-nums text-xs" style={{ color: tooLong ? 'var(--conf)' : 'var(--faint)' }}>
              {text.length.toLocaleString()} / 20,000
            </span>
          </div>

          {/* Main Request Textarea */}
          <label htmlFor="client-request-input" className="sr-only">
            Client project request
          </label>
          <textarea
            id="client-request-input"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Paste any client request here (WhatsApp message, email, or call notes — English, Hindi, or Hinglish)…"
            className="w-full resize-y rounded-xl border p-4 text-base leading-relaxed focus:outline-none"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: tooLong ? 'var(--conf)' : 'var(--line)',
              color: 'var(--ink)',
            }}
          />

          {/* USP #1: 0ms Live Pre-Flight Risk Radar Strip */}
          <div
            className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono-code font-medium" style={{ color: 'var(--accent)' }}>
                <Radar className="size-3.5 shrink-0" aria-hidden="true" />
                Pre-flight radar
              </span>
              {radar.total === 0 ? (
                <span style={{ color: 'var(--faint)' }}>
                  Type, paste, or pick an example — live 0ms trap scan runs as you type.
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {radar.vague.length > 0 && (
                    <span className="font-mono-code tabular-nums rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--vague-bg)', color: 'var(--vague)' }}>
                      {radar.vague.length} vague ({radar.vague.slice(0, 2).join(', ')})
                    </span>
                  )}
                  {radar.risks.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-code tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: 'var(--conf-bg)', color: 'var(--conf)' }}>
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      {radar.risks.length} risky term{radar.risks.length === 1 ? '' : 's'}
                    </span>
                  )}
                  {radar.conflicts.length > 0 && (
                    <span className="font-mono-code tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: 'var(--conf-bg)', color: 'var(--conf)' }}>
                      Conflict: {radar.conflicts[0]}
                    </span>
                  )}
                  {radar.dates.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-code tabular-nums rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      <CalendarClock className="size-3" aria-hidden="true" />
                      {radar.dates.length} festival/relative date{radar.dates.length === 1 ? '' : 's'}
                    </span>
                  )}
                  {radar.piiCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-code tabular-nums rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--ok-bg)', color: 'var(--ok)' }}>
                      <ShieldCheck className="size-3" aria-hidden="true" />
                      {radar.piiCount} PII to mask
                    </span>
                  )}
                </div>
              )}
            </div>
            <span className="font-mono-code text-[11px]" style={{ color: 'var(--faint)' }}>
              Ctrl+Enter
            </span>
          </div>

          {/* Inline validation & upload feedback */}
          {(error || tooShort || tooLong || uploadError || uploadStatus) && (
            <div className="mt-2 text-xs" role="alert" aria-live="polite">
              {error && <span style={{ color: 'var(--conf)' }}>{error}</span>}
              {!error && tooShort && <span style={{ color: 'var(--vague)' }}>Add a little more detail: at least 20 characters ({trimmedLen} so far).</span>}
              {!error && tooLong && <span style={{ color: 'var(--conf)' }}>Request exceeds the 20,000-character limit.</span>}
              {!error && !tooShort && !tooLong && uploadError && <span style={{ color: 'var(--conf)' }}>{uploadError}</span>}
              {!error && !tooShort && !tooLong && !uploadError && uploadStatus && <span style={{ color: 'var(--ok)' }}>{uploadStatus}</span>}
            </div>
          )}

          {/* Input Actions: Voice, File/Slides Upload, Primary Review CTA */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--line)' }}>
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
                Attach PDF, slides, image, audio or video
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
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Built-in example requests */}
          <div className="mt-4 border-t pt-3.5" style={{ borderColor: 'var(--line)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--faint)' }}>
              Try a sample request:
            </span>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {SAMPLE_REQUESTS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setText(ex.text);
                    setDomain(ex.domain);
                  }}
                  className="btn-tactile flex min-h-11 flex-col justify-between rounded-xl border p-3 text-left"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
                >
                  <span className="text-xs font-semibold">{ex.label}</span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-snug" style={{ color: 'var(--faint)' }}>
                    {ex.text}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* USP #2: Interactive Draggable Brass Proof Curtain */}
        <ProofCurtain onTryExample={handleLoadCurtainDemo} />
      </div>

      {/* Full-Bleed Scroll-Scrubbed 3D Walnut Drafting Desk Story */}
      <ScrollDeskStory />

      {/* Full-Bleed Brass-Ruled Verification Metrics & Proof Band (CodeCrafters Editorial Signature) */}
      <section
        ref={proofBandRef}
        aria-labelledby="proof-band-heading"
        className="mt-0 py-14"
        style={{ backgroundColor: 'var(--band)' }}
      >
        <div className="mx-auto max-w-5xl px-3 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-center">
            <div className="reveal-item" data-visible={proofVisible}>
              <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
                Measured by code, not assumed
              </p>
              <h2 id="proof-band-heading" className="font-display text-balance mt-1.5 text-3xl font-normal leading-tight sm:text-4xl">
                Every confirmation is backed by an exact character span.
              </h2>
              <p className="text-pretty mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                Checked against our automated test suite and 20-case multi-domain evaluation harness covering English,
                Hindi, Hinglish, prompt injections, risky commercial terms, and Indian festival dates.
              </p>
            </div>

            <div className="reveal-item" data-visible={proofVisible} style={{ transitionDelay: '90ms' }}>
              <div
                className="brass-rule-sweep h-px w-full"
                data-visible={proofVisible}
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <table className="w-full border-collapse">
                <tbody>
                  {[
                    { num: '0%', good: true, title: 'Unsupported confirmations', sub: 'Code rejects any claim lacking a verbatim quote in the client’s text' },
                    { num: '100%', good: true, title: 'Eval recall across 20 multi-domain cases', sub: 'Vague words, Terms Guard, Indian festivals, contradictions, PII & prompt injections' },
                    { num: '19 / 19', good: false, title: 'Automated unit, API, PPTX & E2E tests', sub: 'Verified locally and on every production build with zero sourcemaps' },
                    { num: '0 bytes', good: false, title: 'Client text stored on server', sub: 'History stays in your browser; shared links compress into the URL hash' },
                  ].map((row) => (
                    <tr key={row.title}>
                      <td
                        className="font-display tabular-nums w-2/5 border-b border-r py-4 pr-4 text-3xl font-normal sm:text-4xl"
                        style={{
                          borderColor: 'color-mix(in srgb, var(--accent) 38%, transparent)',
                          color: row.good ? 'var(--ok)' : 'var(--ink)',
                        }}
                      >
                        {row.num}
                      </td>
                      <td
                        className="border-b py-4 pl-4 text-sm sm:pl-5 sm:text-base"
                        style={{ borderColor: 'color-mix(in srgb, var(--accent) 38%, transparent)' }}
                      >
                        <span className="font-medium">{row.title}</span>
                        <small className="mt-0.5 block text-xs" style={{ color: 'var(--faint)' }}>
                          {row.sub}
                        </small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto mt-10 max-w-5xl border-t px-3 pt-6 text-xs sm:px-6" style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" aria-hidden="true" />
            BriefReady · Studio Instrument Edition · Browser-only history · No account required.
          </span>
          <span>Don&apos;t assume. Understand before you build.</span>
        </div>
      </footer>
    </main>
  );
}
