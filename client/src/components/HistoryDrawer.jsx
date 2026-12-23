import { useEffect, useRef, useState } from 'react';
import { X, Trash2 } from 'lucide-react';

export function HistoryDrawer({ open, onClose, history, onSelect, onDelete, onClearAll }) {
  const [confirmClear, setConfirmClear] = useState(false);
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return undefined;
    }
    // Keyboard focus moves into the drawer, stays there, and returns to where it was.
    const back = document.activeElement;
    const page = document.documentElement;
    const overflow = page.style.overflow;
    page.style.overflow = 'hidden';
    panelRef.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const all = [...panelRef.current.querySelectorAll('button')];
      const first = all[0];
      const last = all[all.length - 1];
      if (!panelRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      page.style.overflow = overflow;
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'rgb(15 12 8 / 0.5)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Previous requests"
        className="flex h-dvh w-full max-w-md flex-col border-l shadow-xl"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: 'var(--line)' }}>
          <div>
            <h2 className="font-display text-xl font-normal">Previous requests</h2>
            <p className="text-xs" style={{ color: 'var(--faint)' }}>Saved in this browser only.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="inline-flex size-11 items-center justify-center rounded-lg border"
            style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {history.length === 0 ? (
            <p className="rounded-xl border p-4 text-sm" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
              No saved reviews yet. Run a review and it will appear here automatically.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <button
                    type="button"
                    onClick={() => { onSelect(item); onClose(); }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{item.brief?.title || 'Project brief'}</span>
                      <span
                        className="font-mono-code tabular-nums shrink-0 rounded-full px-2 py-0.5 text-xs"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {item.result?.readiness?.score ?? 0}/100
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs" style={{ color: 'var(--muted)' }}>
                      {item.requestText}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: 'var(--faint)' }}>
                      {new Date(item.updatedAt || item.createdAt).toLocaleString()}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Delete ${item.brief?.title || 'saved request'}`}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:opacity-80"
                    style={{ color: 'var(--faint)' }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {history.length > 0 && (
          <div className="border-t px-5 py-3.5" style={{ borderColor: 'var(--line)' }}>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-10 text-xs font-medium underline underline-offset-4"
                style={{ color: 'var(--conf)' }}
              >
                Clear history on this browser
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border p-2.5" style={{ borderColor: 'var(--conf)', backgroundColor: 'var(--conf-bg)' }}>
                <span className="text-xs font-medium" style={{ color: 'var(--conf)' }}>Delete all saved history?</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-9 rounded-md border px-2.5 text-xs font-medium"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => { onClearAll(); setConfirmClear(false); }}
                    className="min-h-9 rounded-md px-2.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--conf)' }}
                  >
                    Confirm wipe
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
