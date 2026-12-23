import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileText,
  Pause,
  Play,
  Plus,
  Printer,
  Share2,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { copyText as copyToClipboard } from '../lib/copyText.js';
import { encodeBriefLink } from '../lib/briefLink.js';
import { generateBuildPrompt } from '../lib/buildPrompt.js';
import { readinessLabel, readinessText } from '../lib/readiness.js';

function briefToMarkdown(brief, readiness, includeFull = false, result = null) {
  const lines = [
    `# ${brief.title || 'Project Brief'}`,
    readiness ? `Readiness: ${readinessText(readiness)}` : '',
    '',
    brief.overview || '',
  ];

  for (const sec of brief.sections || []) {
    if (!sec.items?.length && !sec.pending?.length) continue;
    lines.push('', `## ${sec.title}`);
    for (const item of sec.items || []) {
      if (!item.text?.trim()) continue;
      lines.push(`- ${item.text}${item.quote ? ` ("${item.quote}")` : ''}`);
    }
    for (const pend of sec.pending || []) {
      lines.push(`- ${pend.label}: ${pend.value || 'TO BE CONFIRMED'}`);
    }
  }

  if (brief.openDecisions?.length) {
    lines.push('', '## Open Decisions');
    for (const d of brief.openDecisions) lines.push(`- ${d}`);
  }

  if (includeFull && result) {
    if (result.riskFlags?.length) {
      lines.push('', '## Terms Guard Flags');
      for (const f of result.riskFlags) {
        lines.push(`- ${f.label} ("${f.quote}") — Suggested reply: ${f.suggestedReply}`);
      }
    }
    if (result.dateHints?.length) {
      lines.push('', '## Dates to Confirm');
      for (const h of result.dateHints) {
        lines.push(`- "${h.quote}" -> ${h.readableDate} (${h.suggestedDate}) — ${h.question}`);
      }
    }
  }

  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
}

