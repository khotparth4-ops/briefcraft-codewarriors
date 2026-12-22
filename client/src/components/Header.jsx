import { History, Moon, Sun, FileCheck2, LogIn, LogOut } from 'lucide-react';

export function Header({
  theme,
  onToggleTheme,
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

  return (
    <header
      className="no-print sticky top-0 z-30 border-b backdrop-blur-sm"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 92%, transparent)', borderColor: 'var(--line)' }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoHome}
            className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-left transition-opacity hover:opacity-80"
          >
            <FileCheck2 className="size-5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="font-display text-lg font-medium sm:text-xl">BriefReady</span>
          </button>
          <span
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium md:inline-flex"
            style={{ borderColor: 'var(--line)', color: 'var(--muted)', backgroundColor: 'var(--paper)' }}
            title={isLive ? `Live AI (${health?.model})` : 'Rules-only quick check mode'}
          >
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: isLive ? 'var(--ok)' : 'var(--vague)' }}
              aria-hidden="true"
            />
            {isLive ? 'Live AI' : 'Quick Check'}
          </span>
          {!user && (
            <span
              className="font-mono-code hidden rounded-full border px-2 py-0.5 text-[10px] uppercase lg:inline-flex"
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
            aria-label="Open history drawer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors sm:px-3"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
          >
            <History className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="tabular-nums rounded-full px-1.5 py-0.5 text-xs" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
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
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="size-5 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              <span className="hidden max-w-24 truncate md:inline">{user.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              title={firebaseReady ? 'Optional Google sign-in via Firebase' : 'Guest mode active — configure VITE_FIREBASE_* to enable optional Google sign-in'}
              aria-label="Sign in with Google (optional)"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
            >
              <LogIn className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex size-11 items-center justify-center rounded-lg border transition-colors"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
          >
            {theme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
