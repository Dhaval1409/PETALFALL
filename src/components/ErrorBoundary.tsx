import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing your game profile.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendly = `Sync notice: ${parsed.error}`;
        }
      } catch {
        friendly = this.state.message || friendly;
      }

      return (
        <div className="w-screen h-screen bg-[#090c14] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111624] border border-amber-500/30 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-amber-400">Session Recovery</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
            >
              Reload Lobby
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
