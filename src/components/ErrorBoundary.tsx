import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TaskWise AI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background text-on-surface flex items-center justify-center p-gutter-lg">
          <div className="bg-surface border border-critical/40 rounded-md p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md text-center">
            <span
              className="material-symbols-outlined text-[32px] text-critical mx-auto"
              aria-hidden="true"
            >
              error
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              Terjadi Kendala Aplikasi
            </h1>
            <p className="font-body text-body-sm text-on-surface-secondary break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
