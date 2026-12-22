import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BRAND } from '../../brand/assets'
import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Activity, CalendarDays, Camera, Check, CircleHelp, Clock, Compass, Hourglass, Layers, Lock, MapPin, MapPinCheck, Play, Route, Share2, Utensils, type LucideIcon } from 'lucide-react'
import { NotConnectedError } from '../../services/homeService'
import type { Bilingual, Cover, Difficulty, MissionKind, MissionStatus } from '../../types/home'

const asset = (f: string) => `${import.meta.env.BASE_URL}${f}`

export function useLocalized() {
  const { i18n } = useTranslation()
  const lang: 'id' | 'en' = i18n.language === 'en' ? 'en' : 'id'
  const num = new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US')
  return { lang, tr: (b: Bilingual) => b[lang] || b.id, n: (v: number) => num.format(v) }
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-2xl bg-slate-200 motion-safe:animate-pulse ${className}`} />
}

/** Photo in a fixed box + object-cover, so images never shift the layout. null = no verified photo: labelled placeholder, never an unrelated image. */
export function CoverImage({ cover, className = '', eager = false, label = false, Icon = MapPin }: { cover: Cover | null; className?: string; eager?: boolean; label?: boolean; Icon?: LucideIcon }) {
  const { t } = useTranslation()
  if (!cover) {
    return (
      <div role="img" aria-label={t('home.photoPending')} className={`relative flex flex-col items-center justify-center gap-1 overflow-hidden bg-gradient-to-br from-aqua/40 via-sand/50 to-aqua/30 text-primary ${className}`}>
        <Icon className="h-1/3 max-h-10 w-1/3 max-w-10 opacity-70" strokeWidth={1.6} aria-hidden="true" />
        {label && <span className="px-2 text-center text-[11px] font-bold text-primary/80">{t('home.photoPending')}</span>}
      </div>
    )
  }
  return (
    <div className={`relative overflow-hidden bg-aqua/20 ${className}`}>
      <img src={asset(cover.src)} alt="" aria-hidden="true" loading={eager ? 'eager' : 'lazy'} decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: `${cover.x}% ${cover.y}%`, transform: `scale(${cover.zoom})`, transformOrigin: `${cover.x}% ${cover.y}%` }} />
    </div>
  )
}

export const KIND_ICON: Record<MissionKind, LucideIcon> = {
  checkin: MapPinCheck, photo: Camera, quiz: CircleHelp, explore: Compass, culinary: Utensils, multi: Route, activity: Activity, collection: Layers, event: CalendarDays, social: Share2,
}
export function KindChip({ kind }: { kind: MissionKind }) {
  const { t } = useTranslation()
  const I = KIND_ICON[kind]
  return <Chip tone="bg-aqua/25 text-primary" icon={<I className="h-3 w-3" aria-hidden="true" />}>{t(`home.kind.${kind}`)}</Chip>
}

/** Full-bleed photo background with a legibility overlay; children sit above it. */
export function PhotoBackdrop({ src, x = 50, y = 50, overlay = 'bg-gradient-to-b from-primary/80 via-primary/65 to-primary/90' }: { src: string; x?: number; y?: number; overlay?: string }) {
  return (
    <>
      <img src={asset(src)} alt="" aria-hidden="true" loading="eager" decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${x}% ${y}%` }} />
      <div aria-hidden="true" className={`absolute inset-0 ${overlay}`} />
    </>
  )
}

