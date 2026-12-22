import { Coins, Sparkles, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import { BG } from '../../brand/assets'
import { useAuth } from '../auth/AuthProvider'
import { levelFor } from '../gamification/levels'
import type { UserStats } from '../../types/home'
import { Avatar, PhotoBackdrop, ProgressBar, QueryBoundary, Skeleton, useLocalized } from './ui'

export function HeroSection({ stats }: { stats: UseQueryResult<UserStats> }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { n } = useLocalized()
  const first = (user?.name ?? '').split(/\s+/)[0]
  return (
    <section aria-label={t('home.greeting', { name: first })} className="relative mx-4 mt-2 overflow-hidden rounded-3xl p-4 text-primary-contrast shadow-lg">
      <PhotoBackdrop src={BG.jettySunset} x={50} y={60} />
      <div className="relative">
        <div className="flex items-center gap-3">
          <Avatar url={user?.avatarUrl} size="h-14 w-14" alt={t('home.avatarAlt')} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold leading-tight [text-shadow:0_1px_6px_rgb(0_0_0/0.35)]">{t('home.greeting', { name: first })}</h1>
            <p className="text-sm text-white/95 [text-shadow:0_1px_4px_rgb(0_0_0/0.35)]">{t('home.greetingSub')}</p>
          </div>
        </div>
        <QueryBoundary query={stats} skeleton={<Skeleton className="mt-4 h-24 bg-white/20" />}>
          {(s) => {
            const lv = levelFor(s.xp)
            return (
              <div className="mt-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-gold px-2 py-1 text-xs font-extrabold tracking-wide text-ink">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />{t('home.level').toUpperCase()} {String(lv.level).padStart(2, '0')}
                    </span>
                    <p className="mt-1.5 flex items-center gap-1.5 text-lg font-extrabold leading-none">
                      <Star className="h-5 w-5 fill-gold text-gold" aria-hidden="true" />
                      {lv.next === null ? t('home.xpTotal', { xp: n(lv.xp) }) : t('home.xpOf', { xp: n(lv.xp), next: n(lv.next) })}
                    </p>
                  </div>
                  {/* XP and redeemable points are separate systems and are labelled separately. */}
                  <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-sm font-bold text-ink shadow" title={t('home.pointsLabel')}>
                    <Coins className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{n(s.points)}</span><span className="text-xs font-semibold text-ink-muted">{t('home.points')}</span>
                  </div>
                </div>
                <div className="mt-3"><ProgressBar pct={lv.pct} label={t('home.level')} tone="bg-gold" track="bg-white/35" /></div>
                <p className="mt-1.5 text-xs font-semibold text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.4)]">
                  {lv.next === null ? t('home.maxLevel') : t('home.toNext', { xp: n(lv.remaining), level: lv.level + 1 })}
                </p>
              </div>
            )
          }}
        </QueryBoundary>
      </div>
    </section>
  )
}
