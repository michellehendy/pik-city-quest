import { useQuery } from '@tanstack/react-query'
import { usePersonal } from '../features/gamification/usePersonal'
import { Camera, ChevronLeft, Clock, MapPin, Star } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../features/auth/AuthProvider'
import { DestinationCard, VisitButton } from '../features/home/ExploreSection'
import { MissionCard } from '../features/home/MissionsSection'
import { QUESTS_SEED } from '../mocks/home'

const questSlug = (id: string) => QUESTS_SEED.find((q) => q.id === id)?.slug ?? ''
const questName = (id: string) => QUESTS_SEED.find((q) => q.id === id)?.name.en ?? 'Other missions'
import { QuestCard } from '../features/home/QuestsSection'
import { btnPrimary, Chip, CoverImage, DifficultyChip, KIND_ICON, KindChip, QueryBoundary, Skeleton, StatusBadge, useLocalized } from '../features/home/ui'
import { useProgressActions } from '../features/home/useHome'
import { INTEREST_STYLE } from '../features/onboarding/interests'
import { homeService } from '../services/homeService'

const wrap = 'mx-auto w-full max-w-6xl px-4 pb-8 pt-3'
function Back({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{label}</Link>
}
function Head({ title, sub, back }: { title: string; sub?: string; back?: ReactNode }) {
  return <header>{back}<h1 className="text-2xl font-extrabold leading-tight text-ink md:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-ink-muted">{sub}</p>}</header>
}
const grid = 'mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3'
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="rounded-2xl bg-white p-3 ring-1 ring-line"><dt className="text-xs font-semibold text-ink-muted">{label}</dt><dd className="mt-0.5 text-sm font-extrabold text-ink">{children}</dd></div>
}

/** Resolves ids of verified areas to their names. */
function useAreaNames() {
  const q = useQuery({ queryKey: ['areas'], queryFn: () => homeService.areas() })
  return (id: string) => q.data?.find((a) => a.id === id)?.name ?? ''
}

export function MissionsPage() {
  const { t } = useTranslation()
  const { user, interests } = useAuth()
  const q = useQuery({ queryKey: ['progress', 'allMissions', user!.id, interests.join(',')], queryFn: () => homeService.allMissions(user!.id, interests) })
  return (
    <div className={wrap}>
      <Head title={t('pages.missionsTitle')} sub={t('pages.missionsSub')} />
      <QueryBoundary query={q} skeleton={<div className="mt-4 grid gap-3 md:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}>
        {(list) => {
          const ids = [...new Set(list.map((m) => m.questId))].sort()
          return ids.map((qid) => {
            const items = list.filter((m) => m.questId === qid).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }))
            return (
              <section key={qid} className="mt-6" aria-labelledby={`mq-${qid}`}>
                <h2 id={`mq-${qid}`} className="text-lg font-extrabold text-ink">{questSlug(qid) ? <Link to={`/quests/${questSlug(qid)}`} className="hover:underline">{questName(qid)}</Link> : questName(qid)}</h2>
                <ul className="mt-2 grid gap-3 md:grid-cols-2">{items.map((m) => <MissionCard key={m.id} m={m} />)}</ul>
              </section>
            )
          })
        }}
      </QueryBoundary>
    </div>
  )
}

