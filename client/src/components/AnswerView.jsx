import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageSquare } from 'lucide-react';
import { answersAsText, decodeAnswerHash, encodeAnswerLink } from '../lib/answerLink.js';
import { copyText } from '../lib/copyText.js';

const draftKey = (link) => `br-cw:answers:${link.reviewId}`;
const readDraft = (link) => {
  try { return JSON.parse(localStorage.getItem(draftKey(link))) || {}; } catch { return {}; }
};

/** What the client sees: only the questions, one box each. No account, and nothing is sent until they send it. */
function AskForm({ link }) {
  const [draft, setDraft] = useState(() => ({ answers: {}, name: '', note: '', ...readDraft(link) }));
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const done = link.questions.filter((q) => draft.answers[q.id]?.trim()).length;

  function change(next) {
    setDraft(next);
    setMessage('');
    setCopied(false);
    try { localStorage.setItem(draftKey(link), JSON.stringify(next)); } catch { /* the answers still work without a saved draft */ }
  }

  async function finish() {
    if (done === 0 && !draft.note.trim()) { setError('Answer at least one question first.'); return; }
    setError('');
    const reply = { questions: link.questions.map((q) => ({ ...q, answer: (draft.answers[q.id] || '').trim() })).filter((q) => q.answer), note: draft.note.trim() };
    const url = await encodeAnswerLink({ ask: link, answers: draft.answers, name: draft.name, note: draft.note });
    setMessage(`My answers for ${link.title}:\n\n${answersAsText(reply)}\n\nTo add them to the brief, open:\n${url}`);
  }

  return (
    <>
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">A few questions about {link.title}</h1>
      <p className="mt-3 leading-relaxed" style={{ color: 'var(--muted)' }}>
        Answer what you can and skip the rest. You do not need an account, and your answers go only to the person you send them to.
      </p>
      <ol className="answer-list">
        {link.questions.map((q, i) => (
          <li key={q.id}>
            <label htmlFor={`a-${q.id}`}><span className="tabular-nums" aria-hidden="true">{i + 1}</span>{q.text}</label>
            <textarea
              id={`a-${q.id}`} rows={2} maxLength={1000} className="field"
              value={draft.answers[q.id] || ''}
              onChange={(e) => change({ ...draft, answers: { ...draft.answers, [q.id]: e.target.value } })}
            />
          </li>
        ))}
      </ol>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <div>
          <label className="answer-label" htmlFor="a-name">Your name (optional)</label>
          <input id="a-name" className="field" maxLength={80} autoComplete="name" value={draft.name} onChange={(e) => change({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <label className="answer-label" htmlFor="a-note">Anything else? (optional)</label>
          <textarea id="a-note" rows={2} className="field" maxLength={1000} value={draft.note} onChange={(e) => change({ ...draft, note: e.target.value })} />
        </div>
      </div>

      {!message ? (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" className="ink-btn btn-tactile" onClick={finish}>Prepare my answers</button>
          <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{done} of {link.questions.length} answered</span>
          {error && <span role="alert" style={{ color: 'var(--conf)' }}>{error}</span>}
        </div>
      ) : (
        <section aria-live="polite" className="answer-ready">
          <h2 className="font-display text-2xl">Your answers are ready. Send them now.</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="ink-btn btn-tactile" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
              <MessageSquare className="size-4" aria-hidden="true" />Send on WhatsApp
            </a>
            <button type="button" className="quiet-btn" onClick={async () => setCopied(Boolean(await copyText(message)))}>
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Copied. Paste it in your chat or email' : 'Copy to send another way'}
            </button>
          </div>
        </section>
      )}
    </>
  );
}

/** What the sender sees when they open the client's answers. */
function Answers({ link, session, onAdd }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{link.name || 'Your client'} answered</h1>
      <p className="mt-3" style={{ color: 'var(--muted)' }}>For {link.title}. Nothing changes in your brief until you accept each answer.</p>
      <dl className="answer-read">
        {link.questions.map((q) => (<div key={q.id}><dt>{q.text}</dt><dd className="font-display">“{q.answer}”</dd></div>))}
        {link.note && <div><dt>Anything else</dt><dd className="font-display">“{link.note}”</dd></div>}
      </dl>
      {!session && (
        <p className="answer-ready">
          This brief is not saved in this browser. Open the link on the device where you made the review, or copy the answers and paste them under “Paste the client&apos;s reply”.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {session && <button type="button" className="ink-btn btn-tactile" onClick={() => onAdd(session, link)}>Review these in my brief</button>}
        <button type="button" className={session ? 'quiet-btn' : 'ink-btn btn-tactile'} onClick={async () => setCopied(Boolean(await copyText(answersAsText(link))))}>
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy the answers'}
        </button>
      </div>
    </>
  );
}

export function AnswerView({ hash, sessions, onAdd, onBackHome }) {
  const [link, setLink] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLink(null);
    setError('');
    decodeAnswerHash(hash).then((l) => active && setLink(l)).catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [hash]);
  const session = useMemo(() => (link?.kind === 'answers' ? sessions.find((s) => s.id === link.reviewId) : null), [link, sessions]);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6">
      {error ? (
        <>
          <h1 className="font-display text-4xl">This link cannot be opened</h1>
          <p className="mt-3" style={{ color: 'var(--muted)' }}>{error}</p>
          <button type="button" className="ink-btn btn-tactile mt-6" onClick={onBackHome}>Open BriefCraft</button>
        </>
      ) : !link ? <p style={{ color: 'var(--muted)' }}>Opening…</p>
        : link.kind === 'ask' && link.questions.length > 0 ? <AskForm key={hash} link={link} />
          : link.kind === 'ask' ? <h1 className="font-display text-4xl">There are no questions left to answer</h1>
            : <Answers link={link} session={session} onAdd={onAdd} />}
    </main>
  );
}
