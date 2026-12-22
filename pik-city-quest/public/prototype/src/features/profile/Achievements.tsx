import { Award, CalendarCheck, Check, Compass, Crown, Download, Flag, Flame, Footprints, Gem, Landmark, Lock, Map as MapIcon, Medal, Rocket, Share2, Star, Target, Trees, Trophy, Utensils, Waves, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/BottomSheet'
import { useAuth } from '../auth/AuthProvider'
import { metricsOf, thresholdOf, tierOf, tracksOf, valueOf, type AchDef, type AchIcon, type Tier, type Track } from '../gamification/engine'
import { renderShareCard, shareOrDownload } from '../gamification/shareCard'
import { usePersonal } from '../gamification/usePersonal'
import { ProgressBar, QueryBoundary, Skeleton, useLocalized } from '../home/ui'
import { getAchievements, passportDests } from '../../services/personal'

export const ICONS: Record<AchIcon, LucideIcon> = { footprints: Footprints, compass: Compass, map: MapIcon, trophy: Trophy, flag: Flag, star: Star, crown: Crown, medal: Medal, calendar: CalendarCheck, flame: Flame, utensils: Utensils, landmark: Landmark, trees: Trees, waves: Waves, target: Target, gem: Gem, rocket: Rocket }
const fmtTs = (ts: number, lang: string) => new Date(ts).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const HEX = '[clip-path:polygon(50%_0,93%_25%,93%_75%,50%_100%,7%_75%,7%_25%)]'
const TIER_BG: Record<Tier, string> = {
  bronze: 'from-[#f0b27a] to-[#a8642c]', silver: 'from-[#f1f5f7] to-[#9aa8b0]', gold: 'from-[#FCBD1E] to-[#e29a00]', platinum: 'from-[#bff3f6] to-[#4CC3CA]',
}

/** Hexagonal medal: metallic when earned (colour = tier), flat grey with a lock when not. Deliberately unlike the round passport stamps. */
export function Medal3D({ icon, tier, on, size = 'h-16 w-16', level }: { icon: AchIcon; tier: Tier; on: boolean; size?: string; level?: number }) {
  const Icon = ICONS[icon] ?? Award
  return (
    <span className={`relative inline-block ${size}`}>
      <span className={`absolute inset-0 ${HEX} bg-gradient-to-b ${on ? TIER_BG[tier] : 'from-[#e3eaed] to-[#c3cfd4]'}`} />
      <span className={`absolute inset-[7%] ${HEX} flex items-center justify-center bg-gradient-to-b ${on ? 'from-white/55 to-transparent' : 'from-white/50 to-transparent'}`}>
        <Icon className={`h-[46%] w-[46%] ${on ? 'text-ink drop-shadow' : 'text-[#9aa8b0]'}`} strokeWidth={2.2} aria-hidden="true" />
      </span>
      {!on && <Lock className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-white p-0.5 text-ink-muted shadow" aria-hidden="true" />}
      {on && level !== undefined && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-white shadow ring-2 ring-white">Lv {level}</span>}
    </span>
  )
}

export function Achievements() {
  const { t } = useTranslation(); const { lang, tr } = useLocalized(); const { user } = useAuth()
  const q = usePersonal()
  const [open, setOpen] = useState<Track | null>(null)
  const [note, setNote] = useState<string | null>(null)
  return (
    <QueryBoundary query={q} skeleton={<Skeleton className="h-72" />}>
      {({ snap, unlocked }) => {
        const dests = passportDests(); const m = metricsOf(snap, dests)
        const act = getAchievements().filter((a) => a.active)
        const tracks = tracksOf(act)
        const val = (a: AchDef) => valueOf(a, m, snap, dests)
        const need = (a: AchDef) => thresholdOf(a, dests)
        const stat = (tk: Track) => {
          const earned = tk.tiers.filter((a) => unlocked[a.id]).length
          const next = tk.tiers.find((a) => !unlocked[a.id]) ?? null
          const cur = tk.tiers[Math.max(0, earned - 1)]
          const prevT = earned > 0 ? tk.tiers[earned - 1].threshold : 0
          const pct = next ? Math.round((Math.min(val(next), need(next)) / need(next)) * 100) : 100
          void prevT
          return { earned, next, cur, pct, tier: earned > 0 ? tierOf(earned - 1, tk.tiers.length) : tierOf(0, tk.tiers.length) }
        }
        const have = act.filter((a) => unlocked[a.id])
        const pctAll = act.length ? Math.round((have.length / act.length) * 100) : 0
        const recent = have.filter((a) => a.category === 'explorer' && a.id !== 'first_adventure' && unlocked[a.id]).sort((a, b) => unlocked[b.id] - unlocked[a.id]).slice(0, 4)
        const share = async (a: AchDef) => {
          setNote(null)
          try {
            const blob = await renderShareCard({ title: tr(a.title), desc: tr(a.desc), name: (user?.name ?? '').split(/\s+/)[0], kicker: t('trophy.shareKicker'), brand: 'PIK City Quest', footer: t('trophy.shareFooter') })
            const r = await shareOrDownload(blob, `pik-achievement-${a.id}.png`, `${tr(a.title)} · PIK City Quest`)
            setNote(r === 'downloaded' ? t('trophy.downloaded') : r === 'shared' ? t('trophy.shared') : null)
          } catch { setNote(t('trophy.shareError')) }
        }
        return (
          <div className="space-y-3">
            <section aria-labelledby="tr-h" className="rounded-3xl bg-gradient-to-br from-[#04738D] to-[#05A2AA] p-3 text-white shadow-lg">
              <h2 id="tr-h" className="flex items-center gap-2 text-xl font-extrabold"><Trophy className="h-6 w-6 text-gold" aria-hidden="true" />{t('trophy.title')}</h2>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                {[[have.length, t('trophy.unlockedN')], [act.length, t('trophy.availableN')], [`${pctAll}%`, t('trophy.completion')]].map(([v, l]) => <div key={String(l)} className="rounded-xl bg-white/15 px-1 py-2"><dd className="text-xl font-extrabold leading-none">{v}</dd><dt className="mt-1 text-[10px] font-semibold text-white/90">{l}</dt></div>)}
              </dl>
              <div className="mt-2"><ProgressBar pct={pctAll} label={t('trophy.completion')} tone="bg-gradient-to-r from-gold to-lemon" /></div>
            </section>

            <section aria-labelledby="ru-h">
              <h3 id="ru-h" className="text-base font-extrabold text-ink">{t('trophy.recent')}</h3>
              {recent.length === 0
                ? <p className="mt-1 rounded-2xl bg-white p-3 text-sm text-ink-muted shadow-sm ring-1 ring-line">{t('trophy.recentEmpty')}</p>
                : <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">{recent.map((a) => {
                  const tk = tracks.find((x) => x.tiers.some((y) => y.id === a.id))!
                  return <li key={a.id} className="w-20 shrink-0 text-center"><button type="button" onClick={() => setOpen(tk)} className="w-full"><Medal3D icon={a.icon} tier={tierOf(tk.tiers.indexOf(a), tk.tiers.length)} on size="mx-auto h-14 w-14" /><span className="mt-1 line-clamp-2 block text-[11px] font-extrabold leading-tight text-ink">{tr(a.title)}</span><span className="block text-[10px] text-ink-muted">{fmtTs(unlocked[a.id], lang)}</span></button></li>
                })}</ul>}
            </section>

            <ul className="grid grid-cols-2 gap-2" aria-label={t('trophy.title')}>
              {tracks.map((tk) => {
                const s = stat(tk); const done = !s.next; const cur = s.earned > 0
                return (
                  <li key={tk.key}>
                    <button type="button" onClick={() => setOpen(tk)} className={`flex h-full w-full flex-col items-center rounded-2xl p-2.5 text-center shadow-md ring-1 transition active:scale-95 ${cur ? 'bg-gradient-to-b from-gold/20 to-white ring-gold/60' : 'bg-white ring-line'}`}>
                      <span className={cur ? 'anim-float' : 'opacity-70'}><Medal3D icon={tk.icon} tier={s.tier} on={cur} size="h-14 w-14" level={cur ? s.earned : undefined} /></span>
                      <span className="mt-2.5 line-clamp-2 min-h-8 text-xs font-extrabold leading-tight text-ink">{tr((cur ? s.cur : tk.tiers[0]).title)}</span>
                      {done
                        ? <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-primary"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />{t('trophy.maxed')}</span>
                        : <span className="mt-1 w-full"><span className="block text-[10px] font-bold text-ink-muted">{Math.min(val(s.next!), need(s.next!))}/{need(s.next!)}</span><ProgressBar pct={s.pct} label={tr(s.next!.title)} tone="bg-gradient-to-r from-gold to-lemon" /></span>}
                      <span className="mt-1.5 flex w-full gap-0.5" aria-hidden="true">{tk.tiers.map((a) => <span key={a.id} className={`h-1 flex-1 rounded-full ${unlocked[a.id] ? 'bg-gold' : 'bg-line'}`} />)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <BottomSheet open={!!open} onClose={() => { setOpen(null); setNote(null) }} title={open ? tr((stat(open).earned > 0 ? stat(open).cur : open.tiers[0]).title) : ''}>
              {open && (
                <div>
                  <div className="flex justify-center"><Medal3D icon={open.icon} tier={stat(open).tier} on={stat(open).earned > 0} size="h-24 w-24" level={stat(open).earned || undefined} /></div>
                  <p className="mt-4 text-center text-xs font-extrabold text-primary">{t(`trophy.cat.${open.category}`)}</p>
                  <ol className="mt-3 space-y-2">
                    {open.tiers.map((a, i) => {
                      const on = !!unlocked[a.id]; const tier = tierOf(i, open.tiers.length)
                      return (
                        <li key={a.id} className={`flex items-center gap-3 rounded-2xl p-2.5 ring-1 ${on ? 'bg-gold/15 ring-gold' : 'bg-surface ring-line'}`}>
                          <Medal3D icon={open.icon} tier={tier} on={on} size="h-11 w-11" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-extrabold text-ink">{tr(a.title)} <span className="text-[11px] font-bold text-ink-muted">· {t(`trophy.tier.${tier}`)}</span></span>
                            <span className="block text-xs text-ink-muted">{tr(a.desc)}</span>
                            <span className="block text-[11px] font-bold text-ink-muted">{on ? t('trophy.unlockedOn', { date: fmtTs(unlocked[a.id], lang) }) : t('trophy.progressOf', { got: Math.min(val(a), need(a)), total: need(a) })}</span>
                          </span>
                          {on && a.shareable && <button type="button" onClick={() => share(a)} aria-label={t('trophy.share')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Share2 className="h-4 w-4" aria-hidden="true" /><Download className="sr-only" /></button>}
                        </li>
                      )
                    })}
                  </ol>
                  {note && <p role="status" className="mt-2 text-center text-xs font-bold text-primary">{note}</p>}
                  <p className="mt-2 text-center text-[11px] text-ink-muted">{t('trophy.privacy')}</p>
                </div>
              )}
            </BottomSheet>
          </div>
        )
      }}
    </QueryBoundary>
  )
}