export function Section({ title, sub, children, id }: { title: string; sub?: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="px-4 pt-6">
      <h2 id={id} className="text-xl font-extrabold leading-tight text-ink">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-ink-muted">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Shows a skeleton while loading, an actionable error on failure, then the data. */
export function QueryBoundary<T>({ query, skeleton, children }: { query: UseQueryResult<T>; skeleton: ReactNode; children: (data: T) => ReactNode }) {
  const { t } = useTranslation()
  if (query.isPending) return <>{skeleton}</>
  if (query.isError) {
    const notConnected = query.error instanceof NotConnectedError
    return (
      <div role="alert" className="rounded-2xl border border-line bg-white p-4 text-sm text-ink-muted">
        <p>{notConnected ? t('home.errors.notConnected') : t('home.errors.load')}</p>
        {!notConnected && (
          <button type="button" onClick={() => query.refetch()} className="mt-2 min-h-11 rounded-full bg-primary px-4 font-bold text-primary-contrast hover:bg-primary-hover">
            {t('home.errors.retry')}
          </button>
        )}
      </div>
    )
  }
  return <>{children(query.data)}</>
}

export const btnPrimary = 'btn3d flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-extrabold tracking-wide text-primary-contrast hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none'
export const btnLight = 'btn3d btn3d-light flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-extrabold tracking-wide text-primary hover:bg-aqua/15 motion-reduce:transition-none'
export const linkText = 'inline-flex min-h-11 items-center font-bold text-primary underline-offset-4 hover:underline'

export function PrimaryLink({ to, children, light }: { to: string; children: ReactNode; light?: boolean }) {
  return <Link to={to} className={light ? btnLight : btnPrimary}>{children}</Link>
}

export function Chip({ children, tone = 'bg-slate-100 text-slate-700', icon }: { children: ReactNode; tone?: string; icon?: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold leading-5 ${tone}`}>{icon}{children}</span>
}

const DIFF_TONE: Record<Difficulty, string> = { easy: 'bg-emerald-100 text-emerald-900', medium: 'bg-sand/60 text-ink', hard: 'bg-rose-100 text-rose-900', expert: 'bg-violet-200 text-violet-900' }
export function DifficultyChip({ d }: { d: Difficulty }) {
  const { t } = useTranslation()
  return <Chip tone={DIFF_TONE[d]}>{t(`home.difficulty.${d}`)}</Chip>
}

const STATUS_UI: Record<MissionStatus, { tone: string; Icon: typeof Check }> = {
  available: { tone: 'bg-emerald-100 text-emerald-900', Icon: Play },
  in_progress: { tone: 'bg-aqua/25 text-primary', Icon: Hourglass },
  completed: { tone: 'bg-emerald-600 text-white', Icon: Check },
  expired: { tone: 'bg-slate-200 text-slate-600', Icon: Clock },
  locked: { tone: 'bg-sand/60 text-ink', Icon: Lock },
}
export function StatusBadge({ s }: { s: MissionStatus }) {
  const { t } = useTranslation()
  const { tone, Icon } = STATUS_UI[s]
  return <Chip tone={tone} icon={<Icon className="h-3 w-3" aria-hidden="true" />}>{t(`home.missions.status.${s}`)}</Chip>
}

export function ProgressBar({ pct, label, tone = 'bg-secondary', track = 'bg-slate-200' }: { pct: number; label: string; tone?: string; track?: string }) {
  const [shown, setShown] = useState(0) // starts empty, then fills: animated XP / progress bars
  useEffect(() => { const id = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(id) }, [pct])
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label} className={`h-2.5 w-full overflow-hidden rounded-full ${track}`}>
      <div className={`anim-shine h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none ${tone}`} style={{ width: `${Math.min(100, Math.max(0, shown))}%` }} />
    </div>
  )
}

/** Shows the user's own photo; falls back to the brand sun logo (never initials or a generic icon). */
export function Avatar({ url, size = 'h-10 w-10', alt = '' }: { name?: string; url?: string | null; size?: string; alt?: string }) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [url])
  return url && !bad
    ? <img src={url} alt={alt} referrerPolicy="no-referrer" onError={() => setBad(true)} className={`${size} shrink-0 rounded-full bg-white object-cover`} />
    : <img src={BRAND.sunLogo} alt={alt} width={64} height={64} className={`${size} shrink-0 rounded-full bg-white object-contain p-1.5 ring-1 ring-sand`} />
}


/** Horizontal rail: touch swipe natively, plus mouse drag, trackpad/shift-wheel and arrow keys on desktop. */
export function DragRail({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef({ down: false, x: 0, left: 0, moved: false })
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    drag.current = { down: true, x: e.clientX, left: ref.current!.scrollLeft, moved: false }
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d.down) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) > 5) { d.moved = true; ref.current!.setPointerCapture(e.pointerId); ref.current!.style.scrollSnapType = 'none'; ref.current!.style.cursor = 'grabbing' }
    if (d.moved) ref.current!.scrollLeft = d.left - dx
  }
  const end = () => {
    const el = ref.current!
    if (drag.current.down && drag.current.moved) { el.style.scrollSnapType = ''; el.style.cursor = '' }
    drag.current.down = false
  }
  return (
    <div ref={ref} className={`${className} stagger cursor-grab select-none [-webkit-overflow-scrolling:touch] [touch-action:pan-x_pan-y]`} tabIndex={0} role="region" aria-label={label}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={end} onPointerCancel={end} onPointerLeave={end}
      onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false } }}
      onDragStart={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') ref.current!.scrollBy({ left: 280, behavior: 'smooth' }); if (e.key === 'ArrowLeft') ref.current!.scrollBy({ left: -280, behavior: 'smooth' }) }}>
      {children}
    </div>
  )
}
