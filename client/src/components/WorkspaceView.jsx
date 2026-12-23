import { useState } from 'react';
import { Edit3, RefreshCw } from 'lucide-react';
import { OriginalRequestPanel } from './OriginalRequestPanel.jsx';
import { Stage1Understood } from './Stage1Understood.jsx';
import { Stage2Clarify } from './Stage2Clarify.jsx';
import { Stage3Scope } from './Stage3Scope.jsx';
import { Stage4Brief } from './Stage4Brief.jsx';

export function WorkspaceView({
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
  onToggleChecklist,
  onSetSuggestions,
  onAddSuggestionToScope,
  onUpdateBrief,
}) {
  const [activeItemId, setActiveItemId] = useState(null);

  const openCount = (result?.analysis?.requirements || []).filter((r) => r.status !== 'confirmed').length
    + (result?.analysis?.contradictions || []).length;

  const tabs = [
    { id: 1, num: '1', label: 'Understood' },
    { id: 2, num: '2', label: 'Clarify', badge: openCount },
    { id: 3, num: '3', label: 'Scope & Ideas' },
    { id: 4, num: '4', label: 'Final Brief' },
  ];

  function handleSelectHighlight(mark) {
    setActiveItemId(mark.id);
    if (stage !== 1) setStage(1);
    requestAnimationFrame(() => {
      const el = document.getElementById(`review-item-${mark.id}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  return (
    <main className="mx-auto max-w-6xl px-3 pb-16 pt-5 sm:px-6">
      {/* Workspace Header Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono-code text-[11px] uppercase" style={{ color: 'var(--accent)' }}>
            Review #{result?.id} · {result?.lens?.name}
          </p>
          <h1 className="font-display truncate text-2xl font-normal sm:text-3xl">
            {brief?.title || result?.analysis?.projectTitle || 'Project Brief'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditRequest}
            className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
          >
            <Edit3 className="size-3.5" aria-hidden="true" />
            Edit request
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onReanalyse}
            className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold disabled:opacity-45"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
          >
            <RefreshCw className={`size-3.5 ${isSubmitting ? 'animate-spin' : ''}`} aria-hidden="true" />
            Re-analyse
          </button>
        </div>
      </div>

      {/* 4-Stage Navigation Tabs */}
      <nav
        aria-label="Brief review stages"
        className="no-print mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {tabs.map((t) => {
          const active = stage === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => setStage(t.id)}
              className="btn-tactile flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold sm:text-sm"
              style={{
                backgroundColor: active ? 'var(--btn-bg)' : 'var(--paper)',
                color: active ? 'var(--btn-fg)' : 'var(--ink)',
                borderColor: active ? 'var(--btn-bg)' : 'var(--line)',
                boxShadow: active ? 'inset 0 -2px 0 var(--accent-hi)' : 'none',
              }}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-mono-code tabular-nums opacity-75">{t.num}</span>
                <span className="truncate">{t.label}</span>
              </span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  className="font-mono-code tabular-nums shrink-0 rounded-full px-1.5 py-0.5 text-[11px]"
                  style={{
                    backgroundColor: active ? 'rgb(255 255 255 / 0.18)' : 'var(--vague-bg)',
                    color: active ? 'var(--btn-fg)' : 'var(--vague)',
                  }}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main 2-column Workspace */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0">
          {stage === 1 && (
            <Stage1Understood
              result={result}
              activeItemId={activeItemId}
              onSelectItem={setActiveItemId}
              onNextStage={() => setStage(2)}
            />
          )}
          {stage === 2 && (
            <Stage2Clarify
              result={result}
              questions={questions}
              onToggleQuestion={onToggleQuestion}
              onSelectAllQuestions={onSelectAllQuestions}
              scopeChecks={scopeChecks}
              onAddScopeCheck={onAddScopeCheck}
              onDecideChange={onDecideChange}
              onNextStage={() => setStage(3)}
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
              onNextStage={() => setStage(4)}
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
      </div>
    </main>
  );
}
