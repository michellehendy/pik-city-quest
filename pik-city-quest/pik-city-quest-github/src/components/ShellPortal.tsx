import { createPortal } from 'react-dom'

/** Renders overlays at the app shell root, so they cover the header and bottom nav and stay inside the mobile column. */
export function ShellPortal({ children }: { children: React.ReactNode }) {
  const root = typeof document !== 'undefined' ? document.querySelector('[data-shell]') : null
  return root ? createPortal(children, root) : <>{children}</>
}
