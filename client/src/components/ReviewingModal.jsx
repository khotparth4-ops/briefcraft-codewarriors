import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

const STEPS = [
  'Masking emails, phones & secrets',
  'Extracting explicit statements & gaps',
  'Verifying every quote by character offset',
  'Running vague, conflict, terms & festival guards',
  'Assembling confirmed-only brief & readiness score',
];

export function ReviewingModal({ open }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) {
      setStep(0);
      return undefined;
    }
    const id = setInterval(() => setStep((s) => (s < STEPS.length - 1 ? s + 1 : s)), 900);
    return () => clearInterval(id);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgb(15 12 8 / 0.65)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Reviewing the request"
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-xl"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
          Live verification pipeline
        </p>
        <h2 className="font-display mt-1 text-2xl font-normal">Reviewing the request…</h2>

        <ol className="mt-5 space-y-2.5">
          {STEPS.map((label, idx) => {
            const done = idx < step;
            const current = idx === step;
            return (
              <li
                key={label}
                className="flex items-center gap-2.5 text-sm"
                style={{ color: done || current ? 'var(--ink)' : 'var(--faint)' }}
              >
                {done ? (
                  <CheckCircle2 className="size-4 shrink-0" style={{ color: 'var(--ok)' }} aria-hidden="true" />
                ) : current ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                ) : (
                  <span className="size-4 shrink-0 rounded-full border" style={{ borderColor: 'var(--line)' }} aria-hidden="true" />
                )}
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
