import { useEffect, useState } from 'react';

const STEPS = [
  'Hiding emails, phone numbers and secrets',
  'Reading what the client states',
  'Matching every claim to their exact words',
  'Checking vague words, conflicts, terms and dates',
  'Putting the brief together',
];

/** The client's own letter under the lamp, with a brass rule reading down the page. */
export function ReviewingModal({ open, text = '' }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) {
      setStep(0);
      return undefined;
    }
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => clearInterval(id);
  }, [open]);

  if (!open) return null;

  return (
    <div className="reviewing" role="dialog" aria-modal="true" aria-label="Reviewing the request">
      <div className="w-full max-w-xl">
        <div className="letter-sheet reviewing-sheet" aria-hidden="true">
          <p className="font-display">{text.slice(0, 420)}</p>
          <span className="reviewing-rule" />
        </div>
        <div className="on-walnut mt-7">
          <h2 className="font-display text-3xl">Reading the request</h2>
          <p role="status" className="mt-1.5 text-base" style={{ color: 'var(--muted)' }}>{STEPS[step]}</p>
        </div>
      </div>
    </div>
  );
}
