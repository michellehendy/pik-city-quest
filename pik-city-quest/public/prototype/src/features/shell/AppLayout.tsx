import { Award, LogOut, Share2, Stamp, Star, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { BRAND, NAV_ICONS } from '../../brand/assets'
import { TaupikSheet } from '../taupik/TaupikSheet'
import { useLocalized } from '../home/ui'
import { MissionPlay } from '../home/MissionPlay'
import { AddMomentSheet } from '../profile/Moments'
import { StoryShareSheet, type StoryMission } from '../profile/StoryShare'
import { homeService } from '../../services/homeService'
import { runUnlocks, type UnlockEvent } from '../gamification/usePersonal'
import { BottomNav, isActive, NAV_ITEMS } from './BottomNav'

const COLORS = ['#ffc72c', '#10c8d2', '#ffe8a3', '#6ee3ea', '#fff56e', '#0996b4']
/** Burst of confetti from the XP toast. Purely decorative; hidden for reduced-motion users. */
function Confetti() {
  const bits = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ i, dx: (Math.random() - 0.5) * 340, dy: -60 - Math.random() * 150, r: (Math.random() - 0.5) * 900, c: COLORS[i % COLORS.length], d: Math.random() * 120 })), [])
  return (
    <div aria-hidden="true" className="confetti-layer">
      {bits.map((b) => <span key={b.i} className="confetti" style={{ top: '4.5rem', background: b.c, animationDelay: `${b.d}ms`, ['--dx' as string]: `${b.dx}px`, ['--dy' as string]: `${b.dy}px`, ['--r' as string]: `${b.r}deg` }} />)}
    </div>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { signOut, user, profile } = useAuth()
  const navigate = useNavigate()
  const [chat, setChat] = useState(false)
  const [toast, setToast] = useState<{ id: number; xp: number; demo?: boolean } | null>(null)
  const [play, setPlay] = useState<string | null>(null)
  useEffect(() => { const h = (e: Event) => setPlay((e as CustomEvent<string>).detail); window.addEventListener('pik:play', h); return () => window.removeEventListener('pik:play', h) }, [])
  const [adding, setAdding] = useState<{ dest?: string } | null>(null)
  useEffect(() => { const h = (e: Event) => setAdding({ dest: (e as CustomEvent<{ dest?: string }>).detail?.dest }); window.addEventListener('pik:addmoment', h); return () => window.removeEventListener('pik:addmoment', h) }, [])
  const { tr } = useLocalized()
  const [unlock, setUnlock] = useState<{ id: number; ev: UnlockEvent } | null>(null)
  const [prompt, setPrompt] = useState<StoryMission | null>(null)
  const [story, setStory] = useState<StoryMission | null>(null)
  useEffect(() => {
    if (!user) return
    let timer: ReturnType<typeof setTimeout>
    const load = async (id: string, direct: boolean) => {
      const m = await homeService.missionById(user.id, id)
      if (!m) return
      const sm = { id: m.id, questId: m.questId, name: tr(m.name), destId: m.destinationId, place: [m.destinationName, m.areaLabel].filter(Boolean).join(' · '), xp: m.xp }
      if (direct) { setPrompt(null); return setStory(sm) }
      setPrompt(sm); clearTimeout(timer); timer = setTimeout(() => setPrompt(null), 12000)
    }
    const h = (e: Event) => void load((e as CustomEvent<string>).detail, false)
    const d = (e: Event) => void load((e as CustomEvent<string>).detail, true)
    window.addEventListener('pik:missiondone', h); window.addEventListener('pik:story', d)
    return () => { window.removeEventListener('pik:missiondone', h); window.removeEventListener('pik:story', d); clearTimeout(timer) }
  }, [user, tr])
  // Silent first pass for existing accounts, then announce only genuinely new stamps / achievements.
  useEffect(() => { if (user) void runUnlocks(user.id) }, [user])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const h = (e: Event) => { const raw = (e as CustomEvent<UnlockEvent>).detail; const ev = profile?.notif.achievements === false ? { ...raw, achievements: [] } : raw; if (!ev.achievements.length && !ev.stamps.length) return; setUnlock({ id: Date.now(), ev }); clearTimeout(timer); timer = setTimeout(() => setUnlock(null), 5200) }
    window.addEventListener('pik:unlock', h)
    return () => { window.removeEventListener('pik:unlock', h); clearTimeout(timer) }
  }, [profile?.notif.achievements])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const h = (e: Event) => { const d = (e as CustomEvent<number | { xp: number; demo?: boolean }>).detail; setToast(typeof d === 'number' ? { id: Date.now(), xp: d } : { id: Date.now(), xp: d.xp, demo: d.demo }); clearTimeout(timer); timer = setTimeout(() => setToast(null), 2700) }
    window.addEventListener('pik:xp', h)
    return () => { window.removeEventListener('pik:xp', h); clearTimeout(timer) }
  }, [])
  return (
    <div className="relative flex h-full flex-col bg-surface">
      <header className="shrink-0 bg-white pb-2 pt-6 shadow-sm lg:pt-3">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <Link to="/profile" aria-label={t('nav.profile')} title={t('nav.profile')} className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-primary to-secondary text-base font-extrabold uppercase text-white shadow-sm ring-2 ring-white transition active:scale-95">{user?.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : (user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}</Link>
            <Link to="/home" className="text-base font-extrabold text-primary">{t('app.name')}</Link>
          </div>
          {/* Desktop navigation: Home, Quests, Map, TauPIK, Profile */}
          <nav aria-label={t('nav.main')} className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map(({ key, to, Fallback, match }, i) => {
              const active = isActive(pathname, match)
              const png = NAV_ICONS[key]
              return (
                <span key={key} className="flex items-center gap-1">
                  {i === 3 && (
                    <button type="button" onClick={() => setChat(true)} className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-ink-muted transition hover:bg-aqua/15 hover:text-primary">
                      <img src={BRAND.taupik} alt="" width={24} height={24} className="h-6 w-6 object-contain" />{t('nav.taupik')}
                    </button>
                  )}
                  <Link to={to} aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-2 rounded-full px-3 text-sm transition ${active ? 'bg-aqua/25 font-bold text-primary' : 'font-medium text-ink-muted hover:bg-aqua/15 hover:text-primary'}`}>
                    {png ? <img src={png} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" /> : <Fallback className="h-[18px] w-[18px]" aria-hidden="true" />}{t(`nav.${key}`)}
                  </Link>
                </span>
              )
            })}
          </nav>
          <div className="flex items-center gap-1.5">
            <LanguageSwitcher />
            <button type="button" aria-label={t('common.logout')} title={t('common.logout')} onClick={async () => { await signOut(); navigate('/', { replace: true }) }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white/90 text-primary shadow-sm hover:bg-aqua/20"><LogOut className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto pb-24 lg:pb-8"><div key={pathname} className="page-enter"><Outlet /></div></main>
      {/* Floating TauPIK: compact on phones so it never covers the content or the nav; labelled on larger screens. */}
      <button type="button" onClick={() => setChat(true)} aria-label={t('taupik.open')}
        className="anim-float absolute bottom-[4.75rem] right-3 z-30 flex items-center gap-2 rounded-full bg-white p-1 shadow-xl ring-2 ring-primary md:pr-4 lg:bottom-6 lg:right-6">
        <img src={BRAND.taupik} alt="" width={48} height={48} className="anim-wiggle h-12 w-12 rounded-full bg-sand/50 object-contain p-0.5" />
        <span className="hidden text-sm font-extrabold text-primary md:inline">{t('taupik.ask')}</span>
      </button>
      {toast && (
        <div key={toast.id} role="status" className="anim-toast pointer-events-none absolute left-1/2 top-16 z-50 flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-extrabold text-ink shadow-xl">
          <Star className="anim-star h-5 w-5 fill-white text-ink" aria-hidden="true" />{toast.demo ? t('checkin.demoToast', { xp: toast.xp }) : t('pages.awarded', { xp: toast.xp })}
        </div>
      )}
      {toast && <Confetti key={`c${toast.id}`} />}
      {prompt && !story && (
        <div role="status" className="anim-pop absolute inset-x-3 bottom-[4.75rem] z-40 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-2xl ring-2 ring-primary lg:bottom-6 lg:left-auto lg:right-24 lg:w-96">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-ink"><Share2 className="h-5 w-5" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1 text-sm"><span className="block font-extrabold text-ink">{t('story.promptTitle')}</span><span className="block truncate text-xs text-ink-muted">{prompt.name}</span></span>
          <button type="button" onClick={() => { setStory(prompt); setPrompt(null) }} className="btn3d min-h-10 shrink-0 rounded-full bg-primary px-3 text-xs font-extrabold text-white">{t('story.promptCta')}</button>
          <button type="button" onClick={() => setPrompt(null)} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}
      <StoryShareSheet mission={story} onClose={() => setStory(null)} />
      {unlock && (
        <Link key={unlock.id} to={unlock.ev.stamps.length ? '/profile?tab=passport' : '/profile?tab=achievements'} onClick={() => setUnlock(null)} role="status"
          className="anim-pop absolute left-3 right-3 top-28 z-50 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-2xl ring-2 ring-gold">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-ink">{unlock.ev.stamps.length ? <Stamp className="h-6 w-6" aria-hidden="true" /> : <Award className="h-6 w-6" aria-hidden="true" />}</span>
          <span className="min-w-0 text-sm">
            {unlock.ev.stamps.map((d) => <span key={d.id} className="block font-extrabold text-ink">{t('passport.newStamp', { name: d.name })}</span>)}
            {unlock.ev.achievements.map((a) => <span key={a.id} className="block font-extrabold text-ink">{t('trophy.unlocked', { title: tr(a.title) })}</span>)}
            <span className="block text-xs font-bold text-primary">{t('trophy.viewIt')}</span>
          </span>
        </Link>
      )}
      {user && <AddMomentSheet open={!!adding} onClose={() => setAdding(null)} uid={user.id} initialDest={adding?.dest} onSaved={() => { setAdding(null); window.dispatchEvent(new Event('pik:momentschanged')) }} />}
      <MissionPlay missionId={play} onClose={() => setPlay(null)} />
      <BottomNav />
      <TaupikSheet open={chat} onClose={() => setChat(false)} />
    </div>
  )
}
