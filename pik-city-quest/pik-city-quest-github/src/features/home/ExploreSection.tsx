import { CircleHelp, ExternalLink, Layers, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import { INTEREST_STYLE } from '../onboarding/interests'
import type { Area, Destination } from '../../types/home'
import { Chip, CoverImage, linkText, DragRail, QueryBoundary, Skeleton, useLocalized } from './ui'

/** Outbound link only when a verified exact destination page exists; otherwise a labelled, disabled state. */
export function VisitButton({ d, compact = false }: { d: Destination; compact?: boolean }) {
  const { t } = useTranslation()
  return d.websiteUrl ? (
    <a href={d.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t('home.explore.visit')}: ${d.name} (${t('home.explore.externalHint')})`}
      className={`flex items-center justify-center gap-1.5 rounded-full border-2 border-primary font-extrabold text-primary hover:bg-aqua/15 ${compact ? 'min-h-8 w-fit border px-2.5 text-[11px]' : 'min-h-11 text-sm'}`}>
      {t('home.explore.visit')}<ExternalLink className={compact ? 'h-3 w-3' : 'h-4 w-4'} aria-hidden="true" />
    </a>
  ) : (
    <button type="button" disabled className={`flex cursor-not-allowed items-center justify-center rounded-full bg-slate-100 px-2 text-center text-xs font-bold text-slate-600 ${compact ? 'min-h-8 text-[11px]' : 'min-h-11 w-full'}`}>
      {t('home.explore.linkPending')}
    </button>
  )
}

/** Small tile for the Home rail: photo, name and area only. The full card (description, visit button) lives on the Destinations page. */
function DestinationTile({ d }: { d: Destination }) {
  const { t } = useTranslation()
  return (
    <Link to={`/destinations/${d.id}`} className="group block w-36 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line transition hover:shadow-md">
      <CoverImage cover={d.cover} label className="aspect-[5/4] w-full transition duration-500 group-hover:scale-105" />
      <div className="p-2">
        <h3 className="line-clamp-2 min-h-[2.1rem] text-[13px] font-extrabold leading-tight text-ink">{d.name}</h3>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-primary">{d.areaName ?? t('home.explore.areaPending')}</p>
      </div>
    </Link>
  )
}

/** Compact list card: small photo on the left, details and the website button on the right. */
export function DestinationCard({ d }: { d: Destination; rail?: boolean }) {
  const { t } = useTranslation()
  const { tr } = useLocalized()
  const Cat = d.category ? INTEREST_STYLE[d.category].Icon : null
  return (
    <article className="grid grid-cols-[6.25rem_1fr] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line transition hover:shadow-lg max-[359px]:grid-cols-1">
      <Link to={`/destinations/${d.id}`} aria-label={d.name} className="relative block min-h-[7.5rem] max-[359px]:aspect-[16/8] max-[359px]:min-h-0">
        <CoverImage cover={d.cover} label className="absolute inset-0 h-full w-full" />
      </Link>
      <div className="flex min-w-0 flex-col gap-1 p-2.5">
        <div className="flex flex-wrap gap-1">
          <Chip icon={<MapPin className="h-3 w-3" aria-hidden="true" />}>{d.areaName ?? t('home.explore.areaPending')}</Chip>
          {Cat && d.category && <Chip tone="bg-aqua/25 text-primary" icon={<Cat className="h-3 w-3" aria-hidden="true" />}>{t(`onboarding.interests.${d.category}.title`)}</Chip>}
        </div>
        <h3 className="text-[15px] font-extrabold leading-tight text-ink"><Link to={`/destinations/${d.id}`} className="hover:underline">{d.name}</Link></h3>
        <p className={`line-clamp-2 text-xs ${d.description ? 'text-ink-muted' : 'italic text-ink-muted/80'}`}>{d.description ? tr(d.description) : t('home.explore.descPending')}</p>
        <p className="text-[11px] font-semibold text-ink-muted">{t('home.explore.quests', { count: d.questCount })} · {t('home.explore.missions', { count: d.missionCount })}</p>
        <div className="mt-auto pt-1"><VisitButton d={d} compact /></div>
      </div>
    </article>
  )
}

function AreaCard({ a }: { a: Area }) {
  const { t } = useTranslation()
  const name = a.unverified ? t('home.explore.unverified') : a.name
  return (
    <Link to={`/areas/${a.id}`} className="group relative block w-44 shrink-0 snap-start overflow-hidden rounded-2xl shadow-md transition hover:shadow-xl motion-safe:hover:-translate-y-0.5 md:w-auto">
      {a.unverified
        ? <div className="flex aspect-[4/5] w-full items-start justify-center bg-gradient-to-br from-sand/70 to-aqua/40 pt-8"><CircleHelp className="h-10 w-10 text-primary/60" strokeWidth={1.4} aria-hidden="true" /></div>
        : <CoverImage cover={a.cover} className="aspect-[4/5] w-full" />}
      <div aria-hidden="true" className={`absolute inset-0 bg-gradient-to-t ${a.unverified ? 'from-primary/85 via-primary/20' : 'from-slate-950/85 via-slate-950/25'} to-transparent`} />
      <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
        <h3 className="text-base font-extrabold leading-tight">{name}</h3>
        {a.unverified && <p className="mt-0.5 text-xs text-white/90">{t('home.explore.unverifiedSub')}</p>}
                <p className="mt-0.5 text-[10px] font-bold text-white/90">
          {t('home.explore.destinations', { count: a.destinationCount })} · {t('home.explore.quests', { count: a.questCount })}
        </p>
        <span className="mt-1.5 flex min-h-8 items-center justify-center gap-1 rounded-full bg-white text-xs font-extrabold text-primary group-hover:bg-aqua/15">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />{t('home.explore.cta')}
        </span>
      </div>
    </Link>
  )
}

export const railClass = 'flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&>*]:min-w-0 md:grid md:snap-none md:overflow-visible'

export function ExploreSection({ areas, destinations }: { areas: UseQueryResult<Area[]>; destinations: UseQueryResult<Destination[]> }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="explore-h" className="pt-6">
      <div className="px-4">
        <h2 id="explore-h" className="text-xl font-extrabold leading-tight text-ink">{t('home.explore.title')}</h2>
        <p className="mt-0.5 text-sm text-ink-muted">{t('home.explore.sub')}</p>
      </div>
      <div className="mt-3">
        <QueryBoundary query={areas} skeleton={<div className="flex gap-3 px-4"><Skeleton className="h-56 w-44 shrink-0" /><Skeleton className="h-56 w-44 shrink-0" /></div>}>
          {(list) => <DragRail className={`${railClass} md:grid-cols-3 lg:grid-cols-5`} label={t('home.explore.title')}>{list.map((a) => <AreaCard key={a.id} a={a} />)}</DragRail>}
        </QueryBoundary>
      </div>
      <h3 className="mt-2 px-4 text-sm font-extrabold uppercase tracking-wide text-ink-muted">{t('home.explore.featured')}</h3>
      <div className="mt-1.5">
        <QueryBoundary query={destinations} skeleton={<div className="flex gap-3 px-4"><Skeleton className="h-36 w-36 shrink-0" /></div>}>
          {(list) => <DragRail className={`${railClass} md:grid-cols-4 lg:grid-cols-6`} label={t('home.explore.featured')}>{list.slice(0, 10).map((d) => <DestinationTile key={d.id} d={d} />)}</DragRail>}
        </QueryBoundary>
      </div>
      <div className="text-center"><Link to="/destinations" className={linkText}>{t('home.explore.viewAll')}</Link></div>
    </section>
  )
}
