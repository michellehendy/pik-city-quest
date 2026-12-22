import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, Lock, MapPin } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/BottomSheet'
import { useAuth } from '../auth/AuthProvider'
import { PASSPORT_AREAS, areaName, metricsOf, type StampDest } from '../gamification/engine'
import { usePersonal } from '../gamification/usePersonal'
import { ProgressBar, QueryBoundary, Skeleton, useLocalized } from '../home/ui'
import { wibParts } from '../../lib/wib'
import { homeService } from '../../services/homeService'
import { passportDests } from '../../services/personal'

const fmt = (d: string, lang: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Passport: a short overview, then one expandable section per PIK area. Stamps unlock only through verified missions. */
export function Passport() {
  const { t } = useTranslation(); const { lang } = useLocalized(); const { user } = useAuth()
  const q = usePersonal()
  const [open, setOpen] = useState<string | null>(null)
  const [detail, setDetail] = useState<StampDest | null>(null)
  const dests = useMemo(() => passportDests().filter((d) => d.enabled), [q.data])
  return (
    <QueryBoundary query={q} skeleton={<Skeleton className="h-72" />}>
      {({ snap }) => {
        const m = metricsOf(snap, dests)
        const got = dests.filter((d) => snap.visits[d.id])
        const today = wibParts().date
        const areas = PASSPORT_AREAS.map((a) => { const items = dests.filter((d) => d.areaId === a); const g = items.filter((d) => snap.visits[d.id]).length; return { id: a as string, name: areaName(a) ?? a, items, g, pct: items.length ? Math.round((g / items.length) * 100) : 0, full: items.length > 0 && g === items.length } })
        return (
          <div className="space-y-3">
            <section aria-labelledby="pp-h" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#04738D] to-[#05A2AA] p-4 text-white shadow-lg">
              <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full border-[14px] border-white/10" />
              <p className="text-[11px] font-bold tracking-[0.2em] text-sand">PIK TOURISM BOARD</p>
              <h2 id="pp-h" className="mt-0.5 text-2xl font-extrabold tracking-wide">{t('passport.title')}</h2>
              <p className="text-sm text-white/90">{t('passport.holder', { name: user?.name ?? '' })}</p>
              <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[[m.destinations, t('passport.visited')], [got.length, t('passport.stamps')], [`${m.passport_pct}%`, t('passport.progress')], [`${m.areas}/${PASSPORT_AREAS.length}`, t('passport.areas')]].map(([v, l]) => (
                  <div key={String(l)} className="rounded-xl bg-white/15 px-1 py-2"><dd className="text-lg font-extrabold leading-none">{v}</dd><dt className="mt-1 text-[10px] font-semibold leading-tight text-white/90">{l}</dt></div>
                ))}
              </dl>
              <div className="mt-3"><ProgressBar pct={m.passport_pct} label={t('passport.progress')} tone="bg-gradient-to-r from-gold to-lemon" /></div>
            </section>

            <ul className="space-y-2" aria-label={t('passport.byArea')}>
              {areas.map((a) => {
                const isOpen = open === a.id
                return (
                  <li key={a.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
                    <h3>
                      <button type="button" aria-expanded={isOpen} aria-controls={`pa-${a.id}`} onClick={() => setOpen(isOpen ? null : a.id)} className="flex w-full items-center gap-3 p-3 text-left">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${a.full ? 'bg-gold text-ink' : 'bg-aqua/25 text-primary'}`}>{a.full ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" /> : <MapPin className="h-5 w-5" aria-hidden="true" />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold text-ink">{a.name} — {t('passport.collected', { got: a.g, total: a.items.length })}</span>
                          <span className="mt-1 flex items-center gap-2"><span className="min-w-0 flex-1"><ProgressBar pct={a.pct} label={a.name} tone="bg-gradient-to-r from-gold to-lemon" /></span><span className="text-xs font-extrabold text-primary">{a.pct}%</span></span>
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-ink-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                    </h3>
                    {isOpen && (
                      <div id={`pa-${a.id}`} className="border-t border-line p-3">
                        {a.full && <p className="anim-pop mb-3 rounded-xl bg-gold/25 px-3 py-2 text-center text-sm font-extrabold text-ink">🏅 {t('passport.areaDone', { area: a.name })}</p>}
                        {a.items.length === 0
                          ? <p className="text-center text-sm text-ink-muted">{t('passport.none')}</p>
                          : <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
                            {a.items.map((d) => {
                              const v = snap.visits[d.id]
                              const body = (
                                <>
                                  <div className="relative">
                                    <StampArt d={d} on={!!v} date={v ? fmt(v.date, lang) : ''} className="mx-auto w-full max-w-[7rem]" />
                                    {!v && <Lock className="absolute bottom-1 right-2 h-5 w-5 rounded-full bg-white p-0.5 text-ink-muted shadow" aria-hidden="true" />}
                                    {v && v.date === today && <span className="anim-pop absolute right-0 top-0 rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow">{t('passport.new')}</span>}
                                  </div>
                                  <p className={`mt-0.5 line-clamp-2 text-[11px] font-extrabold leading-tight ${v ? 'text-ink' : 'text-ink-muted'}`}>{d.name}</p>
                                  {v && <p className="text-[10px] font-semibold text-primary">{fmt(v.date, lang)}</p>}
                                </>
                              )
                              return <li key={d.id} className="text-center">{v ? <button type="button" onClick={() => setDetail(d)} aria-label={`${d.name}, ${t('passport.collectedOn', { date: fmt(v.date, lang) })}`} className="w-full">{body}</button> : <div aria-label={`${d.name} (${t('passport.locked')})`}>{body}</div>}</li>
                            })}
                          </ul>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="text-[11px] text-ink-muted">{t('passport.howTo')}</p>
            <StampDetail d={detail} snap={detail ? snap.visits[detail.id] : null} onClose={() => setDetail(null)} />
          </div>
        )
      }}
    </QueryBoundary>
  )
}

function StampDetail({ d, snap, onClose }: { d: StampDest | null; snap: { date: string; missionId: string } | null; onClose: () => void }) {
  const { t } = useTranslation(); const { lang, tr } = useLocalized(); const { user } = useAuth()
  const mq = useQuery({ queryKey: ['stamp-mission', snap?.missionId], enabled: !!snap, queryFn: () => homeService.missionById(user!.id, snap!.missionId) })
  return (
    <BottomSheet open={!!d && !!snap} onClose={onClose} title={d?.name ?? ''}>
      {d && snap && (
        <div className="text-center">
          <StampArt d={d} on date={fmt(snap.date, lang)} className="mx-auto w-44" />
          <p className="mt-2 text-sm font-extrabold text-ink">{d.areaLabel}</p>
          <p className="text-xs font-semibold text-ink-muted">{t('passport.collectedOn', { date: fmt(snap.date, lang) })}</p>
          {mq.data && <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-ink">{t('passport.unlockedBy', { name: tr(mq.data.name) })}</p>}
          <p className="mt-2 text-[11px] text-ink-muted">{t('passport.howTo')}</p>
        </div>
      )}
    </BottomSheet>
  )
}

/** Round "ink stamp" built from the destination's own verified photo. Locked stamps are the same artwork, faded and grey. */
function StampArt({ d, on, date, className = '' }: { d: { id: string; name: string; cover: { src: string } | null }; on: boolean; date?: string; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const rot = (([...d.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 17) - 8)
  const ring = on ? '#FCBD1E' : '#b8c4c8'
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={on ? d.name : `${d.name} (locked)`} className={className}>
      <defs><clipPath id={`c${uid}`}><circle cx="60" cy="60" r="36" /></clipPath><path id={`p${uid}`} d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" /></defs>
      <g transform={`rotate(${on ? rot : 0} 60 60)`}>
        <circle cx="60" cy="60" r="57" fill={on ? '#FFF8E0' : '#eef3f4'} stroke={ring} strokeWidth="3" strokeDasharray={on ? '0' : '5 4'} />
        <circle cx="60" cy="60" r="38" fill={on ? '#fff' : '#dbe3e6'} stroke={ring} strokeWidth="1.5" />
        {d.cover && <image href={`${import.meta.env.BASE_URL}${d.cover.src}`} x="24" y="24" width="72" height="72" preserveAspectRatio="xMidYMid slice" clipPath={`url(#c${uid})`} style={on ? undefined : { filter: 'grayscale(1)', opacity: 0.4 }} />}
        <text fontSize="8.5" fontWeight="800" letterSpacing="1.2" fill={on ? '#04738D' : '#8fa0a6'}><textPath href={`#p${uid}`} startOffset="50%" textAnchor="middle">{on ? `PIK PASSPORT · ${date ?? ''}`.toUpperCase() : 'PIK PASSPORT · LOCKED'}</textPath></text>
      </g>
    </svg>
  )
}