export function Stage4Brief({ result, brief, onUpdateBrief, scopeChecks }) {
  const [copiedKey, setCopiedKey] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [shareError, setShareError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1.0);
  const utterRef = useRef(null);

  const buildPrompt = useMemo(
    () => generateBuildPrompt({ brief, analysis: result?.analysis, scopeChecks }),
    [brief, result, scopeChecks],
  );

  const acceptedCount = useMemo(
    () => scopeChecks.reduce(
      (sum, sc) => sum + (sc.response?.changes || []).filter((c) => sc.decisions?.[c.id] === 'accepted').length,
      0,
    ),
    [scopeChecks],
  );

  // A link made before an edit would still show the old brief, so it is taken away.
  useEffect(() => { setShareUrl(''); }, [brief]);

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  async function copyText(key, value) {
    try {
      if (!await copyToClipboard(value)) return;
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? '' : c)), 1800);
    } catch {
      // ignore
    }
  }

  async function handleShareLink() {
    setShareError('');
    try {
      const url = await encodeBriefLink(brief, result?.readiness && { ...result.readiness, label: readinessLabel(result.readiness) });
      setShareUrl(url);
      await copyText('share', url);
    } catch (err) {
      setShareError(err.message || 'Could not create share link.');
    }
  }

  function changeRate(next) {
    setRate(next);
    if (speaking) startSpeaking(next);
  }

  function handleSpeak() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speaking && paused) {
      synth.resume();
      setPaused(false);
      return;
    }
    if (speaking) {
      synth.pause();
      setPaused(true);
      return;
    }
    startSpeaking(rate);
  }

  function startSpeaking(speed) {
    const synth = window.speechSynthesis;
    if (utterRef.current) { utterRef.current.onend = null; utterRef.current.onerror = null; }
    synth.cancel();
    const spoken = briefToMarkdown(brief, result?.readiness, false).replace(/[#*`]/g, '');
    const utter = new SpeechSynthesisUtterance(spoken);
    utterRef.current = utter;
    utter.rate = speed;
    utter.onend = () => { setSpeaking(false); setPaused(false); };
    utter.onerror = () => { setSpeaking(false); setPaused(false); };
    synth.speak(utter);
    setSpeaking(true);
    setPaused(false);
  }

  function handleStopSpeak() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setPaused(false);
  }

  function updateSectionItem(secKey, itemId, nextText) {
    onUpdateBrief({
      ...brief,
      sections: (brief.sections || []).map((sec) => (
        sec.key !== secKey
          ? sec
          : { ...sec, items: sec.items.map((it) => (it.id === itemId ? { ...it, text: nextText } : it)) }
      )),
    });
  }

  function removeSectionItem(secKey, itemId) {
    onUpdateBrief({
      ...brief,
      sections: (brief.sections || []).map((sec) => (
        sec.key !== secKey
          ? sec
          : { ...sec, items: sec.items.filter((it) => it.id !== itemId) }
      )),
      checklist: (brief.checklist || []).filter((it) => it.id !== itemId),
    });
  }

  function addSectionItem(secKey) {
    const newId = `CUSTOM-${Date.now().toString(36).toUpperCase()}`;
    onUpdateBrief({
      ...brief,
      sections: (brief.sections || []).map((sec) => (
        sec.key !== secKey
          ? sec
          : { ...sec, items: [...sec.items, { id: newId, text: '', quote: '' }] }
      )),
    });
  }

  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div
        className="no-print flex flex-col gap-2 rounded-2xl border p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={() => copyText('brief', briefToMarkdown(brief, result?.readiness, false))}
            className="btn-tactile inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            {copiedKey === 'brief' ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
            {copiedKey === 'brief' ? 'Brief copied' : 'Copy Brief'}
          </button>

          <button
            type="button"
            onClick={() => copyText('report', briefToMarkdown(brief, result?.readiness, true, result))}
            className="btn-tactile inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            {copiedKey === 'report' ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <FileText className="size-3.5" />}
            {copiedKey === 'report' ? 'Report copied' : 'Copy Full Report'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-tactile inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            <Printer className="size-3.5" aria-hidden="true" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            className="btn-tactile inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold sm:hidden"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            {copiedKey === 'share' ? <Check className="size-3.5" /> : <Share2 className="size-3.5" aria-hidden="true" />}
            {copiedKey === 'share' ? 'Link copied!' : 'Share link'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleShareLink}
          className="btn-tactile hidden min-h-11 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold sm:inline-flex"
          style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
        >
          {copiedKey === 'share' ? <Check className="size-3.5" /> : <Share2 className="size-3.5" aria-hidden="true" />}
          {copiedKey === 'share' ? 'Share link copied!' : 'Share read-only link'}
        </button>
      </div>

      {shareError && (
        <p className="no-print text-xs font-medium" role="alert" style={{ color: 'var(--conf)' }}>{shareError}</p>
      )}

      {shareUrl && (
        <div
          className="no-print rounded-xl border p-3 text-xs"
          style={{ backgroundColor: 'var(--ok-bg)', borderColor: 'var(--ok)', color: 'var(--ink)' }}
        >
          <p className="font-semibold" style={{ color: 'var(--ok)' }}>
            Read-only client brief link ready (zero server storage — compressed inside the URL hash):
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <a
              href={shareUrl}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate font-mono-code underline"
            >
              {shareUrl}
            </a>
            <button
              type="button"
              onClick={() => copyText('share', shareUrl)}
              className="min-h-8 rounded-md border px-2.5 text-xs font-medium"
              style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--paper)' }}
            >
              Copy again
            </button>
          </div>
        </div>
      )}

      {/* Listen to the Brief (Web Speech TTS) */}
      {speechAvailable && (
        <div
          className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Volume2 className="size-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            Listen to the brief
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Reading speed" className="flex items-center gap-1 rounded-lg border p-0.5 text-xs" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}>
              {[1.0, 1.2, 1.5].map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={rate === r}
                  onClick={() => changeRate(r)}
                  className="min-h-8 rounded-md px-2 font-mono-code tabular-nums"
                  style={{
                    backgroundColor: rate === r ? 'var(--btn-bg)' : 'transparent',
                    color: rate === r ? 'var(--btn-fg)' : 'var(--muted)',
                  }}
                >
                  {r.toFixed(1)}x
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSpeak}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
            >
              {speaking && !paused ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              {speaking && !paused ? 'Pause' : paused ? 'Resume' : 'Play'}
            </button>
            {speaking && (
              <button
                type="button"
                onClick={handleStopSpeak}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
              >
                <Square className="size-3" />
                Stop
              </button>
            )}
          </div>
        </div>
      )}

      {/* Editable Brief Document */}
      <article
        className="print-surface rounded-2xl border p-5 sm:p-7"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="no-print font-display text-2xl leading-tight">The brief</h2>
          <p className="no-print mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
            Edit any part of it.
          </p>
          {result?.readiness && (
            <span className="no-print font-mono-code tabular-nums text-xs" style={{ color: 'var(--faint)' }}>
              Readiness: {readinessText(result.readiness)}
            </span>
          )}
        </div>

        <h1 className="print-only font-display mt-2 text-3xl">{brief.title}</h1>
        {result?.readiness && <p className="print-only mt-1 text-xs">Readiness: {readinessText(result.readiness)}</p>}
        <p className="print-only mt-3 text-sm leading-relaxed">{brief.overview}</p>

        <label htmlFor="brief-title-input" className="sr-only">Project title</label>
        <textarea
          id="brief-title-input"
          rows={2}
          value={brief.title || ''}
          onChange={(e) => onUpdateBrief({ ...brief, title: e.target.value })}
          className="no-print font-display mt-2 w-full resize-y rounded-lg border px-2.5 py-1.5 text-2xl font-normal leading-snug sm:text-3xl"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />

        <label htmlFor="brief-overview-input" className="sr-only">Project overview</label>
        <textarea
          id="brief-overview-input"
          rows={3}
          value={brief.overview || ''}
          onChange={(e) => onUpdateBrief({ ...brief, overview: e.target.value })}
          className="no-print mt-2 w-full resize-y rounded-lg border p-2.5 text-sm leading-relaxed"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--muted)' }}
        />

        <div className="mt-6 space-y-5">
          {(brief.sections || []).map((sec) => {
            const secMarkdown = [
              `## ${sec.title}`,
              ...(sec.items || []).filter((it) => it.text?.trim()).map((it) => `- ${it.text}`),
              ...(sec.pending || []).map((p) => `- ${p.label}: ${p.value || 'TO BE CONFIRMED'}`),
            ].join('\n');
            const secCopyKey = `sec-${sec.key}`;
            return (
            <section key={sec.key} className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold" style={{ color: 'var(--accent)' }}>
                  {sec.title}
                </h3>
                <div className="no-print flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText(secCopyKey, secMarkdown)}
                    aria-label={`Copy ${sec.title}`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
                  >
                    {copiedKey === secCopyKey ? <Check className="size-3" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3" />}
                    {copiedKey === secCopyKey ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => addSectionItem(sec.key)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
                  >
                    <Plus className="size-3" />
                    Add line
                  </button>
                </div>
              </div>

              {sec.items?.length > 0 && (
                <ul className="mt-2.5 space-y-2">
                  {sec.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <input
                        type="text"
                        placeholder="Type the agreed point"
                        autoFocus={item.text === '' && item.id.startsWith('CUSTOM-')}
                        value={item.text}
                        onChange={(e) => updateSectionItem(sec.key, item.id, e.target.value)}
                        aria-label={`Edit ${sec.title} item`}
                        className="no-print min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-sm"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
                      />
                      <p className="print-only text-sm">{item.text}</p>
                      <button
                        type="button"
                        onClick={() => removeSectionItem(sec.key, item.id)}
                        aria-label="Remove brief item"
                        className="no-print inline-flex size-9 shrink-0 items-center justify-center rounded-lg border"
                        style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {sec.pending?.length > 0 && (
                <ul className="mt-2.5 space-y-2 text-sm">
                  {sec.pending.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3" style={{ color: 'var(--muted)' }}>
                      <span className="min-w-0 flex-1">{p.label}</span>
                      <span
                        className="font-mono-code shrink-0 rounded px-2 py-0.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--miss-bg)', color: 'var(--miss)' }}
                      >
                        {p.value || 'To be confirmed'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {!sec.items?.length && !sec.pending?.length && (
                <p className="mt-2 text-xs" style={{ color: 'var(--faint)' }}>
                  No items in this section yet.
                </p>
              )}
            </section>
            );
          })}

          {brief.assumptions?.length > 0 && (
            <section className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold" style={{ color: 'var(--rev)' }}>
                  Assumptions ({brief.assumptions.length})
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('sec-assumptions', ['## Assumptions (Requires Approval)', ...brief.assumptions.map((a) => `- ${typeof a === 'string' ? a : a.text} [REQUIRES APPROVAL]`)].join('\n'))}
                  className="no-print inline-flex min-h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
                >
                  {copiedKey === 'sec-assumptions' ? <Check className="size-3" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3" />}
                  {copiedKey === 'sec-assumptions' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs">
                {brief.assumptions.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2" style={{ color: 'var(--muted)' }}>
                    <span>{typeof a === 'string' ? a : a.text}</span>
                    <span
                      className="font-mono-code rounded px-1.5 py-0.5 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--rev-bg)', color: 'var(--rev)' }}
                    >
                      Requires approval
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {brief.openDecisions?.length > 0 && (
            <section className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold" style={{ color: 'var(--vague)' }}>
                  Open decisions before kickoff ({brief.openDecisions.length})
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('sec-open', ['## Open Decisions', ...brief.openDecisions.map((d) => `- ${d}`)].join('\n'))}
                  className="no-print inline-flex min-h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
                >
                  {copiedKey === 'sec-open' ? <Check className="size-3" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3" />}
                  {copiedKey === 'sec-open' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {brief.openDecisions.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            </section>
          )}
        </div>
      </article>

      {/* Synced Build Prompt */}
      <section
        className="no-print rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <div>
              <h3 className="font-display text-2xl leading-tight font-normal">Prompt for a developer or AI coding tool</h3>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                {acceptedCount > 0 ? `Includes ${acceptedCount} accepted reply change${acceptedCount === 1 ? '' : 's'}.` : 'Built from confirmed facts only.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => copyText('prompt', buildPrompt)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            {copiedKey === 'prompt' ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
            {copiedKey === 'prompt' ? 'Prompt copied' : 'Copy build prompt'}
          </button>
        </div>

        <pre
            tabIndex={0}
            role="region"
            aria-label="Build prompt"
          className="font-mono-code mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border p-3.5 text-xs leading-relaxed"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          {buildPrompt}
        </pre>
      </section>
    </div>
  );
}
