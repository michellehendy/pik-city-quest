import { Check, Clock, Flag, Star, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import type { CurrentQuestState } from '../../types/home'
import { BG } from '../../brand/assets'
import { CoverImage, DifficultyChip, PhotoBackdrop, PrimaryLink, ProgressBar, QueryBoundary, useLocalized } from './ui'


export function CurrentQuestSection({ current }: { current: UseQueryResult<CurrentQuestState> }) {
  const { t } = useTranslation()
  const { tr, n } = useLocalized()
  return (
    <section aria-labelledby="cq-h" className="px-4 pt-5">
      <h2 id="cq-h" className="sr-only">{t('home.quest.inProgress')}</h2>
      <QueryBoundary query={current} skeleton={null}>
        {(c) => {
          if (c.kind === 'active') {
            const { quest, completed, nextCheckpoint, xpEarned, remainingMinutes } = c.active
            const total = quest.checkpoints.length
            const pct = Math.round((completed / total) * 100)
            return (
              <article className="overflow-hidden rounded-3xl bg-white shadow-lg ring-2 ring-gold">
                <div className="relative">
                  <CoverImage cover={quest.cover} label className="aspect-[2.4/1] w-full" eager />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-xs font-extrabold tracking-wide text-ink">{t('home.quest.inProgress')}</span>
                  <div className="absolute bottom-2 right-3"><DifficultyChip d={quest.difficulty} /></div>
                </div>
                <div className="p-4">
                  <h3 className="text-xl font-extrabold leading-tight text-ink">{tr(quest.name)}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{tr(quest.description)}</p>
                  <div className="mt-3 flex items-center justify-between text-sm font-bold text-ink">
                    <span>{t('home.quest.progress', { done: completed, total })}</span><span>{t('home.quest.pct', { pct })}</span>
                  </div>
                  <div className="mt-1.5"><ProgressBar pct={pct} label={t('home.quest.progress', { done: completed, total })} /></div>
                  <ol aria-hidden="true" className="mt-2 flex items-center gap-1.5">
                    {quest.checkpoints.map((_, i) => (
                      <li key={i} className={`flex h-6 flex-1 items-center justify-center rounded-full text-[10px] font-extrabold ${i < completed ? 'bg-secondary text-white' : i === completed ? 'bg-gold text-ink ring-2 ring-gold/40 motion-safe:animate-pulse' : 'bg-line/60 text-ink-muted'}`}>
                        {i < completed ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-3 flex items-start gap-3 rounded-2xl bg-aqua/15 p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-white"><Flag className="h-5 w-5" aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-primary">{t('home.quest.next')}</p>
                      <p className="font-extrabold leading-tight text-ink">{nextCheckpoint ? `${tr(nextCheckpoint.name)} · ${nextCheckpoint.destinationName}` : t('home.quest.allDone')}</p>
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-2xl bg-slate-50 p-3"><dt className="flex items-center gap-1 text-xs font-semibold text-ink-muted"><Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />{t('home.quest.xpEarned')}</dt><dd className="mt-0.5 font-extrabold text-ink">{n(xpEarned)} XP</dd></div>
                    <div className="rounded-2xl bg-slate-50 p-3"><dt className="flex items-center gap-1 text-xs font-semibold text-ink-muted"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{t('home.quest.remaining')}</dt><dd className="mt-0.5 font-extrabold text-ink">{t('home.quest.min', { count: remainingMinutes })}</dd></div>
                  </dl>
                  <div className="mt-4"><PrimaryLink to={`/quests/${quest.slug}?checkpoint=${completed + 1}`}>{t('home.quest.cont')}</PrimaryLink></div>
                </div>
              </article>
            )
          }
          if (c.kind !== 'all_done') return null // no "Ready for an adventure" box
          const done = true
          return (
            <article className="relative overflow-hidden rounded-2xl shadow-md">
              <PhotoBackdrop src={BG.lighthouseSunset} x={55} y={60} overlay="bg-gradient-to-r from-primary/95 via-primary/80 to-primary/40" />
              <div className="relative flex items-center gap-3 p-3 text-white">
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center gap-1.5 text-base font-extrabold leading-tight">{done && <Trophy className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />}{done ? t('home.quest.doneTitle') : t('home.quest.noneTitle')}</h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-white/90">{done ? t('home.quest.doneBody') : t('home.quest.noneBody')}</p>
                </div>
                <Link to="/quests" className="btn3d btn3d-light inline-flex min-h-10 shrink-0 items-center rounded-full bg-white px-4 text-xs font-extrabold tracking-wide text-primary">{done ? t('home.quest.doneCta') : t('home.quest.noneCta')}</Link>
              </div>
            </article>
          )
        }}
      </QueryBoundary>
    </section>
  )
}
