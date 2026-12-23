import { useState } from 'react';
import { ArrowRight, CheckSquare, Copy, Lightbulb, Plus, Check, Sparkles } from 'lucide-react';
import { copyText as copyToClipboard } from '../lib/copyText.js';
import { api } from '../lib/api.js';

export function Stage3Scope({
  result,
  brief,
  onToggleChecklist,
  suggestions,
  onSetSuggestions,
  onAddSuggestionToScope,
  addedIdeaIds,
  onNextStage,
}) {
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [ideaError, setIdeaError] = useState('');
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  const checklist = brief?.checklist || [];
  const completedCount = checklist.filter((c) => c.done).length;

  async function handleGenerateIdeas() {
    setLoadingIdeas(true);
    setIdeaError('');
    try {
      const data = await api.suggest(result.analysis, result?.lens?.id || 'web_dev');
      onSetSuggestions(data.suggestions || []);
    } catch (err) {
      const rawMsg = String(err?.message || '');
      const isUnavailable = err?.status === 503
        || /GEMINI_API_KEY|not configured|unavailable|live ai/i.test(rawMsg);
      setIdeaError(
        isUnavailable
          ? 'Optional AI feature ideas are available when Live AI is enabled on this deployment.'
          : (rawMsg || 'Could not generate optional feature ideas.'),
      );
    } finally {
      setLoadingIdeas(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Confirmed Deliverables Checklist */}
      <section
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckSquare className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--ok)' }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl leading-tight font-normal">Deliverables checklist</h2>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                Only what the client has confirmed.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="font-mono-code tabular-nums rounded-full px-2.5 py-1 text-xs font-medium"
              style={{ backgroundColor: 'var(--band)', color: 'var(--ink)' }}
            >
              {completedCount} / {checklist.length} complete
            </span>
            {checklist.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const md = checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`).join('\n');
                  try {
                    if (!await copyToClipboard(md)) return;
                    setCopiedChecklist(true);
                    setTimeout(() => setCopiedChecklist(false), 1600);
                  } catch { /* ignore */ }
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              >
                {copiedChecklist ? <Check className="size-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="size-3.5" />}
                {copiedChecklist ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
        </div>

        {checklist.length === 0 ? (
          <div
            className="mt-4 rounded-xl border p-4 text-sm"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--muted)' }}
          >
            No deliverables are confirmed yet. BriefCraft never invents checklist tasks from unconfirmed or vague text.
            Confirm the deliverables with the client (or accept a client reply in Stage 2) and they will appear here.
          </div>
        ) : (
          <>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--band)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${checklist.length ? Math.round((completedCount / checklist.length) * 100) : 0}%`,
                  backgroundColor: 'var(--ok)',
                }}
              />
            </div>

            <ul className="mt-4 space-y-2">
              {checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() => onToggleChecklist(item.id)}
                    className="mt-1 size-4 shrink-0 accent-emerald-700"
                  />
                  <label htmlFor={`chk-${item.id}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                    <span className={item.done ? 'line-through opacity-65' : 'font-medium'}>
                      {item.text}
                    </span>
                    {item.quote && (
                      <span className="mt-1 block text-xs" style={{ color: 'var(--faint)' }}>
                        Quote: &ldquo;{item.quote}&rdquo;
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Optional Feature Ideas (Strictly separate from agreed scope) */}
      <section
        className="rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="mt-1 size-5 shrink-0 self-start" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl leading-tight font-normal">Optional feature ideas</h2>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--muted)' }}>
                Kept apart from the agreed scope.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingIdeas}
            onClick={handleGenerateIdeas}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold disabled:opacity-45"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            <Sparkles className="size-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            {loadingIdeas ? 'Generating ideas…' : suggestions.length ? 'Refresh ideas' : 'Suggest optional ideas'}
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Ideas below are Phase-2 upsell or value-add suggestions only — they are NEVER added to the client&apos;s agreed scope
          unless you explicitly click &ldquo;Add to scope&rdquo;.
        </p>

        {ideaError && (
          <p className="mt-3 text-xs font-medium" role="alert" style={{ color: 'var(--conf)' }}>
            {ideaError}
          </p>
        )}

        {suggestions.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {suggestions.map((idea) => {
              const added = addedIdeaIds.includes(idea.id);
              return (
                <div
                  key={idea.id}
                  className="flex flex-col justify-between rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{idea.title}</span>
                      <span
                        className="font-mono-code shrink-0 rounded-full px-2 py-0.5 text-xs"
                        style={{ backgroundColor: 'var(--band)', color: 'var(--muted)' }}
                      >
                        {idea.effort}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {idea.rationale}
                    </p>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => onAddSuggestionToScope(idea)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold disabled:opacity-65"
                      style={{
                        borderColor: added ? 'var(--ok)' : 'var(--line)',
                        backgroundColor: added ? 'var(--ok-bg)' : 'var(--paper)',
                        color: added ? 'var(--ok)' : 'var(--ink)',
                      }}
                    >
                      {added ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                      {added ? 'Added to scope' : 'Add to scope'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNextStage}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
        >
          Next: Final brief &amp; share
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
