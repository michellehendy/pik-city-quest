import type { ReactNode } from 'react'
import { Spinner } from '../../components/Spinner'

export function PrimaryButton({ children, loading, disabled, onClick }:
  { children: ReactNode; loading?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || loading} aria-busy={loading}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-lg font-bold text-primary-contrast shadow-lg shadow-primary/30 transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none">
      {loading && <Spinner />}
      <span>{children}</span>
    </button>
  )
}

export function TextButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="min-h-11 rounded-full px-4 text-base font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-50">
      {children}
    </button>
  )
}
