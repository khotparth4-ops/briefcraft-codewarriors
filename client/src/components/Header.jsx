import { useEffect, useRef } from 'react';
import { History, Moon, Sun, FileCheck2, LogIn, LogOut } from 'lucide-react';

export function Header({
  theme,
  onSetTheme,
  health,
  historyCount,
  onOpenHistory,
  onGoHome,
  user,
  firebaseReady,
  onSignIn,
  onSignOut,
}) {
  const isLive = health?.mode === 'live';
  const progressBarRef = useRef(null);

  // Native CSS animation-timeline: scroll() when available; ResizeObserver-cached fallback otherwise.
  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar) return undefined;
    const supportsNative = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline', 'scroll()');
    if (supportsNative) return undefined;

    let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let raf = 0;

    const recalcBounds = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const update = () => {
      raf = 0;
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(recalcBounds) : null;
    ro?.observe(document.documentElement);
    recalcBounds();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', recalcBounds, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', recalcBounds);
    };
  }, []);

  return (
    <header
      className="no-print sticky top-0 z-30"
      style={{
        backgroundColor: 'var(--bg)',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoHome}
            className="btn-tactile flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-left sm:gap-2"
          >
            <FileCheck2 className="size-4 shrink-0 sm:size-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="font-display text-lg font-normal sm:text-2xl">BriefReady</span>
          </button>

          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:px-2.5 sm:text-xs"
            style={{ borderColor: 'var(--line)', color: 'var(--muted)', backgroundColor: 'var(--paper)' }}
            title={isLive ? `Live AI (${health?.model})` : 'Rules-only quick check mode'}
          >
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: isLive ? 'var(--ok)' : 'var(--vague)' }}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{isLive ? 'Live AI' : 'Quick Check'}</span>
            <span className="sr-only sm:hidden">{isLive ? 'Live AI mode' : 'Quick Check mode'}</span>
          </span>

          {!user && (
            <span
              className="font-mono-code hidden rounded-full border px-2 py-0.5 text-[10px] lg:inline-flex"
              style={{ borderColor: 'var(--line)', color: 'var(--faint)', backgroundColor: 'var(--paper)' }}
            >
              Guest
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Open history drawer (${historyCount} saved)`}
            className="btn-tactile inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium sm:px-3 sm:text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
          >
            <History className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="font-mono-code tabular-nums rounded-full px-1.5 py-0.5 text-xs" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                {historyCount}
              </span>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${user.email || user.displayName} — click to sign out`}
              aria-label="Sign out"
              className="btn-tactile inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium sm:px-3 sm:text-sm"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="size-5 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden max-w-24 truncate md:inline">{user.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              title={firebaseReady ? 'Optional Google sign-in via Firebase' : 'Guest mode active — configure VITE_FIREBASE_* to enable optional Google sign-in'}
              aria-label="Sign in with Google (optional)"
              className="btn-tactile inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium sm:px-3 sm:text-sm"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
            >
              <LogIn className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}

          {/* Mobile single accessible toggle button (< 640px) — never hides pressed state */}
          <button
            type="button"
            onClick={() => onSetTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light editorial theme' : 'Switch to dark walnut theme'}
            className="btn-tactile inline-flex size-11 shrink-0 items-center justify-center rounded-full border sm:hidden"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--accent)' }}
          >
            {theme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </button>

          {/* Desktop/Tablet segmented Light/Dark brass pill toggle (>= 640px) */}
          <div className="theme-pill hidden sm:inline-flex" role="group" aria-label="Color theme">
            <button
              type="button"
              aria-label="Light editorial theme"
              aria-pressed={theme === 'light'}
              onClick={() => onSetTheme('light')}
            >
              <Sun className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Dark walnut desk theme"
              aria-pressed={theme === 'dark'}
              onClick={() => onSetTheme('dark')}
            >
              <Moon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Signature flat walnut-and-brass architectural ribbon + dedicated uncrushed 2px scroll-progress bar */}
      <div className="walnut-ribbon" aria-hidden="true" />
      <div className="scroll-progress-track" aria-hidden="true">
        <div ref={progressBarRef} className="scroll-progress-bar" />
      </div>
    </header>
  );
}