export function MissionDetailPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { tr, n } = useLocalized()
  const { user } = useAuth()
  const a = useProgressActions()
  const areaName = useAreaNames()
  const [msg, setMsg] = useState('')
  const q = useQuery({ queryKey: ['progress', 'mission', user!.id, id], queryFn: async () => { const r = await homeService.missionById(user!.id, id); if (!r) throw new Error('nf'); return r } })
  return (
    <div className={wrap}>
      <Back to="/missions" label={t('pages.missionsTitle')} />
      <QueryBoundary query={q} skeleton={<Skeleton className="h-72" />}>
        {(m) => (
          <article className="mt-1 overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-line lg:grid lg:grid-cols-2">
            <CoverImage cover={m.cover} label eager Icon={KIND_ICON[m.kind]} className="aspect-[16/9] w-full lg:aspect-auto lg:min-h-full" />
            <div className="p-4 md:p-6">
              <div className="flex flex-wrap gap-1"><KindChip kind={m.kind} /><StatusBadge s={m.status} /></div>
              <h1 className="mt-1 text-2xl font-extrabold leading-tight text-ink">{tr(m.name)}</h1>
              <p className="mt-1 text-xs font-bold text-ink-muted">{t('pages.missionNo', { no: m.number })} · <Link to={`/quests/${questSlug(m.questId)}`} className="text-primary hover:underline">{t('pages.partOfQuest')}</Link> · {t(m.paid ? 'home.missions.paid' : 'home.missions.free')}</p>
              {m.destinationId
                ? <Link to={`/destinations/${m.destinationId}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{m.destinationName} · {m.areaId ? areaName(m.areaId) : m.areaLabel}</Link>
                : <p className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-ink"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{m.destinationName} · {m.areaId ? areaName(m.areaId) : m.areaLabel}</p>}
              <dl className="mt-1 grid grid-cols-3 gap-2">
                <Fact label={t('pages.reward')}><span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />{n(m.xp)} XP</span></Fact>
                <Fact label={t('pages.difficulty')}><DifficultyChip d={m.difficulty} /></Fact>
                <Fact label={t('pages.duration')}><span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{t('home.missions.minutes', { count: m.minutes })}</span></Fact>
              </dl>
              <h2 className="mt-4 text-sm font-extrabold text-ink">{t('pages.instructions')}</h2>
              <p className="text-sm text-ink-muted">{tr(m.instructions)}</p>
              {m.lockedHint === 'season' && <p className="mt-2 text-sm font-bold text-amber-800">{t('home.missions.hintSeason')}</p>}
              <h2 className="mt-3 text-sm font-extrabold text-ink">{t('pages.requirements')}</h2>
              <p className="text-sm text-ink-muted">{tr(m.requirements)}</p>
              <p className="mt-3 text-xs text-ink-muted">{t('pages.ptbNote')} {t('pages.demoNote')}</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" className={btnPrimary} onClick={() => window.dispatchEvent(new CustomEvent('pik:play', { detail: m.id }))}>{t('pages.startMission')}</button>
                <button type="button" className={btnPrimary} onClick={async () => { const r = await a.completeMission(m.id); setMsg(r.awardedXp ? t('pages.awarded', { xp: r.awardedXp }) : t('pages.noReward')) }}>{t('pages.completeMission')}</button>
                {m.status === 'completed' && <button type="button" className={btnPrimary} onClick={() => window.dispatchEvent(new CustomEvent('pik:story', { detail: m.id }))}>{t('story.promptCta')}</button>}
                {m.status === 'completed' && <button type="button" className={btnPrimary} onClick={() => window.dispatchEvent(new CustomEvent('pik:addmoment', { detail: { dest: m.destinationId } }))}>{t('moments.add')}</button>}
              </div>
              <p role="status" className="mt-2 text-sm font-bold text-emerald-700">{msg}</p>
            </div>
          </article>
        )}
      </QueryBoundary>
    </div>
  )
}

export function DestinationPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { tr } = useLocalized()
  const { user, interests } = useAuth()
  const d = useQuery({ queryKey: ['destination', id], queryFn: async () => { const r = await homeService.destinationById(id); if (!r) throw new Error('nf'); return r } })
  const personal = usePersonal()
  const quests = useQuery({ queryKey: ['progress', 'allQuests', user!.id, interests.join(',')], queryFn: () => homeService.allQuests(user!.id, interests) })
  const missions = useQuery({ queryKey: ['progress', 'allMissions', user!.id, interests.join(',')], queryFn: () => homeService.allMissions(user!.id, interests) })
  return (
    <div className={wrap}>
      <Back to={d.data?.areaId ? `/areas/${d.data.areaId}` : '/destinations'} label={t('pages.destinations')} />
      <QueryBoundary query={d} skeleton={<Skeleton className="h-72" />}>
        {(dest) => {
          const Cat = dest.category ? INTEREST_STYLE[dest.category].Icon : null
          return (
            <>
              <article className="mt-1 overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-line lg:grid lg:grid-cols-2">
                <CoverImage cover={dest.cover} label eager className="aspect-[4/3] w-full lg:aspect-auto lg:min-h-full" />
                <div className="p-4 md:p-6">
                  <div className="flex flex-wrap gap-1">
                    <Chip icon={<MapPin className="h-3 w-3" aria-hidden="true" />}>{dest.areaName ?? t('pages.verifyArea')}</Chip>
                    {Cat && dest.category && <Chip tone="bg-aqua/25 text-primary" icon={<Cat className="h-3 w-3" aria-hidden="true" />}>{t(`onboarding.interests.${dest.category}.title`)}</Chip>}
                  </div>
                  <h1 className="mt-1 text-2xl font-extrabold leading-tight text-ink">{dest.name}</h1>
                  <p className={`mt-1 text-sm ${dest.description ? 'text-ink-muted' : 'italic text-ink-muted/80'}`}>{dest.description ? tr(dest.description) : t('home.explore.descPending')}</p>
                  <p className="mt-2 text-sm font-semibold text-ink-muted">{t('map.state.' + (personal.data?.snap.visits[dest.id] ? 'visited' : 'new'))} · {personal.data?.snap.visits[dest.id] ? t('map.stampGot') : t('map.stampLocked')}</p>
                  <p className="mt-1 text-sm font-semibold text-ink-muted">{t('home.explore.quests', { count: dest.questCount })} · {t('home.explore.missions', { count: dest.missionCount })}</p>
                  <div className="mt-3 max-w-xs space-y-2"><VisitButton d={dest} />
                    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pik:addmoment', { detail: { dest: dest.id } }))} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 text-sm font-extrabold text-primary"><Camera className="h-4 w-4" aria-hidden="true" />{t('moments.add')}</button></div>
                </div>
              </article>
              <h2 className="mt-6 text-lg font-extrabold text-ink">{t('pages.relatedMissions')}</h2>
              <QueryBoundary query={missions} skeleton={<Skeleton className="mt-2 h-32" />}>
                {(list) => { const l = list.filter((m) => m.destinationId === dest.id); return l.length ? <ul className="mt-2 grid gap-3 md:grid-cols-2">{l.map((m) => <MissionCard key={m.id} m={m} />)}</ul> : <p className="mt-1 text-sm text-ink-muted">{t('pages.noRelated')}</p> }}
              </QueryBoundary>
              <h2 className="mt-6 text-lg font-extrabold text-ink">{t('pages.relatedQuests')}</h2>
              <QueryBoundary query={quests} skeleton={<Skeleton className="mt-2 h-64" />}>
                {(list) => { const l = list.filter((x) => x.destinationIds.includes(dest.id)); return l.length ? <div className={grid}>{l.map((x) => <QuestCard key={x.id} q={x} />)}</div> : <p className="mt-1 text-sm text-ink-muted">{t('pages.noRelated')}</p> }}
              </QueryBoundary>
            </>
          )
        }}
      </QueryBoundary>
    </div>
  )
}

const destGrid = 'mt-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3'
export function AreaPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { interests } = useAuth()
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => homeService.areas() })
  const dest = useQuery({ queryKey: ['destinations', 'area', id, interests.join(',')], queryFn: () => homeService.destinations(interests, id) })
  const area = areas.data?.find((a) => a.id === id)
  const { user } = useAuth()
  const quests = useQuery({ queryKey: ['progress', 'allQuests', user!.id, interests.join(',')], queryFn: () => homeService.allQuests(user!.id, interests) })
  const title = id === 'unverified' ? t('home.explore.unverified') : area?.name ?? ''
  return (
    <div className={wrap}>
      <Back to="/destinations" label={t('pages.destinations')} />
      <Head title={title} sub={id === 'unverified' ? t('home.explore.unverifiedSub') : undefined} />
      <QueryBoundary query={dest} skeleton={<div className={destGrid}><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}>
        {(list) => list.length ? <div className={destGrid}>{list.map((d) => <DestinationCard key={d.id} d={d} />)}</div> : <p className="mt-4 text-sm text-ink-muted">{t('home.explore.areaEmpty')}</p>}
      </QueryBoundary>
      {id !== 'unverified' && (
        <>
          <h2 className="mt-6 text-lg font-extrabold text-ink">{t('pages.relatedQuests')}</h2>
          <QueryBoundary query={quests} skeleton={<Skeleton className="mt-2 h-64" />}>
            {(list) => { const l = list.filter((x) => x.areaIds.includes(id)); return l.length ? <div className={grid}>{l.map((x) => <QuestCard key={x.id} q={x} />)}</div> : <p className="mt-1 text-sm text-ink-muted">{t('pages.noRelated')}</p> }}
          </QueryBoundary>
        </>
      )}
    </div>
  )
}

export function DestinationsPage() {
  const { t } = useTranslation()
  const { interests } = useAuth()
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => homeService.areas() })
  const dest = useQuery({ queryKey: ['destinations', 'all', interests.join(',')], queryFn: () => homeService.destinations(interests) })
  return (
    <div className={wrap}>
      <Head title={t('pages.destinationsTitle')} sub={t('pages.destinationsSub')} />
      <QueryBoundary query={dest} skeleton={<div className={destGrid}><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}>
        {(list) => (
          <>
            {(areas.data ?? []).map((a) => {
              const items = list.filter((d) => (a.unverified ? !d.areaId : d.areaId === a.id))
              if (!items.length) return null
              return (
                <section key={a.id} aria-labelledby={`g-${a.id}`} className="mt-6">
                  <h2 id={`g-${a.id}`} className="text-xl font-extrabold text-ink"><Link to={`/areas/${a.id}`} className="hover:underline">{a.unverified ? t('home.explore.unverified') : a.name}</Link></h2>
                  {a.unverified && <p className="text-xs text-ink-muted">{t('home.explore.unverifiedSub')}</p>}
                  <div className={destGrid.replace('mt-4', 'mt-2')}>{items.map((d) => <DestinationCard key={d.id} d={d} />)}</div>
                </section>
              )
            })}
          </>
        )}
      </QueryBoundary>
    </div>
  )
}

export { MapPage } from './MapPage'
export { QuestsPage } from './QuestsPage'
export { QuestDetailPage } from './QuestDetailPage'
