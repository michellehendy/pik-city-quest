import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, Map as MapIcon, Search, Sparkles, Settings2, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEMO_AUTH, useAuth } from '../features/auth/AuthProvider'
import { QueryBoundary, Skeleton } from '../features/home/ui'
import { ActiveChips, FilterPanel, chipCls } from '../features/quests/FilterPanel'
import { QuestRow, useAvailabilityText } from '../features/quests/QuestRow'
import { RouteMap } from '../features/quests/RouteMap'
import { EMPTY, STATUSES, activeCount, applyFilters, isEmpty, type Filters } from '../features/quests/filters'
import { useLocalized } from '../features/home/ui'
import { homeService } from '../services/homeService'
import { BRAND } from '../brand/assets'
import type { Quest } from '../types/home'

function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer: React.ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative flex max-h-[85%] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl anim-rise">
        <div className="flex items-center justify-between px-4 pb-2 pt-4"><h2 className="text-lg font-extrabold text-ink">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface"><X className="h-5 w-5" aria-hidden="true" /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">{children}</div>
        <div className="border-t border-line p-3">{footer}</div>
      </div>
    </div>
  )
}

/** Landing: slim header with "My Current Quest" (collapsible route + progress + TauPIK tip) and a small Today's Special Quest strip. */
function Landing({ quests }: { quests: Quest[] }) {
  const { t } = useTranslation(); const { tr, n } = useLocalized()
  const availText = useAvailabilityText()
  const [showMap, setShowMap] = useState(false)
  const cur = quests.find((q) => q.userStatus === 'ongoing') ?? null
  const mine = { ongoing: quests.filter((q) => q.userStatus === 'ongoing').length, done: quests.filter((q) => q.userStatus === 'completed').length }
  const special = useMemo(() => {
    const pool = quests.filter((q) => q.type === 'special' && q.availability.state === 'open' && q.userStatus !== 'completed' && q.userStatus !== 'ongoing')
    return pool.length ? pool[Math.floor(Date.now() / 86400000) % pool.length] : null
  }, [quests])
  // Tip is derived from the real next mission of the active quest; it is not a chat reply.
  const next = cur ? (cur.checkpoints.find((c) => c.missionId && !cur.progress?.doneIds.includes(c.missionId)) ?? null) : null
  return (
    <section aria-labelledby="yq-h" className="space-y-2.5">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-secondary to-aqua p-3 text-white shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 id="yq-h" className="text-xl font-extrabold leading-tight">{t('q.title')}</h1>
            <p className="truncate text-xs font-bold text-white/90">{t('q.mine', { ongoing: mine.ongoing, done: mine.done })}</p>
          </div>
          <button type="button" aria-expanded={showMap} onClick={() => setShowMap((v) => !v)}
            className="btn3d btn3d-light inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-extrabold text-primary">
            <MapIcon className="h-4 w-4" aria-hidden="true" />{t('q.currentQuest')}<ChevronDown className={`h-4 w-4 transition ${showMap ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
        {showMap && (
          <div className="mt-3 rounded-2xl bg-white p-2.5 text-ink shadow-sm">
            {cur && cur.progress ? (
              <>
                <RouteMap key={cur.id} checkpoints={cur.checkpoints} />
                <div className="mt-2 flex items-center justify-between gap-2 px-1">
                  <p className="min-w-0 truncate text-sm font-extrabold text-ink">{tr(cur.name)}</p>
                  <p className="shrink-0 text-xs font-extrabold text-primary">{t('q.missionsDone', { done: cur.progress.completed, total: cur.progress.total })}</p>
                </div>
                {next && (
                  <div className="mt-2 flex items-start gap-2 rounded-xl bg-gradient-to-r from-sand/70 to-lemon/40 p-2 shadow-sm">
                    <img src={BRAND.taupik} alt="" width={32} height={32} className="h-8 w-8 shrink-0 object-contain" />
                    <p className="text-xs font-semibold text-ink"><span className="font-extrabold">TauPIK: </span>{t('q.tauTip', { place: next.destinationName })}</p>
                  </div>
                )}
                <Link to={`/quests/${cur.slug}`} className="btn3d mt-2 flex min-h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-extrabold text-white after:absolute after:inset-0 after:content-['']">{t('q.continueBtn')}</Link>
              </>
            ) : (
              <p className="px-1 py-2 text-sm font-semibold text-ink-muted">{t('q.noCurrent')}</p>
            )}
          </div>
        )}
      </div>
      {special && (
        <Link to={`/quests/${special.slug}`} className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-lemon/70 to-sand/60 px-3 py-2 shadow-sm ring-1 ring-line transition hover:shadow-md">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-sm"><Sparkles className="h-5 w-5 text-gold" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold text-primary">{t('q.todaySpecial')}</span>
            <span className="block truncate text-sm font-extrabold text-ink">{tr(special.name)}</span>
            <span className="block text-[11px] font-bold leading-tight text-ink-muted">{availText(special) ?? t('q.availNow')} | {n(special.xp)} XP</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

export function QuestsPage() {
  const { t } = useTranslation()
  const { user, interests } = useAuth()
  const [f, setF] = useState<Filters>(EMPTY)
  const [sheet, setSheet] = useState(false)
  const q = useQuery({ queryKey: ['progress', 'allQuests', user!.id, interests.join(',')], queryFn: () => homeService.allQuests(user!.id, interests) })
  const n = activeCount(f)
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-3">
      <QueryBoundary query={q} skeleton={<Skeleton className="h-96" />}>
        {(all) => {
          const shown = all.filter((x) => x.userStatus !== 'upcoming')
          const list = applyFilters(shown, f)
          return (
            <>
              <Landing quests={shown} />
              <section id="explore-quests" aria-labelledby="eq-h" className="scroll-mt-4 pt-3">
                <h2 id="eq-h" className="sr-only">{t('q.exploreAll')}</h2>
                <div className="flex gap-2">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">{t('q.search')}</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                    <input type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder={t('q.searchPh')}
                      className="min-h-10 w-full rounded-full border border-line bg-white pl-9 shadow-sm pr-3 text-sm text-ink outline-none focus:border-primary" />
                  </label>
                  <button type="button" onClick={() => setSheet(true)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold md:hidden shadow-sm ${n ? 'bg-primary text-white' : 'bg-white text-primary ring-1 ring-line'}`} aria-haspopup="dialog">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />{t('q.filters.title')}{n > 0 && <span className="rounded-full bg-gold px-1.5 text-xs text-ink">{n}</span>}
                  </button>
                </div>
                {/* most-used filters stay one tap away */}
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={t('q.filters.status')}>
                  {(['all', ...STATUSES] as const).map((k) => <button key={k} type="button" aria-pressed={f.status === k} className={chipCls(f.status === k)} onClick={() => setF({ ...f, status: k })}>{t(k === 'all' ? 'q.all' : `q.status.${k}`)}</button>)}
                </div>
                <div className="mt-3 hidden rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line md:block"><FilterPanel f={f} set={setF} /></div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ActiveChips f={f} set={setF} />
                  {!isEmpty(f) && <button type="button" onClick={() => setF(EMPTY)} className="inline-flex min-h-8 items-center rounded-full px-2 text-xs font-extrabold text-primary underline underline-offset-4">{t('q.reset')}</button>}
                </div>
              </section>
              <section id="choose-quest" aria-labelledby="cq2-h" className="scroll-mt-4 pt-5">
                <div className="flex items-baseline justify-between gap-2"><h2 id="cq2-h" className="text-xl font-extrabold uppercase tracking-wide text-ink">{t('q.choose')}</h2><p role="status" className="text-sm font-bold text-primary">{t('q.count', { count: list.length })}</p></div>
                {list.length === 0 ? (
                  <div className="mt-3 rounded-2xl bg-white p-4 text-center shadow-sm ring-1 ring-line">
                    <p className="font-extrabold text-ink">{t('q.emptyTitle')}</p><p className="mt-1 text-sm text-ink-muted">{t('q.emptySub')}</p>
                    <button type="button" onClick={() => setF(EMPTY)} className="btn3d mt-3 min-h-11 rounded-full bg-primary px-5 text-sm font-extrabold uppercase text-white">{t('q.reset')}</button>
                  </div>
                ) : <ul className="stagger mt-3 grid gap-3 md:grid-cols-2">{list.map((x) => <li key={x.id}><QuestRow q={x} /></li>)}</ul>}
              </section>
              {DEMO_AUTH && <p className="mt-6 text-center text-xs"><Link to="/admin/quests" className="inline-flex min-h-11 items-center gap-1 font-bold text-primary underline-offset-4 hover:underline"><Settings2 className="h-4 w-4" aria-hidden="true" />{t('q.adminLink')}</Link></p>}
              <Sheet open={sheet} onClose={() => setSheet(false)} title={t('q.filters.title')}
                footer={<div className="flex gap-2"><button type="button" onClick={() => setF({ ...EMPTY, q: f.q })} className="min-h-11 flex-1 rounded-full bg-white text-sm font-extrabold uppercase text-primary ring-1 ring-line">{t('q.reset')}</button>
                  <button type="button" onClick={() => setSheet(false)} className="btn3d min-h-11 flex-[2] rounded-full bg-primary text-sm font-extrabold uppercase text-white">{t('q.showResults', { count: list.length })}</button></div>}>
                <FilterPanel f={f} set={setF} />
              </Sheet>
            </>
          )
        }}
      </QueryBoundary>
    </div>
  )
}
