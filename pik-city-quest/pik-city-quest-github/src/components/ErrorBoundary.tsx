import { Component, type ReactNode } from 'react'

type S = { err: Error | null }

/** Shows a recovery screen instead of a blank page if a screen crashes or a lazy chunk fails to load. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, S> {
  state: S = { err: null }
  static getDerivedStateFromError(err: Error): S { return { err } }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.err && prev.resetKey !== this.props.resetKey) this.setState({ err: null })
  }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div role="alert" className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg font-semibold text-slate-800">Something went wrong on this page</p>
        <p className="text-sm text-slate-600">{this.state.err.message}</p>
        <button className="rounded-full bg-sky-500 px-5 py-2 font-semibold text-white" onClick={() => this.setState({ err: null })}>Try again</button>
        <button className="text-sm text-slate-500 underline" onClick={() => location.reload()}>Reload app</button>
      </div>
    )
  }
}
