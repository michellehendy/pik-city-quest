import { MapPin } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MAP_H, MAP_PINS, MAP_W } from '../../mocks/mapPins'
import type { Checkpoint } from '../../types/home'

/**
 * Quest route preview on the supplied PIK illustration.
 * Only checkpoints whose destination has a verified pin (a readable label or unmistakable landmark on the illustration) are drawn.
 * The dashed line joins pins in mission order to show the SEQUENCE; it is not a road, walking route or distance.
 * Checkpoints without a verified position are counted, never guessed.
 */
export function RouteMap({ checkpoints, className = '' }: { checkpoints: Checkpoint[]; className?: string }) {
  const { t } = useTranslation()
  const [sel, setSel] = useState<string | null>(null)
  const stops = useMemo(() => {
    const byDest = new Map<string, { id: string; x: number; y: number; name: string; nums: number[] }>()
    checkpoints.forEach((c, i) => {
      const pin = MAP_PINS.find((p) => p.id === c.destinationId); if (!pin) return
      const e = byDest.get(pin.id) ?? { id: pin.id, x: pin.x, y: pin.y, name: c.destinationName, nums: [] }
      e.nums.push(i + 1); byDest.set(pin.id, e)
    })
    return [...byDest.values()]
  }, [checkpoints])
  const placed = checkpoints.filter((c) => MAP_PINS.some((p) => p.id === c.destinationId)).length
  // Order of the dashed line follows the first appearance of each destination in the mission sequence.
  const line = checkpoints.map((c) => MAP_PINS.find((p) => p.id === c.destinationId)).filter((p): p is NonNullable<typeof p> => !!p)
    .filter((p, i, a) => i === 0 || a[i - 1].id !== p.id)

  // Crop: bounding box of the pins (+ margin), kept at a 16:10 window; no pins -> whole illustration.
  const view = useMemo(() => {
    const ratio = 16 / 10
    if (!stops.length) return { x0: 0, y0: 0, vw: MAP_W, vh: MAP_W / ratio }
    const xs = stops.map((s) => s.x); const ys = stops.map((s) => s.y)
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const cy = (Math.min(...ys) + Math.max(...ys)) / 2
    let vw = Math.max((Math.max(...xs) - Math.min(...xs)) * 1.5, (Math.max(...ys) - Math.min(...ys)) * 1.5 * ratio, 520)
    vw = Math.min(vw, MAP_W); const vh = vw / ratio
    const x0 = Math.min(Math.max(cx - vw / 2, 0), MAP_W - vw); const y0 = Math.min(Math.max(cy - vh / 2, 0), MAP_H - vh)
    return { x0, y0, vw, vh }
  }, [stops])
  const cur = stops.find((s) => s.id === sel) ?? null
  const pct = (v: number, tot: number) => `${(v / tot) * 100}%`
  return (
    <div className={className}>
      <div className="relative w-full overflow-hidden rounded-3xl bg-[#6ee3ea] shadow-md ring-1 ring-line" style={{ aspectRatio: '16 / 10' }}>
        {/* the illustration, scaled so the crop window fills the box */}
        <div className="absolute left-0 top-0" style={{ width: `${(MAP_W / view.vw) * 100}%`, aspectRatio: `${MAP_W} / ${MAP_H}`, transform: `translate(${-(view.x0 / MAP_W) * 100}%, ${-(view.y0 / MAP_H) * 100}%)` }}>
          <img src={`${import.meta.env.BASE_URL}maps/pik-map.webp`} alt="" draggable={false} className="block h-full w-full select-none" />
          {line.length > 1 && (
            <svg aria-hidden="true" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
              <polyline points={line.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity="0.9" />
              <polyline points={line.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#0996b4" strokeWidth="3.5" strokeDasharray="1 9" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="route-dash" />
            </svg>
          )}
          {stops.map((s) => {
            const first = s.nums[0] === 1; const last = s.nums.includes(checkpoints.length)
            return (
              <button key={s.id} type="button" onClick={() => setSel(s.id === sel ? null : s.id)} aria-pressed={sel === s.id}
                aria-label={`${s.name} (${s.nums.map((n) => `#${n}`).join(', ')})`}
                style={{ left: pct(s.x, MAP_W), top: pct(s.y, MAP_H), translate: '-50% -100%' }}
                className={`absolute z-10 flex flex-col items-center ${sel === s.id ? 'z-20' : ''}`}>
                <span className={`anim-ring ${sel === s.id ? 'anim-ring-on' : ''} relative flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-white px-1 text-xs font-extrabold shadow-lg ${first ? 'bg-secondary text-white' : last ? 'bg-gold text-ink' : 'bg-primary text-white'}`}>
                  <span className="relative">{s.nums.length > 2 ? `${s.nums[0]}+` : s.nums.join('·')}</span>
                </span>
                <span aria-hidden="true" className="-mt-1 h-2 w-2 rotate-45 bg-white" />
              </button>
            )
          })}
        </div>
        {!stops.length && <p className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 p-2 text-center text-xs font-bold text-ink shadow">{t('q.mapNonePlaced')}</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-ink-muted">
        <span className="font-bold text-ink">{t('q.mapPlaced', { placed, total: checkpoints.length })}</span>
        <span className="flex items-center gap-2"><i className="inline-block h-2.5 w-2.5 rounded-full bg-secondary" />{t('q.start')}<i className="inline-block h-2.5 w-2.5 rounded-full bg-gold" />{t('q.end')}</span>
      </div>
      <p className="mt-0.5 text-[11px] text-ink-muted">{t('q.mapDisclaimer')}</p>
      {cur && (
        <div role="status" className="mt-2 flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-line anim-pop">
          <MapPin className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold text-ink">{cur.name}</p><p className="text-xs text-ink-muted">{t('q.mapStops', { list: cur.nums.map((n) => `#${n}`).join(', ') })}</p></div>
          <Link to={`/destinations/${cur.id}`} className="shrink-0 text-xs font-extrabold text-primary underline-offset-4 hover:underline">{t('q.openDestination')}</Link>
        </div>
      )}
    </div>
  )
}
