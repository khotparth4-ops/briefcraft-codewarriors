import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CANONICAL_BAKERY_SAMPLE } from '../lib/examples.js';
import { api } from '../lib/api.js';
import { LetterDesk } from './LetterDesk.jsx';
import { ProofCurtain } from './ProofCurtain.jsx';
import { PenStory } from './PenStory.jsx';

const EmailImport = lazy(() => import('./EmailImport.jsx'));


const PROOF = [
  { num: '0', title: 'confirmations without a quote', sub: 'If the words are not in the message, code rejects the claim.' },
  { num: '20 of 20', title: 'evaluation requests handled correctly', sub: 'English, Hindi and Hinglish, with risky terms, festival dates and prompt injections mixed in.' },
  { num: '0 bytes', title: 'of client text kept on our server', sub: 'History stays in your browser. Shared links carry the brief inside the link itself.' },
];

export function LandingView({ text, setText, domain, setDomain, onSubmit, error, isSubmitting, onEmail, emailReplyCount }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const recogRef = useRef(null);
  const textareaRef = useRef(null);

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
    recog.onerror = (ev) => {
      setListening(false);
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') setUploadError('The microphone is blocked. Allow it in your browser’s site settings, then try again.');
      else if (ev.error === 'audio-capture') setUploadError('No microphone was found.');
      else if (ev.error === 'network') setUploadError('Dictation needs an internet connection.');
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    try {
      recog.start();
      setListening(true);
    } catch {
      setUploadError('Dictation could not start. Please try again.');
    }
  }

  // Leaving the page or starting a review also stops the microphone.
  useEffect(() => () => { recogRef.current?.abort?.(); }, []);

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
      if (!content.trim() || content.includes('\u0000')) {
        setUploadError(`${file.name} has no readable text in it.`);
        return;
      }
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

  function focusComposer(prefillText = null, prefillDomain = null) {
    if (prefillText !== null) setText(prefillText);
    if (prefillDomain !== null) setDomain(prefillDomain);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    textareaRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), reduced ? 0 : 420);
  }

  return (
    <main>
      <div className="scene"><div className="hero-top"><div className="mx-auto grid max-w-6xl gap-x-12 gap-y-4 px-3 pb-9 pt-9 sm:px-6 sm:pb-11 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_19.5rem] lg:items-end">
        <h1 className="font-display hero-title">Understand everything before you build anything.</h1>
        <p className="max-w-[46ch] text-base leading-relaxed lg:pb-1.5" style={{ color: 'var(--muted)' }}>
          Paste a messy client message. BriefCraft marks what is agreed, what is vague and what is missing, using their exact words.
        </p>
      </div></div>

      <LetterDesk
        textareaRef={textareaRef}
        text={text}
        setText={setText}
        domain={domain}
        setDomain={setDomain}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        error={error}
        listening={listening}
        onVoiceToggle={handleVoiceToggle}
        onFileChange={handleFileChange}
        onEmailOpen={() => setEmailOpen(true)}
        uploadStatus={uploadStatus || (emailReplyCount > 0 ? `${emailReplyCount} later ${emailReplyCount === 1 ? 'message is' : 'messages are'} waiting for the Clarify step.` : '')}
        uploadError={uploadError}
      />

      </div>

      {emailOpen && (
        <Suspense fallback={null}>
          <EmailImport onClose={() => setEmailOpen(false)} onUse={onEmail} />
        </Suspense>
      )}

      <ProofCurtain onTryExample={() => focusComposer(CANONICAL_BAKERY_SAMPLE, 'web_dev')} />


      <PenStory onFocusComposer={() => focusComposer()} />

      <section id="proof" aria-labelledby="proof-heading" className="mx-auto max-w-6xl px-3 py-20 sm:px-6 sm:py-28">
        <h2 id="proof-heading" className="font-display max-w-[19ch] text-4xl leading-[1.04] sm:text-[3.4rem]">
          Checked by code, not by confidence.
        </h2>
        <dl className="proof-list">
          {PROOF.map((row) => (
            <div key={row.title}>
              <dt className="font-display tabular-nums">{row.num}</dt>
              <dd>
                <strong>{row.title}</strong>
                <span>{row.sub}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="walnut-desk walnut-foot on-walnut">
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <h2 className="font-display max-w-[14ch] text-4xl leading-[1.04] sm:text-[3.4rem]">Don&apos;t assume. Ask first.</h2>
          <button type="button" onClick={() => focusComposer()} className="brass-btn btn-tactile mt-8">Paste a request</button>
          <p className="mt-16 text-sm" style={{ color: 'var(--muted)' }}>BriefCraft needs no account, and your history never leaves this browser.</p>
        </div>
      </footer>
    </main>
  );
}
