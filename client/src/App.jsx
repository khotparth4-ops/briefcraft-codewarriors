import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header.jsx';
import { LandingView } from './components/LandingView.jsx';
import { WorkspaceView } from './components/WorkspaceView.jsx';
import { ReviewingModal } from './components/ReviewingModal.jsx';
import { HistoryDrawer } from './components/HistoryDrawer.jsx';
import { SharedBriefView } from './components/SharedBriefView.jsx';
import { api } from './lib/api.js';
import { loadHistory, saveSession, deleteSession, clearHistory } from './lib/storage.js';
import { isFirebaseConfigured, subscribeAuth, signInWithGoogle, signOutUser } from './lib/firebaseAuth.js';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('br-cw-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [route, setRoute] = useState(() => ({
    pathname: window.location.pathname,
    hash: window.location.hash,
  }));
  const [health, setHealth] = useState(null);
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState('');
  const [history, setHistory] = useState(() => loadHistory());
  const [historyOpen, setHistoryOpen] = useState(false);

  // Composer state
  const [requestText, setRequestText] = useState('');
  const [domain, setDomain] = useState('auto');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The review being shown: its text, then the server's result once it arrives.
  const [review, setReview] = useState(null);
  const runRef = useRef(0);

  // Active workspace session state
  const [session, setSession] = useState(null);
  const [stage, setStage] = useState(1);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('br-cw-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.view = session ? 'workspace' : 'landing';
  }, [session]);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ mode: 'quick_check' }));
  }, []);

  useEffect(() => subscribeAuth(setUser), []);

  useEffect(() => {
    const sync = () => setRoute({ pathname: window.location.pathname, hash: window.location.hash });
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const persistSession = useCallback((nextSession) => {
    setSession(nextSession);
    if (nextSession) {
      setHistory(saveSession(nextSession));
    }
  }, []);

  async function runAnalysis(textToUse = requestText, domainToUse = domain) {
    const clean = textToUse.trim();
    if (clean.length < 20) {
      setError('Please enter at least 20 characters so BriefCraft has enough detail to review.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    runRef.current += 1;
    const run = runRef.current;
    setReview({ run, text: clean, domain: domainToUse, result: null });
    try {
      const result = await api.analyse(clean, domainToUse);
      if (run === runRef.current) setReview((r) => (r ? { ...r, result } : r));
    } catch (err) {
      if (run !== runRef.current) return;
      setError(err.message || 'Could not review the request. Please try again.');
      closeReview();
    }
  }

  function closeReview() {
    runRef.current += 1;
    setReview(null);
    setIsSubmitting(false);
  }

  // Opens the workspace once the steps have played, or as soon as the visitor skips them.
  function openResult() {
    const { result, text, domain: reviewedAs } = review;
    persistSession({
      id: result.id,
      createdAt: result.createdAt,
      requestText: text,
      domain: reviewedAs,
      result,
      brief: result.brief,
      questions: result.questions || [],
      scopeChecks: [],
      suggestions: [],
      addedIdeaIds: [],
    });
    setStage(1);
    closeReview();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleToggleQuestion(qId) {
    if (!session) return;
    persistSession({
      ...session,
      questions: session.questions.map((q) => (q.id === qId ? { ...q, selected: !q.selected } : q)),
    });
  }

  function handleSelectAllQuestions(selected) {
    if (!session) return;
    persistSession({
      ...session,
      questions: session.questions.map((q) => ({ ...q, selected })),
    });
  }

  function handleAddScopeCheck(sc) {
    if (!session) return;
    persistSession({
      ...session,
      scopeChecks: [...(session.scopeChecks || []), sc],
    });
  }

  function handleDecideChange(scopeCheckId, changeId, decision) {
    if (!session) return;
    const nextChecks = (session.scopeChecks || []).map((sc) => (
      sc.id !== scopeCheckId
        ? sc
        : { ...sc, decisions: { ...(sc.decisions || {}), [changeId]: decision } }
    ));

    // Sync accepted changes cleanly into the editable brief's deliverables section
    const targetCheck = nextChecks.find((sc) => sc.id === scopeCheckId);
    const targetChange = targetCheck?.response?.changes?.find((c) => c.id === changeId);
    let nextBrief = session.brief;

    if (targetChange && nextBrief) {
      const itemId = `REPLY-${scopeCheckId}-${changeId}`;
      const sections = (nextBrief.sections || []).map((sec, idx) => {
        if (idx !== 0) return sec;
        const filtered = (sec.items || []).filter((it) => it.id !== itemId);
        if (decision === 'accepted' && targetChange.type !== 'removed') {
          filtered.push({
            id: itemId,
            text: `[Accepted reply] ${targetChange.title}: ${targetChange.detail}`,
            quote: targetChange.evidence?.[0]?.quote || '',
          });
        }
        return { ...sec, items: filtered };
      });
      nextBrief = { ...nextBrief, sections };
    }

    persistSession({ ...session, scopeChecks: nextChecks, brief: nextBrief });
  }

  function handleToggleChecklist(itemId) {
    if (!session) return;
    const nextBrief = {
      ...session.brief,
      checklist: (session.brief?.checklist || []).map((item) => (
        item.id === itemId ? { ...item, done: !item.done } : item
      )),
    };
    persistSession({ ...session, brief: nextBrief });
  }

  function handleSetSuggestions(suggestions) {
    if (!session) return;
    persistSession({ ...session, suggestions });
  }

  function handleAddSuggestionToScope(idea) {
    if (!session) return;
    const addedIdeaIds = session.addedIdeaIds || [];
    if (addedIdeaIds.includes(idea.id)) return;

    const newItemId = `OPT-${idea.id}`;
    const sections = (session.brief?.sections || []).map((sec, idx) => (
      idx === 0
        ? {
            ...sec,
            items: [
              ...(sec.items || []),
              { id: newItemId, text: `[Optional idea added] ${idea.title} — ${idea.rationale}`, quote: '' },
            ],
          }
        : sec
    ));
    const checklist = [
      ...(session.brief?.checklist || []),
      { id: newItemId, text: `${idea.title} (optional addition)`, quote: '', done: false },
    ];

    persistSession({
      ...session,
      addedIdeaIds: [...addedIdeaIds, idea.id],
      brief: { ...session.brief, sections, checklist },
    });
  }

  function handleUpdateBrief(nextBrief) {
    if (!session) return;
    persistSession({ ...session, brief: nextBrief });
  }

  function handleGoHome() {
    if (route.pathname.startsWith('/brief')) {
      window.history.pushState({}, '', '/');
      setRoute({ pathname: '/', hash: '' });
    }
    setSession(null);
    setError('');
  }

  async function handleSignIn() {
    setAuthNotice('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthNotice(err.message || 'Sign-in could not be completed. Continuing in Guest mode.');
    }
  }

  async function handleSignOut() {
    setAuthNotice('');
    await signOutUser();
  }

  const isSharedRoute = route.pathname.startsWith('/brief');

  return (
    <div className="min-h-dvh">
      <Header
        theme={theme}
        onSetTheme={setTheme}
        health={health}
        historyCount={history.length}
        onOpenHistory={() => setHistoryOpen(true)}
        onGoHome={handleGoHome}
        user={user}
        firebaseReady={isFirebaseConfigured()}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {authNotice && (
        <div
          role="status"
          className="no-print mx-auto mt-3 flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-6"
        >
          <div
            className="flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
            style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)', color: 'var(--muted)' }}
          >
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice('')}
              className="min-h-8 shrink-0 font-semibold underline"
              style={{ color: 'var(--ink)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {isSharedRoute ? (
        <SharedBriefView hash={route.hash} onBackHome={handleGoHome} />
      ) : session ? (
        <WorkspaceView
          key={session.id}
          result={session.result}
          brief={session.brief}
          questions={session.questions}
          scopeChecks={session.scopeChecks || []}
          suggestions={session.suggestions || []}
          addedIdeaIds={session.addedIdeaIds || []}
          stage={stage}
          setStage={setStage}
          onEditRequest={() => {
            setRequestText(session.requestText);
            setDomain(session.domain || 'auto');
            setSession(null);
          }}
          onReanalyse={() => runAnalysis(session.requestText, session.domain)}
          isSubmitting={isSubmitting}
          onToggleQuestion={handleToggleQuestion}
          onSelectAllQuestions={handleSelectAllQuestions}
          onAddScopeCheck={handleAddScopeCheck}
          onDecideChange={handleDecideChange}
          onToggleChecklist={handleToggleChecklist}
          onSetSuggestions={handleSetSuggestions}
          onAddSuggestionToScope={handleAddSuggestionToScope}
          onUpdateBrief={handleUpdateBrief}
        />
      ) : (
        <LandingView
          text={requestText}
          setText={setRequestText}
          domain={domain}
          setDomain={setDomain}
          onSubmit={runAnalysis}
          error={error}
          isSubmitting={isSubmitting}
        />
      )}

      {review && (
        <ReviewingModal key={review.run} text={review.text} result={review.result} onDone={openResult} onCancel={closeReview} />
      )}

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        onSelect={(item) => {
          if (route.pathname.startsWith('/brief')) {
            window.history.pushState({}, '', '/');
            setRoute({ pathname: '/', hash: '' });
          }
          setRequestText(item.requestText || '');
          setDomain(item.domain || 'auto');
          setSession(item);
          setStage(1);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onDelete={(id) => {
          setHistory(deleteSession(id));
          if (session?.id === id) setSession(null);
        }}
        onClearAll={() => {
          setHistory(clearHistory());
          setSession(null);
        }}
      />
    </div>
  );
}

export default App;
