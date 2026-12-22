import { CalendarCheck, Check, Flame, Star } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthProvider'
import { CHECKIN_XP, streaks } from '../gamification/engine'
import { runUnlocks, usePersonal, useRefreshPersonal } from '../gamification/usePersonal'
import { homeService } from '../../services/homeService'
import { checkinDemo } from '../../services/profile'
import { wibParts } from '../../lib/wib'
import { Skeleton } from './ui'

const STEPS = [1, 3, 7, 14]

/** Daily check-in: one +5 XP reward per WIB calendar day. The service enforces the rule; the button state is only a hint. */
export function DailyCheckIn() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const q = usePersonal(); const refresh = useRefreshPersonal()
  const [busy, setBusy] = useState(false)
  const [, bump] = useState(0)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  if (q.isPending) return <div className="mx-4 mt-3"><Skeleton className="h-24" /></div>
  const list = q.data?.snap.checkins ?? []
  const realDone = list.some((c) => c.date === wibParts().date)
  // After onboarding is replayed, an already-claimed check-in shows a preview so the +5 XP moment can be demonstrated. It never touches real records.
  const demo = realDone && checkinDemo.get(user!.id) === 'fresh'
  const done = realDone && !demo
  const st = streaks(list.map((c) => c.date))
  const go = async () => {
    if (busy || done) return
    if (demo) {
      checkinDemo.set(user!.id, 'done'); bump((n) => n + 1)
      window.dispatchEvent(new CustomEvent('pik:xp', { detail: { xp: CHECKIN_XP, demo: true } }))
      setMsg({ kind: 'ok', text: t('checkin.demoSuccess', { xp: CHECKIN_XP }) })
      return
    }
    setBusy(true); setMsg(null)
    try {
      const r = await homeService.checkIn(user!.id)
      if (r.ok) {
        checkinDemo.set(user!.id, 'done')
        window.dispatchEvent(new CustomEvent('pik:xp', { detail: r.awardedXp }))
        setMsg({ kind: 'ok', text: t('checkin.success', { xp: r.awardedXp }) })
        await runUnlocks(user!.id)
      } else setMsg({ kind: 'ok', text: t('checkin.already') })
      await refresh()
    } catch { setMsg({ kind: 'err', text: t('checkin.error') }) } finally { setBusy(false) }
  }
  return (
    <section aria-labelledby="ci-h" className="mx-4 mt-3 rounded-2xl bg-white p-3 shadow-md ring-1 ring-line">
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-aqua/30 text-primary' : 'bg-gold/30 text-ink'}`}><CalendarCheck className="h-6 w-6" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="ci-h" className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold tracking-wide text-ink">{t('checkin.title')}{demo && <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-extrabold tracking-normal text-ink">{t('checkin.demoChip')}</span>}</h2>
          <p className="text-xs text-ink-muted">{done ? t('checkin.doneSub') : t('checkin.sub')}</p>
        </div>
        <button type="button" onClick={go} disabled={busy || done} aria-live="polite"
          className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold ${done ? 'bg-aqua/25 text-primary' : 'btn3d bg-gold text-ink'} disabled:cursor-default`}>
          {done ? <><Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />{t('checkin.checkedIn')}</> : <>{t('checkin.cta')}<span className="inline-flex items-center gap-0.5 rounded-full bg-white/70 px-1.5 text-xs"><Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />+{CHECKIN_XP} XP</span></>}
        </button>
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2">
        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ink"><Flame className={`h-4 w-4 ${st.current ? 'text-gold' : 'text-ink-muted'}`} aria-hidden="true" />{t('checkin.streak', { count: st.current })}</span>
        <ol className="ml-auto flex items-center gap-1" aria-label={t('checkin.milestones')}>
          {STEPS.map((n) => <li key={n} className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${st.best >= n ? 'bg-gold text-ink' : 'bg-surface text-ink-muted'}`}>{n}</li>)}
        </ol>
      </div>
      {msg && <p role="status" className={`anim-pop mt-2 rounded-xl px-3 py-2 text-xs font-bold ${msg.kind === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'}`}>{msg.text}</p>}
    </section>
  )
}
