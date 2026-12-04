import React from 'react';

interface Props {
  children: React.ReactNode;
  /** What to show instead when a child crashes. */
  fallback: (reset: () => void, error: Error) => React.ReactNode;
  onError?: (error: Error) => void;
  /** Changing this value clears the error (for example when the screen changes). */
  resetKey?: unknown;
}

/** Catches render errors so one broken view (for example WebGL) never blanks the whole app. */
export class ErrorBoundary extends React.Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn('ErrorBoundary caught:', error);
    this.props.onError?.(error);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    return this.state.error ? this.props.fallback(() => this.setState({ error: null }), this.state.error) : this.props.children;
  }
}
