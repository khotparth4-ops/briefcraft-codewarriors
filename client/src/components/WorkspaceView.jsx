import { useRef, useState } from 'react';
import { Edit3, RefreshCw } from 'lucide-react';
import { OriginalRequestPanel } from './OriginalRequestPanel.jsx';
import { Stage1Understood } from './Stage1Understood.jsx';
import { Stage2Clarify } from './Stage2Clarify.jsx';
import { Stage3Scope } from './Stage3Scope.jsx';
import { ThreadLayer } from './ThreadLayer.jsx';
import { Stage4Brief } from './Stage4Brief.jsx';

export function WorkspaceView({
  error,
  result,
  brief,
  questions,
  scopeChecks,
  suggestions,
  addedIdeaIds,
  stage,
  setStage,
  onEditRequest,
  onReanalyse,
  isSubmitting,
  onToggleQuestion,
  onSelectAllQuestions,
  onAddScopeCheck,
  onDecideChange,
  emailReplies,
  onUseEmailReply,
  onToggleChecklist,
  onSetSuggestions,
  onAddSuggestionToScope,
  onUpdateBrief,
}) {
  // Start on the finding that most needs an answer, so its thread to the client's words is already drawn.
  const [activeItemId, setActiveItemId] = useState(() => (
    result?.analysis?.contradictions?.[0]?.id
    || result?.analysis?.requirements?.find((r) => r.status === 'unclear' && r.evidence?.length)?.id
    || null
  ));
  const gridRef = useRef(null);

  const openCount = (result?.analysis?.requirements || []).filter((r) => r.status !== 'confirmed').length
    + (result?.analysis?.contradictions || []).length;

  const tabs = [
    { id: 1, num: '1', label: 'Understood' },
    { id: 2, num: '2', label: 'Clarify', badge: openCount },
    { id: 3, num: '3', label: 'Scope and ideas', short: 'Scope' },
    { id: 4, num: '4', label: 'Final brief', short: 'Brief' },
  ];

  // The Next button sits at the bottom of a step, so moving on starts the next one from its top.
  function goStage(next, fromBottom = false) {
    setStage(next);
    if (fromBottom) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.querySelector('.folder-tabs button:nth-child(' + next + ')')?.focus({ preventScroll: true });
    }
  }

  function handleSelectHighlight(mark) {
    setActiveItemId(mark.id);
    const target = mark.status === 'risk' || mark.status === 'date' ? 2 : 1;
    if (stage !== target) setStage(target);
    requestAnimationFrame(() => {
      const el = document.getElementById(`review-item-${mark.id}`);
      if (el) el.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
  }

  function measureThread(host) {
    const row = activeItemId && document.getElementById(`review-item-${activeItemId}`);
    const marks = activeItemId ? gridRef.current.querySelectorAll(`[data-quote-id="${CSS.escape(activeItemId)}"]`) : [];
    if (!row || !marks.length || host.width < 960) return [];
    const from = row.getBoundingClientRect();
    const box = marks[0].closest('[data-request-text]').getBoundingClientRect();
    const color = getComputedStyle(row).getPropertyValue('--row');
    const x0 = Math.round(from.right - host.left);
    const y0 = Math.round(from.top + 28 - host.top);
    const xe = Math.round(box.left - host.left);
    const paths = [];
    for (const m of marks) {
      const r = m.getClientRects()[0];
      if (!r || r.bottom < box.top || r.top > box.bottom) continue;
      const y1 = Math.round(r.bottom - host.top);
      const id = `${activeItemId}-${paths.length}`;
      const mid = (xe - x0) * 0.55;
      paths.push({ id: `run-${id}`, d: `M${x0} ${y0}C${x0 + mid} ${y0} ${xe - mid} ${y1} ${xe} ${y1}`, color, pins: [[x0, y0], [xe, y1]] });
      paths.push({ id: `rule-${id}`, d: `M${xe} ${y1}H${Math.round(r.left - host.left)}`, color, faint: true });
    }
    return paths;
  }

  return (
    <main className="pb-16">
      <div className="no-print walnut-desk on-walnut">
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5 pt-7">
            <div className="min-w-0">
              <h1 className="font-display text-3xl leading-tight sm:text-[2.6rem]">
                {brief?.title || result?.analysis?.projectTitle || 'Project brief'}
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{result?.lens?.name}</p>
            </div>
            <div className="-ml-2 flex flex-wrap items-center">
              <button type="button" onClick={onEditRequest} className="quiet-btn">
                <Edit3 className="size-4" aria-hidden="true" />
                Edit request
              </button>
              <button type="button" disabled={isSubmitting} onClick={onReanalyse} className="quiet-btn disabled:opacity-45">
                <RefreshCw className={`size-4 ${isSubmitting ? 'animate-spin' : ''}`} aria-hidden="true" />
                Review again
              </button>
            </div>
          </div>

          {error && <p role="alert" className="pb-3" style={{ color: 'var(--thread-conflict)' }}>{error}</p>}

          <nav aria-label="Brief review stages" className="folder-tabs">
            {tabs.map((t) => (
              <button key={t.id} type="button" aria-current={stage === t.id ? 'step' : undefined} onClick={() => goStage(t.id)}>
                <span className="folder-num tabular-nums">{t.num}</span>
                <span className={t.short ? 'max-sm:hidden' : undefined}>{t.label}</span>
                {t.short && <span className="sm:hidden">{t.short}</span>}
                {t.badge > 0 && <span className="folder-count tabular-nums" aria-label={`${t.badge} open`}>{t.badge}</span>}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Main 2-column Workspace */}
      <div ref={gridRef} className="relative mx-auto mt-8 grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-14">
        <div className="min-w-0">
          {stage === 1 && (
            <Stage1Understood
              result={result}
              activeItemId={activeItemId}
              onSelectItem={setActiveItemId}
              onReanalyse={onReanalyse}
              onNextStage={() => goStage(2, true)}
            />
          )}
          {stage === 2 && (
            <Stage2Clarify
              result={result}
              emailReplies={emailReplies}
              onUseEmailReply={onUseEmailReply}
              activeItemId={activeItemId}
              onSelectItem={setActiveItemId}
              questions={questions}
              onToggleQuestion={onToggleQuestion}
              onSelectAllQuestions={onSelectAllQuestions}
              scopeChecks={scopeChecks}
              onAddScopeCheck={onAddScopeCheck}
              onDecideChange={onDecideChange}
              onNextStage={() => goStage(3, true)}
            />
          )}
          {stage === 3 && (
            <Stage3Scope
              result={result}
              brief={brief}
              onToggleChecklist={onToggleChecklist}
              suggestions={suggestions}
              onSetSuggestions={onSetSuggestions}
              onAddSuggestionToScope={onAddSuggestionToScope}
              addedIdeaIds={addedIdeaIds}
              onNextStage={() => goStage(4, true)}
            />
          )}
          {stage === 4 && (
            <Stage4Brief
              result={result}
              brief={brief}
              onUpdateBrief={onUpdateBrief}
              scopeChecks={scopeChecks}
            />
          )}
        </div>

        <OriginalRequestPanel
          result={result}
          activeItemId={activeItemId}
          onSelectHighlight={handleSelectHighlight}
        />
        <ThreadLayer hostRef={gridRef} measure={measureThread} version={`${stage}|${activeItemId}`} className="thread-on-paper" />
      </div>
    </main>
  );
}
