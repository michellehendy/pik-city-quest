import { Clock, Flag, Sparkles, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import type { Quest } from '../../types/home'
import { railClass } from './ExploreSection'
import { Chip, CoverImage, DifficultyChip, DragRail, linkText, PrimaryLink, QueryBoundary, Skeleton, StatusBadge, useLocalized } from './ui'

/** Small quest tile for the Home rail; the full card is on the Quests page. */
function QuestTile({ q }: { q: Quest }) {
  const { t } = useTranslation()
  const { tr, n } = useLocalized()
  return (
    <Link to={`/quests/${q.slug}`} className="group block w-56 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line transition hover:shadow-md">
      <div className="relative">
        <CoverImage cover={q.cover} label className="aspect-[2/1] w-full transition duration-500 group-hover:scale-105" />
        <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${q.type === 'special' ? 'bg-gold text-ink' : 'bg-white text-primary shadow'}`}>{t(`home.quests.${q.type}`)}</span>
      </div>
      <div className="p-2.5">
        <h3 className="line-clamp-2 min-h-[2.4rem] text-sm font-extrabold leading-tight text-ink">{tr(q.name)}</h3>
        <p className="mt-1 flex items-center gap-2.5 text-[11px] font-bold text-ink-muted">
          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{t('home.quest.min', { count: q.minutes })}</span>
          <span className="inline-flex items-center gap-1"><Flag className="h-3 w-3" aria-hidden="true" />{q.checkpoints.length}</span>
          <span className="inline-flex items-center gap-1 text-ink"><Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />{n(q.xp)} XP</span>
        </p>
      </div>
    </Link>
  )
}

export function QuestCard({ q, rail = false }: { q: Quest; rail?: boolean }) {
  const { t } = useTranslation()
  const { tr, n } = useLocalized()
  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line transition hover:shadow-lg motion-safe:hover:-translate-y-0.5 ${rail ? 'w-72 shrink-0 snap-start md:w-auto' : ''}`}>
      <div className="relative">
        <CoverImage cover={q.cover} label className="aspect-[16/9] w-full" />
        {q.status && q.status !== 'available' && <span className="absolute right-3 top-3"><StatusBadge s={q.status === 'completed' ? 'completed' : 'in_progress'} /></span>}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide ${q.type === 'special' ? 'bg-gold text-ink' : 'bg-white text-ink'}`}>
          {t(`home.quests.${q.type}`)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3">
        {q.recommended && <div className="mb-1"><Chip tone="bg-aqua/25 text-primary" icon={<Sparkles className="h-3 w-3" aria-hidden="true" />}>{t('home.quests.recommended')}</Chip></div>}
        <h3 className="text-base font-extrabold leading-tight text-ink">{tr(q.name)}</h3>
        <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{tr(q.description)}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {q.seasonLabel && <Chip tone={q.inSeason ? 'bg-gold/30 text-ink' : 'bg-slate-200 text-slate-700'}>{t('home.quests.seasonal', { label: q.seasonLabel })}{q.inSeason ? '' : ` · ${t('home.quests.outOfSeason')}`}</Chip>}
          <DifficultyChip d={q.difficulty} />
          <Chip icon={<Clock className="h-3 w-3" aria-hidden="true" />}>{t('home.quest.min', { count: q.minutes })}</Chip>
          <Chip icon={<Flag className="h-3 w-3" aria-hidden="true" />}>{t('home.quests.checkpoints', { count: q.checkpoints.length })}</Chip>
          <Chip tone="bg-gold/25 text-ink" icon={<Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />}>{n(q.xp)} XP</Chip>
        </div>
        <div className="mt-auto pt-3"><PrimaryLink to={`/quests/${q.slug}`}>{t('home.quests.view')}</PrimaryLink></div>
      </div>
    </article>
  )
}

export function QuestsSection({ quests }: { quests: UseQueryResult<Quest[]> }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="pq-h" className="pt-6">
      <div className="px-4">
        <h2 id="pq-h" className="text-xl font-extrabold leading-tight text-ink">{t('home.quests.title')}</h2>
        <p className="mt-0.5 text-sm text-ink-muted">{t('home.quests.sub')}</p>
      </div>
      <div className="mt-3">
        <QueryBoundary query={quests} skeleton={<div className="flex gap-3 px-4"><Skeleton className="h-36 w-56 shrink-0" /></div>}>
          {(list) => list.length === 0 ? <p className="px-4 text-sm text-ink-muted">{t('home.quests.empty')}</p> : (
            <DragRail className={`${railClass} md:grid-cols-3 lg:grid-cols-4`} label={t('home.quests.title')}>
              {list.slice(0, 8).map((q) => <QuestTile key={q.id} q={q} />)}
            </DragRail>
          )}
        </QueryBoundary>
      </div>
      <div className="text-center"><Link to="/quests" className={linkText}>{t('home.quests.viewAll')}</Link></div>
    </section>
  )
}
