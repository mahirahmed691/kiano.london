import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportError } from '@/lib/report-error'

type State = { failed: boolean }

/**
 * Last line of defence: a render error shows a quiet night page with a way back,
 * instead of a blank screen, and is reported (see lib/report-error.ts).
 * Deliberately plain: no router, providers or shared components, which may be
 * what failed.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError('render', error, { componentStack: info.componentStack ?? undefined })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="flex min-h-svh flex-col items-center justify-center bg-night px-6 text-center text-ivory">
        <p className="text-[11px] uppercase tracking-[0.28em] text-bronze">Kiano London</p>
        <h1 className="font-display mt-6 text-4xl font-light leading-[1.02] tracking-[-0.028em] md:text-5xl">
          Something went wrong.
        </h1>
        <p className="mt-6 max-w-[40ch] text-[15px] font-light leading-[1.85] text-ivory/80">
          The page did not load as it should. Your bag is kept. Please try again.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-8 text-[11px] uppercase tracking-[0.28em]">
          <button type="button" onClick={() => location.reload()} className="border-b border-bronze pb-1">
            Reload the page
          </button>
          <a href="/" className="border-b border-transparent pb-1 hover:border-ivory/40">
            The house
          </a>
        </div>
      </main>
    )
  }
}
