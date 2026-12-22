import type { ReactNode } from 'react'

/** Set at build time for the hosted prototype: keep the phone layout in a centred column on wide screens (no device frame). */
const MOBILE_ONLY = import.meta.env.VITE_MOBILE_ONLY === '1'

/**
 * Application shell. Normally full-viewport and responsive. With VITE_MOBILE_ONLY=1 the app is capped to a phone-width
 * column (the responsive breakpoints are also disabled at build time, see scripts/build-artifact.sh).
 */
export function AppShell({ children }: { children: ReactNode }) {
  if (MOBILE_ONLY) {
    return (
      <div className="flex h-dvh w-full justify-center bg-[#c9f0f7]">
        <div data-shell className="relative h-full w-full max-w-[430px] overflow-clip bg-surface shadow-xl [container-type:size]">{children}</div>
      </div>
    )
  }
  return <div data-shell className="relative h-dvh w-full overflow-clip bg-surface [container-type:size]">{children}</div>
}
