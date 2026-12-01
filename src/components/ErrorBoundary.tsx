import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Planet Z Mart UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center space-y-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
              Planet Z Mart
            </p>
            <h1 className="font-display text-2xl font-bold text-[#0B132B]">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-600">
              An unexpected display issue occurred. Refresh the page to continue shopping.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Return Home
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 border border-slate-300 text-[#0B132B] text-xs font-semibold rounded-md"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
