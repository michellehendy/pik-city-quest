import { X } from 'lucide-react'
import { useEffect } from 'react'
import { ShellPortal } from './ShellPortal'

/** Bottom sheet on phones, centred dialog on wider screens. Esc and backdrop close it. */
export function BottomSheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [open, onClose])
  if (!open) return null
  return (
    <ShellPortal>
    <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="anim-rise relative flex max-h-[88%] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl md:rounded-3xl">
        <div className="flex items-center justify-between px-4 pb-2 pt-4"><h2 className="text-lg font-extrabold text-ink">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface"><X className="h-5 w-5" aria-hidden="true" /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="border-t border-line p-3">{footer}</div>}
      </div>
    </div>
    </ShellPortal>
  )
}
