import { useEffect, useState } from 'react';
import { Printer, ArrowLeft, AlertCircle } from 'lucide-react';
import { decodeBriefHash } from '../lib/briefLink.js';

export function SharedBriefView({ hash, onBackHome }) {
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    decodeBriefHash(hash)
      .then((data) => { if (active) { setBrief(data); setError(''); } })
      .catch((err) => { if (active) { setBrief(null); setError(err.message); } });
    return () => { active = false; };
  }, [hash]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="no-print mb-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Open BriefReady
        </button>
        {brief && (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            <Printer className="size-4" aria-hidden="true" />
            Print / Save PDF
          </button>
        )}
      </div>

      {error ? (
        <div
          className="rounded-2xl border p-6"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--conf)' }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" style={{ color: 'var(--conf)' }} aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-normal">This brief link cannot be opened</h1>
              <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>{error}</p>
            </div>
          </div>
        </div>
      ) : !brief ? (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>Loading shared brief…</p>
      ) : (
        <article
          className="print-surface rounded-2xl border p-6 sm:p-8"
          style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
        >
          <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
            BriefReady · Read-only shared brief
          </p>
          <h1 className="font-display mt-1 text-3xl font-normal">{brief.title}</h1>
          {brief.readiness && (
            <p className="font-mono-code tabular-nums mt-2 text-xs" style={{ color: 'var(--muted)' }}>
              Readiness: {brief.readiness.score}/100 ({brief.readiness.label})
            </p>
          )}
          <p className="text-pretty mt-4 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {brief.overview}
          </p>

          <div className="mt-6 space-y-5">
            {brief.sections.map((sec) => (
              <section key={sec.title} className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
                <h2 className="text-sm font-semibold uppercase" style={{ color: 'var(--accent)' }}>{sec.title}</h2>
                {sec.items.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
                    {sec.items.map((row, idx) => <li key={idx}>{row}</li>)}
                  </ul>
                )}
                {sec.pending.length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm" style={{ color: 'var(--muted)' }}>
                    {sec.pending.map(([label, val], idx) => (
                      <li key={idx}>
                        <span className="font-medium">{label}:</span>{' '}
                        <span className="font-mono-code text-xs font-semibold" style={{ color: 'var(--miss)' }}>{val}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {brief.assumptions?.length > 0 && (
              <section className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
                <h2 className="text-sm font-semibold uppercase" style={{ color: 'var(--rev)' }}>Assumptions (Requires approval)</h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--muted)' }}>
                  {brief.assumptions.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </section>
            )}

            {brief.openDecisions?.length > 0 && (
              <section className="border-t pt-4" style={{ borderColor: 'var(--line)' }}>
                <h2 className="text-sm font-semibold uppercase" style={{ color: 'var(--vague)' }}>Open decisions</h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--muted)' }}>
                  {brief.openDecisions.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
              </section>
            )}
          </div>
        </article>
      )}
    </main>
  );
}
