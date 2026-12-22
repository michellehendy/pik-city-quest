import { Flame, Pencil, Settings2, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEMO_AUTH, useAuth } from '../features/auth/AuthProvider'
import { levelFor } from '../features/gamification/levels'
import { streaks } from '../features/gamification/engine'
import { usePersonal } from '../features/gamification/usePersonal'
import { ProgressBar, useLocalized } from '../features/home/ui'
import { AccountSettings, Avatar, EditProfileSheet } from '../features/profile/Account'
import { Achievements } from '../features/profile/Achievements'
import { Moments } from '../features/profile/Moments'
import { Passport } from '../features/profile/Passport'
import { Support } from '../features/profile/Support'

/** Three simple groups: My Collections (Passport, Achievements, Moments), My Account, Support. `?tab=` keeps older links working. */
const COLLECTION_TABS = ['passport', 'achievements', 'moments'] as const
type Group = 'collections' | 'account' | 'support'
const GROUPS: Group[] = ['collections', 'account', 'support']

export default function ProfilePage() {
  const { t, i18n } = useTranslation(); const { n } = useLocalized(); const { user, profile } = useAuth()
  const [sp, setSp] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const raw = sp.get('tab') === 'trophies' ? 'achievements' : sp.get('tab') ?? 'passport'
  const group: Group = raw === 'account' || raw === 'support' ? raw : 'collections'
  const sub = (COLLECTION_TABS as readonly string[]).includes(raw) ? (raw as (typeof COLLECTION_TABS)[number]) : 'passport'
  const go = (tab: string) => setSp({ tab }, { replace: true })
  const q = usePersonal()
  const xp = q.data?.snap.xp ?? 0; const lv = levelFor(xp)
  const st = streaks((q.data?.snap.checkins ?? []).map((c) => c.date))
  const joined = user?.createdAt ? new Date(user.createdAt).toLocaleDateString(i18n.language === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-3">
      <section aria-label={t('profile.title')} className="rounded-2xl bg-white p-3 shadow-md ring-1 ring-line">
        <div className="flex items-start gap-3">
          <Avatar src={user?.avatarUrl} className="h-16 w-16" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold text-ink">{user?.name}</h1>
            {profile?.username && <p className="truncate text-xs font-bold text-primary">@{profile.username}</p>}
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
            {profile?.bio && <p className="mt-0.5 text-xs text-ink">{profile.bio}</p>}
          </div>
          <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-aqua/25 px-3 text-xs font-extrabold text-primary"><Pencil className="h-3.5 w-3.5" aria-hidden="true" />{t('acct.editShort')}</button>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-bold text-ink-muted">
          <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />{t('home.level')} {lv.level} · {n(xp)} XP</span>
          {st.current > 0 && <span className="inline-flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-gold" aria-hidden="true" />{t('checkin.streak', { count: st.current })}</span>}
          {joined && <span>{t('acct.joined', { date: joined })}</span>}
        </p>
        <div className="mt-1.5"><ProgressBar pct={lv.pct} label={t('home.level')} /></div>
      </section>
      <EditProfileSheet open={editing} onClose={() => setEditing(false)} />

      <div role="tablist" aria-label={t('profile.title')} className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-line">
        {GROUPS.map((g) => (
          <button key={g} role="tab" type="button" aria-selected={group === g} onClick={() => go(g === 'collections' ? sub : g)}
            className={`min-h-10 rounded-full px-1 text-xs font-extrabold transition ${group === g ? 'bg-primary text-white shadow' : 'text-primary hover:bg-aqua/20'}`}>{t(`profile.group.${g}`)}</button>
        ))}
      </div>

      {group === 'collections' && (
        <div className="mt-3 flex gap-1.5" role="group" aria-label={t('profile.group.collections')}>
          {COLLECTION_TABS.map((k) => <button key={k} type="button" aria-pressed={sub === k} onClick={() => go(k)} className={`min-h-9 flex-1 rounded-full px-2 text-xs font-extrabold ring-1 transition ${sub === k ? 'bg-aqua/30 text-primary ring-primary/40' : 'bg-white text-ink-muted ring-line'}`}>{t(`profile.tab.${k}`)}</button>)}
        </div>
      )}
      <div role="tabpanel" className="mt-3">
        {group === 'collections' && sub === 'passport' && <Passport />}
        {group === 'collections' && sub === 'achievements' && <Achievements />}
        {group === 'collections' && sub === 'moments' && <Moments />}
        {group === 'account' && <AccountSettings />}
        {group === 'support' && <Support />}
      </div>
      {DEMO_AUTH && <p className="mt-6 text-center text-xs"><Link to="/admin/gamification" className="inline-flex min-h-11 items-center gap-1 font-bold text-primary underline-offset-4 hover:underline"><Settings2 className="h-4 w-4" aria-hidden="true" />{t('gadmin.link')}</Link></p>}
    </div>
  )
}
