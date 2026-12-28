import { Component, type ReactNode } from 'react';
import { CrashFallback } from './CrashFallback';
import { contextLine, pushCrash } from '../release/crash';

/**
 * The screen's own safety net (pwa-release.md §15; owner answer 9).
 *
 * A crash in the scene or a panel must not become a black page: the boundary catches it, writes the
 * error to the local buffer (and to the error service when one is configured), and offers a reload.
 * The city itself is safe — the album's autosave already ran, and nothing is written from here.
 */

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    pushCrash({ kind: 'boundary', message: error.message, stack: error.stack, context: contextLine() });
  }

  render(): ReactNode {
    if (this.state.failed) return <CrashFallback />;
    return this.props.children;
  }
}
