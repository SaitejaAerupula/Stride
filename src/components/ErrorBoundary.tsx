import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', details: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something unexpected interrupted your session.';
    let details: string | null = error.message;

    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('quota')) {
          message =
            'Daily Firestore quota limit reached. Quota resets at midnight Pacific time.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          message = 'Access denied by Firestore security rules for this operation.';
        } else {
          message = parsed.error;
        }
        details = `${parsed.operationType?.toUpperCase() || 'OP'} on ${parsed.path || 'unknown path'}`;
      }
    } catch {
      // Non-JSON error message
    }

    return { hasError: true, message, details };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', details: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Unable to complete request
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              {this.state.message}
            </p>
            {this.state.details && (
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 rounded-lg px-3 py-2 mb-6 break-all">
                {this.state.details}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-800 dark:hover:bg-white transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload StridePulse
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
