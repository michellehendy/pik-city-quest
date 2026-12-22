import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronRight, Flag, Locate, MapPin, Minus, Plus, Search, Target, X } from 'lucide-react'
import { homeService } from '../services/homeService'
import { useAuth } from '../features/auth/AuthProvider'
import { CoverImage, ProgressBar, useLocalized } from '../features/home/ui'
import { usePersonal } from '../features/gamification/usePersonal'
import { PASSPORT_AREAS, areaName } from '../features/gamification/engine'
import { INTEREST_IDS, type InterestId } from '../features/onboarding/interests'
import { passportDests } from '../services/personal'
import type { Destination } from '../types/home'
import { MAP_H, MAP_PINS, MAP_W } from '../mocks/mapPins'

const W = MAP_W
const H = MAP_H
const PINS = MAP_PINS

interface View { x: number; y: number; k: number }

export function MapPage() {
  const { t } = useTranslation()
  const { tr } = useLocalized()
  const { interests, user } = useAuth()
  const q = usePersonal()
  const visits = q.data?.snap.visits ?? {}
  const cur = useQuery({ queryKey: ['progress', 'currentQuest', user!.id], queryFn: () => homeService.currentQuest(user!.id) })
  const allQ = useQuery({ queryKey: ['progress', 'allQuests', user!.id, interests.join(',')], queryFn: () => homeService.allQuests(user!.id, interests) })
  const [area, setArea] = useState<string>('all'); const [cat, setCat] = useState<'all' | InterestId>('all'); const [text, setText] = useState('')
  const [trail, setTrail] = useState(false); const [gem, setGem] = useState<InterestId>('culinary_photo')
  const dests = useQuery({ queryKey: ['destinations', 'all', interests.join(',')], queryFn: () => homeService.destinations(interests) })
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 420 })
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.3 })
  const [sel, setSel] = useState<string | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ moved: boolean; d0: number; k0: number }>({ moved: false, d0: 0, k0: 1 })

  const minK = Math.max(size.w / W, size.h / H)
  const maxK = Math.max(minK * 6, 1.2)
  const clamp = useCallback((v: View, w = size.w, h = size.h): View => {
    const k = Math.min(maxK, Math.max(Math.max(w / W, h / H), v.k))
    return { k, x: Math.min(0, Math.max(w - W * k, v.x)), y: Math.min(0, Math.max(h - H * k, v.y)) }
  }, [maxK, size.w, size.h])

  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight; setSize({ w, h })
      setView((v) => clamp(v.k === 0.3 ? { k: 0, x: 0, y: 0 } : v, w, h))
    })
    ro.observe(el); return () => ro.disconnect()
  }, [clamp])

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setView((v) => { const k = Math.min(maxK, Math.max(minK, v.k * factor)); const f = k / v.k
      return clamp({ k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }) })
  }, [clamp, maxK, minK])

  useEffect(() => { // wheel must be non-passive to stop the page scrolling while zooming the map
    const el = box.current; if (!el) return
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top) }
    el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const onDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    gesture.current = { moved: false, d0: 0, k0: view.k }
    if (pointers.current.size === 2) { const [a, b] = [...pointers.current.values()]; gesture.current.d0 = Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId); if (!prev) return
    const cur = { x: e.clientX, y: e.clientY }
    if (pointers.current.size === 1) {
      const dx = cur.x - prev.x, dy = cur.y - prev.y
      if (!gesture.current.moved && Math.hypot(dx, dy) < 4) return
      if (!gesture.current.moved) { gesture.current.moved = true; box.current?.setPointerCapture(e.pointerId) }
      pointers.current.set(e.pointerId, cur)
      setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }))
    } else if (pointers.current.size === 2) {
      pointers.current.set(e.pointerId, cur)
      const [a, b] = [...pointers.current.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y)
      const r = box.current!.getBoundingClientRect(); gesture.current.moved = true
      if (gesture.current.d0) zoomAt((d / gesture.current.d0) * (gesture.current.k0 / view.k), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
    }
  }
  const onUp = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId) }
  const pick = (id: string) => { if (gesture.current.moved) return; focusOn(id) }
  const focusOn = (id: string) => {
    const p = PINS.find((x) => x.id === id); setSel(id); if (!p) return
    const k = Math.min(maxK, Math.max(view.k, minK * 2.5)); setView(clamp({ k, x: size.w / 2 - p.x * k, y: size.h * 0.36 - p.y * k }))
  }

  const byId = useMemo(() => new Map((dests.data ?? []).map((d) => [d.id, d])), [dests.data])
  const selected = sel ? byId.get(sel) : null
  const active = cur.data?.kind === 'active' ? cur.data.active : null
  const trailIds = useMemo(() => new Set((active?.quest.checkpoints ?? []).map((c) => c.destinationId).filter(Boolean) as string[]), [active])
  const needle = text.trim().toLowerCase()
  const catName = (c: InterestId | null) => (c ? t(`onboarding.interests.${c}.title`) : '')
  const match = (d: Destination) => (area === 'all' || d.areaId === area) && (cat === 'all' || d.category === cat)
    && (!needle || [d.name, d.areaName ?? '', catName(d.category)].some((x) => x.toLowerCase().includes(needle)))
  const shown = (dests.data ?? []).filter(match)
  const shownIds = new Set(shown.map((d) => d.id))
  const filtersOn = area !== 'all' || cat !== 'all' || !!needle
  const reset = () => { setArea('all'); setCat('all'); setText('') }
  const state = (d: Destination | undefined): 'visited' | 'mission' | 'new' => (!d ? 'new' : visits[d.id] ? 'visited' : d.missionCount > 0 ? 'mission' : 'new')
  const showLabels = view.k >= minK * 1.8
  // Frame the pins that match the filters.
  useEffect(() => {
    const ps = PINS.filter((p) => shownIds.has(p.id)); if (!filtersOn || !ps.length || size.w < 50) return
    const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y)
    const x0 = Math.min(...xs) - 120, x1 = Math.max(...xs) + 120, y0 = Math.min(...ys) - 160, y1 = Math.max(...ys) + 100
    const k = Math.min(maxK, Math.max(minK, Math.min(size.w / (x1 - x0), size.h / (y1 - y0))))
    setView(clamp({ k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: size.h / 2 - ((y0 + y1) / 2) * k }))
  }, [area, cat, needle]) // eslint-disable-line react-hooks/exhaustive-deps

  // passport-based progress per area (same data as the Passport page)
  const pd = passportDests().filter((d) => d.enabled)
  const areaStat = (a: string) => { const all = pd.filter((d) => d.areaId === a); const g = all.filter((d) => visits[d.id]).length; return { g, total: all.length, pct: all.length ? Math.round((g / all.length) * 100) : 0 } }
  const unexplored = (dests.data ?? []).filter((d) => !visits[d.id])
  const next = [...unexplored].sort((a, b) => (Number(b.category ? interests.includes(b.category) : 0) - Number(a.category ? interests.includes(a.category) : 0)) || b.missionCount - a.missionCount).filter(match).slice(0, 8)
  const gems = unexplored.filter((d) => d.category === gem).slice(0, 6)
  const areaCover = (a: string) => (dests.data ?? []).find((d) => d.areaId === a && d.cover)?.cover ?? null
  const pinFor = (id: string) => PINS.some((p) => p.id === id)

  const Card = ({ d, cta }: { d: Destination; cta?: string }) => (
    <li className="w-48 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-line">
      <CoverImage cover={d.cover} className="h-24 w-full" />
      <div className="p-2.5">
        <p className="truncate text-[11px] font-bold text-ink-muted">{d.areaName ?? t('pages.verifyArea')}{d.category ? ` · ${catName(d.category)}` : ''}</p>
        <p className="truncate text-sm font-extrabold text-ink">{d.name}</p>
        <p className="line-clamp-2 min-h-8 text-[11px] text-ink-muted">{d.description ? tr(d.description) : t('home.explore.descPending')}</p>
        {d.missionCount > 0 && <p className="mt-0.5 flex items-center gap-1 text-[11px] font-extrabold text-primary"><Target className="h-3 w-3" aria-hidden="true" />{t('home.explore.missions', { count: d.missionCount })}</p>}
        <Link to={`/destinations/${d.id}`} className="mt-1.5 flex min-h-9 items-center justify-center rounded-full bg-primary px-3 text-xs font-extrabold text-white">{cta ?? t('map.explore')}</Link>
      </div>
    </li>
  )
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mt-6 text-base font-extrabold tracking-wide text-ink">{children}</h2>
  const chip = (on: boolean) => `min-h-9 shrink-0 rounded-full px-3 text-xs font-extrabold ring-1 transition ${on ? 'bg-primary text-white ring-primary' : 'bg-white text-ink ring-line'}`

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4">
      <h1 className="text-2xl font-extrabold tracking-wide text-ink">{t('map.title')}</h1>
      <p className="text-sm text-ink-muted">{t('map.sub')}</p>

      <div className="relative mt-3"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('map.search')} aria-label={t('map.search')} className="min-h-11 w-full rounded-full border border-line bg-white pl-9 pr-3 text-sm text-ink outline-none focus:border-primary" /></div>
      <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label={t('map.filterCat')}>
        <button type="button" aria-pressed={cat === 'all'} onClick={() => setCat('all')} className={chip(cat === 'all')}>{t('passport.all')}</button>
        {INTEREST_IDS.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? 'all' : c)} className={chip(cat === c)}>{catName(c)}</button>)}
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label={t('map.filterArea')}>
        {PASSPORT_AREAS.map((a) => <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(area === a ? 'all' : a)} className={chip(area === a)}>{areaName(a)}</button>)}
        {filtersOn && <button type="button" onClick={reset} className="min-h-9 shrink-0 rounded-full bg-sand px-3 text-xs font-extrabold text-ink">{t('map.reset')} ✕</button>}
      </div>
      {filtersOn && <p role="status" className="mt-1 text-xs font-semibold text-ink-muted">{t('map.showing', { n: shown.length, total: dests.data?.length ?? 0 })}</p>}

      <div ref={box} role="application" aria-label={t('pages.mapAlt')} tabIndex={0}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onKeyDown={(e) => { const s = 60; if (e.key === 'ArrowLeft') setView((v) => clamp({ ...v, x: v.x + s })); if (e.key === 'ArrowRight') setView((v) => clamp({ ...v, x: v.x - s })); if (e.key === 'ArrowUp') setView((v) => clamp({ ...v, y: v.y + s })); if (e.key === 'ArrowDown') setView((v) => clamp({ ...v, y: v.y - s })); if (e.key === '+') zoomAt(1.3, size.w / 2, size.h / 2); if (e.key === '-') zoomAt(1 / 1.3, size.w / 2, size.h / 2) }}
        className="relative mt-2 h-[58dvh] min-h-[320px] w-full cursor-grab touch-none select-none overflow-hidden rounded-3xl bg-[#6ee3ea] shadow-md ring-1 ring-line active:cursor-grabbing md:h-[68dvh]">
        <div className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ width: W, height: H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <img src={`${import.meta.env.BASE_URL}maps/pik-map.webp`} alt="" draggable={false} width={W} height={H} className="pointer-events-none block h-full w-full" />
          {PINS.filter((p) => shownIds.has(p.id) || !byId.size).map((p) => {
            const d = byId.get(p.id); const on = sel === p.id; const st = state(d)
            const q = trailIds.has(p.id); const dim = trail && !q
            const idx = active ? active.quest.checkpoints.findIndex((c) => c.destinationId === p.id) + 1 : 0
            const tone = on ? 'scale-125 bg-gold text-ink' : st === 'visited' ? 'bg-gold text-ink' : st === 'mission' ? 'anim-pin bg-primary text-white' : 'bg-white text-primary'
            return (
              <button key={p.id} type="button" onClick={() => pick(p.id)} aria-label={`${d?.name ?? p.id} (${t(`map.state.${st}`)})`} aria-pressed={on}
                style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) scale(${1 / view.k})`, transformOrigin: '50% 100%' }}
                className={`absolute z-10 flex flex-col items-center ${on ? 'z-20' : ''} ${dim ? 'opacity-30' : ''}`}>
                {(on || showLabels || (trail && q)) && <span className={`mb-1 max-w-48 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-extrabold shadow ${on ? 'bg-primary text-white' : 'bg-white/95 text-ink'}`}>{d?.name ?? p.id}</span>}
                <span className={`${st === 'mission' ? 'anim-ring' : ''} ${on ? 'anim-ring-on' : ''} relative flex h-9 w-9 items-center justify-center rounded-full border-2 ${q && trail ? 'border-red-500' : 'border-white'} shadow-lg transition ${tone}`}>
                  {st === 'visited' ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" /> : st === 'mission' ? <Target className="h-5 w-5" aria-hidden="true" /> : <MapPin className="h-5 w-5" aria-hidden="true" />}
                  {trail && idx > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-extrabold text-white ring-2 ring-white">{idx}</span>}
                </span>
              </button>
            )
          })}
        </div>
        <div className="absolute right-3 top-3 z-30 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
          {[{ l: t('pages.mapZoomIn'), I: Plus, f: () => zoomAt(1.4, size.w / 2, size.h / 2) }, { l: t('pages.mapZoomOut'), I: Minus, f: () => zoomAt(1 / 1.4, size.w / 2, size.h / 2) }, { l: t('pages.mapReset'), I: Locate, f: () => { setSel(null); setView(clamp({ k: 0, x: 0, y: 0 })) } }].map(({ l, I, f }) => (
            <button key={l} type="button" aria-label={l} onClick={f} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-primary shadow-md ring-1 ring-line hover:bg-aqua/20"><I className="h-5 w-5" aria-hidden="true" /></button>
          ))}
        </div>
        <p className="pointer-events-none absolute bottom-3 left-3 z-30 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-ink-muted">{t('pages.mapHint')}</p>

        {selected && (
          <aside className="absolute inset-x-3 bottom-12 z-30 mx-auto flex max-w-md gap-3 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-line" onPointerDown={(e) => e.stopPropagation()} aria-live="polite">
            <CoverImage cover={selected.cover} className="h-24 w-20 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-ink-muted">{selected.areaName ?? t('pages.verifyArea')}{selected.category ? ` · ${catName(selected.category)}` : ''}</p>
              <h2 className="truncate text-base font-extrabold text-ink">{selected.name}</h2>
              <p className="line-clamp-1 text-xs text-ink-muted">{selected.description ? tr(selected.description) : t('home.explore.descPending')}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-bold">
                <span className={visits[selected.id] ? 'text-emerald-700' : 'text-ink-muted'}>{visits[selected.id] ? `✓ ${t('map.state.visited')}` : t('map.notVisited')}</span>
                {pd.some((d) => d.id === selected.id) && <span className={visits[selected.id] ? 'text-primary' : 'text-ink-muted'}>{visits[selected.id] ? t('map.stampGot') : t('map.stampLocked')}</span>}
                {selected.missionCount > 0 && <span className="text-primary">{t('home.explore.missions', { count: selected.missionCount })}</span>}
              </p>
              <Link to={`/destinations/${selected.id}`} className="mt-1 inline-flex min-h-9 items-center gap-0.5 text-sm font-extrabold text-primary hover:underline">{selected.missionCount > 0 && !visits[selected.id] ? t('map.viewMission') : t('home.explore.openDestination')}<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
            <button type="button" aria-label={t('pages.mapClose')} onClick={() => setSel(null)} className="h-9 w-9 shrink-0 rounded-full text-ink-muted hover:bg-slate-100"><X className="mx-auto h-4 w-4" aria-hidden="true" /></button>
          </aside>
        )}
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-ink-muted" aria-label={t('map.legend')}>
        <li className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-gold"><Check className="h-3 w-3" strokeWidth={3} /></span>{t('map.state.visited')}</li>
        <li className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white"><Target className="h-3 w-3" /></span>{t('map.state.mission')}</li>
        <li className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-white ring-1 ring-line"><MapPin className="h-3 w-3 text-primary" /></span>{t('map.state.new')}</li>
      </ul>
      <p className="mt-1 flex items-start gap-1.5 text-[11px] text-ink-muted"><Flag className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />{t('map.note')}</p>

      {needle && shown.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t('map.results')}>{shown.slice(0, 12).map((d) => <li key={d.id}><button type="button" onClick={() => (pinFor(d.id) ? focusOn(d.id) : undefined)} className="min-h-9 rounded-full bg-white px-3 text-xs font-bold text-ink ring-1 ring-line">{pinFor(d.id) ? d.name : <Link to={`/destinations/${d.id}`}>{d.name}</Link>}</button></li>)}</ul>}
      {needle && shown.length === 0 && <p className="mt-2 text-sm text-ink-muted">{t('map.noResults')}</p>}

      <H2>{t('map.next')}</H2>
      {next.length === 0 ? <p className="mt-1 rounded-2xl bg-white p-3 text-sm text-ink-muted ring-1 ring-line">{t('map.nextNone')}</p>
        : <ul className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">{next.map((d) => <Card key={d.id} d={d} cta={d.missionCount > 0 ? t('map.viewMission') : undefined} />)}</ul>}

      <H2>{t('map.trails')}</H2>
      {active ? (
        <section className="mt-2 overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-line">
          <div className="flex gap-3 p-3">
            <CoverImage cover={active.quest.cover} className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold text-ink">{tr(active.quest.name)}</p>
              <p className="text-[11px] font-bold text-ink-muted">{t('map.trailProgress', { done: active.completed, total: active.quest.checkpoints.length })}</p>
              <div className="mt-1"><ProgressBar pct={Math.round((active.completed / Math.max(1, active.quest.checkpoints.length)) * 100)} label={tr(active.quest.name)} tone="bg-gradient-to-r from-gold to-lemon" /></div></div>
          </div>
          <ol className="space-y-1 px-3 pb-2">
            {active.quest.checkpoints.map((c, i) => { const done = i < active.completed; return (
              <li key={i} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs ${done ? 'bg-emerald-50 text-emerald-900' : 'bg-surface text-ink'}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${done ? 'bg-emerald-600 text-white' : 'bg-white ring-1 ring-line'}`}>{done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-bold">{c.destinationName}</span>{i === 0 && <span className="text-[10px] font-extrabold text-ink-muted">{t('map.start')}</span>}{i === active.quest.checkpoints.length - 1 && <span className="text-[10px] font-extrabold text-ink-muted">{t('map.finish')}</span>}
              </li>) })}
          </ol>
          <div className="flex gap-2 p-3 pt-1">
            <button type="button" onClick={() => { setTrail((v) => !v); window.scrollTo?.(0, 0) }} aria-pressed={trail} className={`min-h-11 flex-1 rounded-full text-xs font-extrabold ring-1 ${trail ? 'bg-red-500 text-white ring-red-500' : 'bg-white text-primary ring-primary/40'}`}>{trail ? t('map.hideTrail') : t('map.showTrail')}</button>
            <Link to={`/quests/${active.quest.slug}`} className="btn3d flex min-h-11 flex-1 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">{t('q.continue')}</Link>
          </div>
          <p className="px-3 pb-3 text-[11px] text-ink-muted">{t('map.trailNote')}</p>
        </section>
      ) : (
        <section className="mt-2 rounded-2xl bg-white p-3 shadow-md ring-1 ring-line">
          <p className="text-sm text-ink-muted">{t('map.trailNone')}</p>
          {(allQ.data ?? []).filter((x) => x.userStatus !== 'completed' && x.userStatus !== 'ongoing').slice(0, 2).map((x) => <Link key={x.id} to={`/quests/${x.slug}`} className="mt-2 flex items-center gap-3 rounded-xl bg-surface p-2"><CoverImage cover={x.cover} className="h-12 w-12 shrink-0 rounded-lg" /><span className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">{tr(x.name)}</span><ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" /></Link>)}
          <Link to="/quests" className="btn3d mt-3 flex min-h-11 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-white">{t('map.exploreQuests')}</Link>
        </section>
      )}

      <H2>{t('map.zones')}</H2>
      <ul className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
        {PASSPORT_AREAS.map((a) => { const st = areaStat(a); return (
          <li key={a} className="w-44 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-line">
            <CoverImage cover={areaCover(a)} className="h-20 w-full" />
            <div className="p-2.5"><p className="text-sm font-extrabold text-ink">{areaName(a)}</p><p className="text-[11px] font-bold text-ink-muted">{t('map.zoneCount', { got: st.g, total: st.total })} · {st.pct}%</p>
              <div className="mt-1"><ProgressBar pct={st.pct} label={areaName(a) ?? a} tone="bg-gradient-to-r from-gold to-lemon" /></div>
              <button type="button" onClick={() => { setArea(a); setCat('all'); setText(''); window.scrollTo?.(0, 0); document.querySelector('main')?.scrollTo?.({ top: 0, behavior: 'smooth' }) }} className="mt-2 min-h-9 w-full rounded-full bg-aqua/30 text-xs font-extrabold text-primary">{t('map.exploreArea')}</button></div>
          </li>) })}
      </ul>

      <H2>{t('map.gems')}</H2>
      <p className="text-xs text-ink-muted">{t('map.gemsSub')}</p>
      <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label={t('map.gems')}>{INTEREST_IDS.map((c) => <button key={c} type="button" aria-pressed={gem === c} onClick={() => setGem(c)} className={chip(gem === c)}>{t(`map.gem.${c}`)}</button>)}</div>
      {gems.length === 0 ? <p className="mt-2 rounded-2xl bg-white p-3 text-sm text-ink-muted ring-1 ring-line">{t('map.gemsNone')}</p>
        : <ul className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">{gems.map((d) => <Card key={d.id} d={d} />)}</ul>}

      <H2>{t('map.around')}</H2>
      <p className="mt-1 rounded-2xl bg-white p-3 text-xs text-ink-muted shadow-sm ring-1 ring-line">{t('map.aroundNote')}</p>
    </div>
  )
}
