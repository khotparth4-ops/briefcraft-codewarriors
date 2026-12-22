import { useRef, useState } from 'react';
import { Mic, MicOff, Upload, ArrowRight, ShieldCheck, Quote, AlertTriangle, CalendarClock, Sparkles } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../lib/examples.js';
import { api } from '../lib/api.js';

const LENS_OPTIONS = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'web_dev', label: 'Web & app' },
  { id: 'creator', label: 'Creator sponsorship' },
  { id: 'video_editor', label: 'Video editing' },
  { id: 'designer', label: 'Brand & design' },
];

const PIPELINE_STEPS = [
  { num: '01', title: 'Request arrives', desc: 'Paste a chat or email, dictate by voice, or upload a file (20–20,000 chars).' },
  { num: '02', title: 'PII is masked', desc: 'Emails, phone numbers, UPI IDs, PAN, Aadhaar, and secrets become placeholders before any AI call.' },
  { num: '03', title: 'Quotes verified by code', desc: 'Every Confirmed claim is located verbatim by character offset. No exact quote = downgraded automatically.' },
  { num: '04', title: 'Rule guards run', desc: 'Flags English/Hinglish vague words, contradictions, risky payment clauses, and Indian festival dates.' },
  { num: '05', title: 'Editable brief out', desc: 'Confirmed facts build the brief & checklist; unresolved items stay TO BE CONFIRMED with client questions.' },
];

export function LandingView({ text, setText, domain, setDomain, onSubmit, error, isSubmitting }) {
  const [activeStep, setActiveStep] = useState(0);
  const [listening, setListening] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef(null);
  const recogRef = useRef(null);

  const trimmedLen = text.trim().length;
  const tooShort = trimmedLen > 0 && trimmedLen < 20;
  const tooLong = text.length > 20000;
  const canSubmit = trimmedLen >= 20 && !tooLong && !isSubmitting;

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
      const out = await api.extract({ mimeType: file.type, dataBase64: b64, filename: file.name });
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

  return (
    <main className="mx-auto max-w-5xl px-3 pb-16 pt-8 sm:px-6 sm:pt-12">
      {/* Hero */}
      <section className="max-w-3xl">
        <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
          Zero-assumption project brief review
        </p>
        <h1 className="font-display text-balance mt-2 text-3xl font-normal leading-tight sm:text-5xl">
          Understand everything before you build anything.
        </h1>
        <p className="text-pretty mt-3 text-base leading-relaxed sm:text-lg" style={{ color: 'var(--muted)' }}>
          Paste a messy client message from WhatsApp or email. BriefReady separates confirmed requirements from vague wording,
          missing decisions, and contradictions — always quoting the client&apos;s exact words.
        </p>
      </section>

      {/* Request Composer Card */}
      <section
        className="mt-7 rounded-2xl border p-4 shadow-sm sm:p-6"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        {/* Project Type Lens Pills */}
        <div className="mb-4">
          <span className="block text-xs font-semibold uppercase" style={{ color: 'var(--faint)' }}>
            Project type
          </span>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Project type">
            {LENS_OPTIONS.map((opt) => {
              const selected = domain === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDomain(opt.id)}
                  className="min-h-10 rounded-full border px-3.5 text-sm font-medium transition-colors"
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
          className="w-full resize-y rounded-xl border p-3.5 text-base leading-relaxed focus:outline-none"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: tooLong ? 'var(--conf)' : 'var(--line)',
            color: 'var(--ink)',
          }}
        />

        {/* Counter & validation messages */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div role="alert" aria-live="polite" style={{ color: tooLong || error ? 'var(--conf)' : 'var(--vague)' }}>
            {error && <span>{error}</span>}
            {!error && tooShort && <span>Add a little more detail: at least 20 characters ({trimmedLen} so far).</span>}
            {!error && tooLong && <span>Request exceeds the 20,000-character limit.</span>}
            {!error && !tooShort && !tooLong && uploadError && <span style={{ color: 'var(--conf)' }}>{uploadError}</span>}
            {!error && !tooShort && !tooLong && !uploadError && uploadStatus && (
              <span style={{ color: 'var(--ok)' }}>{uploadStatus}</span>
            )}
          </div>
          <span
            className="font-mono-code tabular-nums"
            style={{ color: tooLong ? 'var(--conf)' : 'var(--faint)' }}
          >
            {text.length.toLocaleString()} / 20,000
          </span>
        </div>

        {/* Input Actions: Voice, File upload, Submit */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--line)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleVoiceToggle}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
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
              accept=".txt,.md,.csv,.json,.pdf,image/png,image/jpeg,image/webp,audio/*,video/mp4,video/webm"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
            >
              <Upload className="size-4" aria-hidden="true" />
              Attach file (up to 3 MB)
            </button>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmit}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            {isSubmitting ? 'Reviewing…' : 'Review request'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Built-in example requests */}
        <div className="mt-4 border-t pt-3.5" style={{ borderColor: 'var(--line)' }}>
          <span className="text-xs font-medium" style={{ color: 'var(--faint)' }}>
            Try an example:
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {SAMPLE_REQUESTS.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setText(ex.text);
                  setDomain(ex.domain);
                }}
                className="min-h-10 rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Verification Walkthrough */}
      <section className="mt-12">
        <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
          How it works
        </p>
        <h2 className="font-display text-balance mt-1 text-2xl font-normal sm:text-3xl">
          Code verifies every quote. Nothing is assumed.
        </h2>

        <div className="mt-5 grid gap-3 sm:grid-cols-5">
          {PIPELINE_STEPS.map((st, idx) => {
            const active = activeStep === idx;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setActiveStep(idx)}
                className="rounded-xl border p-3.5 text-left transition-colors"
                style={{
                  backgroundColor: active ? 'var(--paper)' : 'var(--band)',
                  borderColor: active ? 'var(--accent)' : 'var(--line)',
                }}
              >
                <span className="font-mono-code tabular-nums text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  {st.num}
                </span>
                <p className="mt-1 text-sm font-semibold">{st.title}</p>
              </button>
            );
          })}
        </div>

        <div
          className="mt-3 rounded-xl border p-5"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
            Step {PIPELINE_STEPS[activeStep].num} of 05 · {PIPELINE_STEPS[activeStep].title}
          </p>
          <p className="text-pretty mt-1.5 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
            {PIPELINE_STEPS[activeStep].desc}
          </p>
        </div>
      </section>

      {/* Key Guarantees Strip */}
      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Quote, title: 'No quote, no confirmation', body: 'AI output is checked by code against exact character offsets. Fabricated quotes are downgraded automatically.' },
          { icon: ShieldCheck, title: 'Masked & zero-storage API', body: 'Emails, phones, PAN, UPI, and secrets are masked before AI calls. Server stores zero client text.' },
          { icon: AlertTriangle, title: 'Terms & conflict guards', body: 'Flags unlimited revisions, payment-after-launch traps, Hinglish vague phrases, and contradictions.' },
          { icon: CalendarClock, title: 'Indian festival dates', body: 'Turns "before Diwali" or "month end" into suggested dates and confirmation questions.' },
        ].map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="rounded-xl border p-4"
            style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
          >
            <Icon className="size-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h3 className="mt-2.5 text-sm font-semibold">{title}</h3>
            <p className="text-pretty mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              {body}
            </p>
          </div>
        ))}
      </section>

      <footer className="mt-14 border-t pt-6 text-xs" style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" aria-hidden="true" />
            BriefReady — Code Warriors Edition · Browser-only history · No account required.
          </span>
          <span>Don&apos;t assume. Understand before you build.</span>
        </div>
      </footer>
    </main>
  );
}
