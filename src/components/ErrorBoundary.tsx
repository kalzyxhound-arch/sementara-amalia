import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kendala tidak terduga.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('App ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#080a1c] text-[#f5f3ff] p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#191d42] border border-white/15 p-6 text-center space-y-4 shadow-2xl">
          <h1 className="font-display text-2xl font-semibold">Ada Kendala Kecil</h1>
          <p className="text-xs text-[#c3bddf] leading-relaxed">
            Semesta Amalia mengalami gangguan saat memuat bagian ini. Ketuk tombol di bawah untuk
            memuat ulang dengan aman.
          </p>
          <p className="text-[11px] font-mono text-rose-200/90 bg-black/30 rounded-xl p-2.5 break-words">
            {this.state.errorMessage.slice(0, 220)}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full min-h-[44px] rounded-xl bg-[#f4a7c9] text-[#1b1020] text-sm font-semibold cursor-pointer"
          >
            Muat Ulang Aplikasi
          </button>
        </div>
      </div>
    );
  }
}
