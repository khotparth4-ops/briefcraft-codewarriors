import { useRef, useState } from 'react';
import { FileText, Mail, Search, X } from 'lucide-react';
import { LIMITS, parseEml, thread } from '../lib/emailParse.js';
import { connectGmail, disconnectGmail, gmailReady, listThreads, loadGoogle, readThread } from '../lib/gmail.js';
import { useDialog } from '../lib/useDialog.js';

const PROBLEM = {
  'too-large': 'is larger than 4 MB.',
  'too-complex': 'is built in a way we cannot read safely.',
  damaged: 'is not an email file, or it is damaged.',
  'no-text': 'has no text in it, only pictures or attachments.',
};
const when = (m) => (m.dateMs ? new Date(m.dateMs).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : m.date);
const who = (m) => String(m.from || '').replace(/\s*<[^>]*>\s*/, '').replace(/"/g, '').trim() || 'Unknown sender';

const readBinary = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = reject;
  r.readAsBinaryString(file);
});

/** Pick one email conversation: the first message becomes the request, later ones wait as the client's replies. */
export default function EmailImport({ onClose, onUse }) {
  const [threads, setThreads] = useState(null);
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [notes, setNotes] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const close = () => { disconnectGmail(); onClose(); };
  const panelRef = useDialog(true, close);

  async function attempt(label, work) {
    setBusy(label);
    setError('');
    try { await work(); } catch (err) { setError(err.message || 'Something went wrong. Please try again.'); } finally { setBusy(''); }
  }

  function show(parsed) {
    const list = thread(parsed);
    if (list.length === 0) throw new Error('There is no readable text in that email.');
    setMessages(list);
    setPicked(new Set(list.map((_, i) => i)));
    const files = parsed.flatMap((m) => m.attachments || []).filter((a) => !a.inline).length;
    setNotes([
      parsed.some((m) => m.removed && Object.values(m.removed).some(Boolean)) && 'Signatures and repeated older messages were removed.',
      files > 0 && `${files} attachment${files === 1 ? ' was' : 's were'} not read.`,
      parsed.some((m) => m.hidden) && 'This email has text hidden from readers. It was left out.',
    ].filter(Boolean));
  }

  const openFiles = (e) => {
    const files = [...(e.target.files || [])].slice(0, 20);
    e.target.value = '';
    if (files.length === 0) return;
    attempt('Reading the email…', async () => {
      const good = [];
      for (const f of files) {
        const m = f.size > LIMITS.maxChars ? { problem: 'too-large' } : parseEml(await readBinary(f));
        if (!m.problem) good.push(m);
        else if (files.length === 1) throw new Error(`${f.name} ${PROBLEM[m.problem] || PROBLEM.damaged}`);
      }
      if (good.length === 0) throw new Error('None of those files is a readable email.');
      show(good);
    });
  };

  const openGmail = () => attempt('Waiting for Google…', async () => {
    await loadGoogle();
    await connectGmail();
    setBusy('Loading your recent emails…');
    setThreads(await listThreads());
  });

  function use() {
    const chosen = messages.filter((_, i) => picked.has(i)).map((m) => m.text.slice(0, 20000));
    if (chosen.length === 0) return;
    onUse(chosen[0], chosen.slice(1));
    close();
  }

  return (
    <div className="no-print sheet-backdrop" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="email-title" className="sheet">
        <div className="flex items-start justify-between gap-3">
          <h2 id="email-title" className="font-display text-3xl leading-tight">{messages ? 'Choose what to review' : 'Bring in an email'}</h2>
          <button type="button" onClick={close} aria-label="Close" className="quiet-btn -mr-2 -mt-1"><X className="size-5" aria-hidden="true" /></button>
        </div>

        {messages ? (
          <>
            <p className="mt-2" style={{ color: 'var(--muted)' }}>
              The first ticked message is reviewed as the request. Later ones wait in Clarify as the client&apos;s replies.
            </p>
            {notes.length > 0 && <p className="mt-1 text-sm" style={{ color: 'var(--faint)' }}>{notes.join(' ')}</p>}
            <ol className="email-list">
              {messages.map((m, i) => (
                <li key={`${i}-${m.dateMs}`}>
                  <label>
                    <input
                      type="checkbox"
                      checked={picked.has(i)}
                      onChange={() => setPicked((prev) => { const next = new Set(prev); if (!next.delete(i)) next.add(i); return next; })}
                    />
                    <span className="min-w-0">
                      <strong>{who(m)}</strong> <span style={{ color: 'var(--faint)' }}>{when(m)}</span>
                      <span className="email-text font-display">{m.text}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="quiet-btn" onClick={() => setMessages(null)}>Back</button>
              <button type="button" className="ink-btn btn-tactile" disabled={picked.size === 0} onClick={use}>Use {picked.size === 1 ? 'this message' : `these ${picked.size} messages`}</button>
            </div>
          </>
        ) : threads ? (
          <>
            <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); attempt('Searching…', async () => setThreads(await listThreads(search))); }}>
              <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search your Gmail" placeholder="Client name or subject" className="field min-w-0 flex-1" />
              <button type="submit" className="ink-btn btn-tactile" disabled={Boolean(busy)}><Search className="size-4" aria-hidden="true" />Search</button>
            </form>
            <ul className="email-list">
              {threads.map((t) => (
                <li key={t.id}>
                  <button type="button" disabled={Boolean(busy)} onClick={() => attempt('Opening…', async () => show(await readThread(t.id)))}>
                    <strong>{t.subject}</strong>
                    <span style={{ color: 'var(--muted)' }}>{t.from}{t.count > 1 ? `, ${t.count} messages` : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
            {threads.length === 0 && <p style={{ color: 'var(--muted)' }}>No email matches that.</p>}
          </>
        ) : (
          <>
            <p className="mt-2" style={{ color: 'var(--muted)' }}>
              The email is read in this browser. Nothing is reviewed until you press Review request.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {gmailReady() && (
                <button type="button" className="ink-btn btn-tactile" disabled={Boolean(busy)} onClick={openGmail}>
                  <Mail className="size-4" aria-hidden="true" />Choose from Gmail
                </button>
              )}
              <button type="button" className={gmailReady() ? 'quiet-btn' : 'ink-btn btn-tactile'} disabled={Boolean(busy)} onClick={() => fileRef.current?.click()}>
                <FileText className="size-4" aria-hidden="true" />Open an email file
              </button>
              <input ref={fileRef} type="file" multiple accept=".eml,message/rfc822" tabIndex={-1} aria-label="Open an email file" className="hidden" onChange={openFiles} />
            </div>
            <h3 className="mt-6 font-semibold">How to get the file</h3>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              In Gmail on a computer, open the email, choose the three dots next to Reply, then Download message. Outlook and other apps can save an email as .eml too.
            </p>
          </>
        )}
        <p role="status" className="mt-3 min-h-6 text-sm" style={{ color: error ? 'var(--conf)' : 'var(--muted)' }}>{error || busy}</p>
      </div>
    </div>
  );
}
