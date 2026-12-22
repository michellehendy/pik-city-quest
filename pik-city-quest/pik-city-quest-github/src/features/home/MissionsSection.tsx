import { Check, Clock, Lock, MapPin, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import type { Mission } from '../../types/home'
import { btnPrimary, Chip, CoverImage, DifficultyChip, DragRail, KIND_ICON, KindChip, linkText, QueryBoundary, Section, Skeleton, StatusBadge, useLocalized } from './ui'
import { railClass } from './ExploreSection'

export function MissionCard({ m, rail = false }: { m: Mission; rail?: boolean }) {
  const { t } = useTranslation()
  const { tr, n } = useLocalized()
  const dim = m.status === 'expired' || m.status === 'locked'

  async function start() {
    window.dispatchEvent(new CustomEvent('pik:play', { detail: m.id }))
  }

  const Tag = rail ? 'div' : 'li'
  return (
    <Tag className={`rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line transition hover:shadow-md motion-safe:hover:-translate-y-0.5 ${rail ? 'flex w-[17rem] shrink-0 snap-start flex-col gap-2.5 md:w-auto' : 'flex gap-3'} ${dim ? 'opacity-80' : ''}`}>
      <Link to={`/missions/${m.id}`} aria-label={tr(m.name)} className="shrink-0">
        <CoverImage cover={m.cover} Icon={KIND_ICON[m.kind]} className={rail ? 'h-32 w-full rounded-xl' : 'h-24 w-24 rounded-xl'} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-extrabold leading-tight text-ink"><Link to={`/missions/${m.id}`} className="hover:underline">{tr(m.name)}</Link></h3>
          <StatusBadge s={m.status} />
        </div>
        <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{tr(m.description)}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <Chip icon={<MapPin className="h-3 w-3" aria-hidden="true" />}>{m.destinationName}</Chip>
          <KindChip kind={m.kind} />
          <Chip tone="bg-gold/25 text-ink" icon={<Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />}>+{n(m.xp)} XP</Chip>
          <Chip tone={m.paid ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900'}>{t(m.paid ? 'home.missions.paid' : 'home.missions.free')}</Chip>
          {!rail && <DifficultyChip d={m.difficulty} />}
          <Chip icon={<Clock className="h-3 w-3" aria-hidden="true" />}>{t('home.missions.minutes', { count: m.minutes })}</Chip>
        </div>
        <div className="mt-2">
          {m.status === 'available' && <button type="button" onClick={start} className={btnPrimary + ' !min-h-11'}>{t('home.missions.start')}</button>}
          {m.status === 'in_progress' && <Link to={`/missions/${m.id}`} className={btnPrimary + ' !min-h-11'}>{t('home.missions.continue')}</Link>}
          {m.status === 'completed' && <p className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-emerald-50 text-sm font-extrabold text-emerald-800"><Check className="h-4 w-4" aria-hidden="true" />{t('home.missions.done')}</p>}
          {(m.status === 'locked' || m.status === 'expired') && (
            <p className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-slate-100 px-2 text-center text-xs font-extrabold text-slate-600">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{m.status === 'locked' && m.lockedHint === 'weekends' ? t('home.missions.hintWeekends') : m.status === 'locked' && m.lockedHint === 'season' ? t('home.missions.hintSeason') : t(`home.missions.${m.status}`)}
            </p>
          )}
        </div>
      </div>
    </Tag>
  )
}

export function MissionsSection({ missions }: { missions: UseQueryResult<Mission[]> }) {
  const { t } = useTranslation()
  return (
    <Section id="missions-h" title={t('home.missions.title')} sub={t('home.missions.sub')}>
      <QueryBoundary query={missions} skeleton={<div className="grid gap-3 md:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}>
        {(list) => list.length === 0 ? (
          <div className="rounded-2xl bg-white p-5 text-center ring-1 ring-line">
            <p className="text-sm text-ink-muted">{t('home.missions.empty')}</p>
            <Link to="/quests" className={linkText}>{t('home.missions.emptyCta')}</Link>
          </div>
        ) : <DragRail className={`${railClass} -mx-4 md:mx-0 md:px-0 md:grid-cols-2`} label={t("home.missions.title")}>{list.map((m) => <MissionCard key={m.id} m={m} rail />)}</DragRail>}
      </QueryBoundary>
      <div className="mt-2 text-center"><Link to="/missions" className={linkText}>{t('home.missions.viewAll')}</Link></div>
    </Section>
  )
}
