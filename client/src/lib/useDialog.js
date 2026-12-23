import { useEffect, useRef } from 'react';

/** Keyboard focus moves into the dialog, stays there, and returns to where it was. Escape closes it. */
export function useDialog(open, onClose) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const back = document.activeElement;
    const page = document.documentElement;
    const { overflow } = page.style;
    page.style.overflow = 'hidden';
    const items = () => [...panelRef.current.querySelectorAll('button:not(:disabled), input:not([type="file"]), textarea, a[href]')];
    items()[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const all = items();
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (!panelRef.current.contains(document.activeElement) || document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      page.style.overflow = overflow;
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [open]);
  return panelRef;
}
