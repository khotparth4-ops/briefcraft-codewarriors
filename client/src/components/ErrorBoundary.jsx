import { Component } from 'react';

/** If a screen fails, the visitor gets a way back instead of a blank page. Saved reviews are not touched. */
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-xl px-4 py-24">
        <h1 className="font-display text-4xl leading-tight">This screen could not be shown.</h1>
        <p className="mt-3" style={{ color: 'var(--muted)' }}>Your saved reviews are still in this browser, under History.</p>
        <a href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg px-5 font-semibold" style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}>
          Back to the start
        </a>
      </main>
    );
  }
}
