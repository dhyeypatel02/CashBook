import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred in the cashbook.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.error}${
          parsed.path ? ` (${parsed.operationType || 'op'} on ${parsed.path})` : ''
        }`;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, errorMessage: readable };
  }

  override componentDidCatch(error: Error): void {
    console.error('Cashbook ErrorBoundary caught:', error);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121210] flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] p-8">
            <div className="flex items-start gap-3 mb-4">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] dark:text-[#F87171] shrink-0 mt-0.5" />
              <div>
                <h1 className="text-lg font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Unable to Load Cashbook Ledger
                </h1>
                <p className="text-sm text-[#71717A] dark:text-[#A1A19A] mt-1">
                  A data or permission error interrupted your session.
                </p>
              </div>
            </div>
            <div className="bg-[#FEF2F2] dark:bg-[#2B1617] border border-[#FECACA] dark:border-[#5C2325] p-3.5 text-xs font-mono text-[#B91C1C] dark:text-[#F87171] break-words mb-6">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Cashbook
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
