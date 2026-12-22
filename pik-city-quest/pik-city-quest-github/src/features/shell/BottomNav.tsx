import { Compass, House, Map as MapIcon, UserRound, type LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BRAND, NAV_ICONS, type NavKey } from '../../brand/assets'

export const NAV_ITEMS: { key: NavKey; to: string; Fallback: LucideIcon; match: string[] }[] = [
  { key: 'home', to: '/home', Fallback: House, match: ['/home', '/areas'] },
  { key: 'quests', to: '/quests', Fallback: Compass, match: ['/quests', '/missions'] },
  { key: 'map', to: '/map', Fallback: MapIcon, match: ['/map'] },
  { key: 'profile', to: '/profile', Fallback: UserRound, match: ['/profile', '/leaderboard'] },
]

export const isActive = (pathname: string, match: string[]) => match.some((m) => pathname === m || pathname.startsWith(m + '/'))

export function BottomNav() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <nav aria-label={t('nav.main')} className="shrink-0 border-t lg:hidden border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ key, to, Fallback, match }) => {
          const active = match.some((m) => pathname === m || pathname.startsWith(m + '/'))
          const png = NAV_ICONS[key]
          return (
            <li key={key}>
              <Link to={to} aria-current={active ? 'page' : undefined} className="group relative flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5">
                <span aria-hidden="true" className={`absolute top-0 h-1 rounded-b-full bg-primary transition-all duration-300 ${active ? 'w-8' : 'w-0'}`} />
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-200 motion-reduce:transition-none ${active ? 'anim-bounce' : 'opacity-70 group-hover:opacity-100 group-active:scale-95'}`}>
                  {active && key === 'home'
                    ? <img src={BRAND.piko} alt="" width={36} height={36} className="h-9 w-9 object-contain drop-shadow" />
                    : active
                      /* 3D-style active icon (CSS stand-in until 3D artwork is supplied) */
                      ? <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-b from-aqua via-secondary to-primary shadow-[0_2px_0_#067a92,0_4px_6px_rgba(9,150,180,0.35)] ring-1 ring-white/60"><Fallback className="h-5 w-5 text-white drop-shadow" strokeWidth={2.5} aria-hidden="true" /></span>
                      : png
                        ? <img src={png} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                        : <Fallback className="h-[22px] w-[22px] text-ink-muted" strokeWidth={2} aria-hidden="true" />}
                </span>
                <span className={`text-[11px] leading-none ${active ? 'font-bold text-primary' : 'font-medium text-ink-muted'}`}>{t(`nav.${key}`)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
