import { Camera, Check, ChevronDown, ExternalLink, Trash2, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/BottomSheet'
import { BRAND } from '../../brand/assets'
import { DEMO_AUTH, useAuth } from '../auth/AuthProvider'
import { LANGS, type Lang } from '../../i18n'
import { NOTIF_KEYS, NOTIF_LIVE, PRIVACY_KEYS, checkUsername, processPhoto, type NotifKey, type PrivacyKey, type Visibility } from '../../services/profile'

const field = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-primary'
const LANG_NAMES: Record<Lang, string> = { id: 'Bahasa Indonesia', en: 'English' }

/** Profile photo: the saved or Google photo if there is one, otherwise the PIK sun logo. */
export function Avatar({ src, className = 'h-16 w-16' }: { src?: string | null; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-sand/60 ring-2 ring-white ${className}`}><img src={src || BRAND.sunLogo} alt="" className={src ? 'h-full w-full object-cover' : 'h-3/4 w-3/4 object-contain'} referrerPolicy="no-referrer" /></span>
}

/** Collapsible settings group. */
export function Fold({ id, icon, title, children, open, onToggle }: { id: string; icon: ReactNode; title: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <li className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <h3><button type="button" aria-expanded={open} aria-controls={`fold-${id}`} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 px-3 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aqua/25 text-primary">{icon}</span><span className="flex-1 text-sm font-extrabold text-ink">{title}</span><ChevronDown className={`h-5 w-5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" /></button></h3>
      {open && <div id={`fold-${id}`} className="space-y-2 border-t border-line p-3">{children}</div>}
    </li>
  )
}

export function Toggle({ label, sub, on, onChange, disabled, tag }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean; tag?: string }) {
  return (
    <label className={`flex min-h-12 items-center gap-3 rounded-xl bg-surface px-3 py-2 ${disabled ? 'opacity-60' : ''}`}>
      <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink">{label}{tag && <span className="ml-1.5 rounded-full bg-sand px-1.5 py-0.5 text-[10px] font-extrabold">{tag}</span>}</span>{sub && <span className="block text-[11px] text-ink-muted">{sub}</span>}</span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-primary' : 'bg-slate-300'} before:absolute before:left-0.5 before:top-0.5 before:h-5 before:w-5 before:rounded-full before:bg-white before:shadow before:transition ${on ? 'before:translate-x-5' : ''} peer-focus-visible:ring-2 peer-focus-visible:ring-primary`} />
    </label>
  )
}

export function EditProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation(); const { user, profile, updateProfile } = useAuth()
  const [name, setName] = useState(''); const [un, setUn] = useState(''); const [bio, setBio] = useState(''); const [photo, setPhoto] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setName(user?.name ?? ''); setUn(profile?.username ?? ''); setBio(profile?.bio ?? ''); setPhoto(profile?.photo ?? null); setErr(null); setOk(false) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async (f: File | undefined) => {
    if (!f) return
    const r = await processPhoto(f)
    if (!r.ok) return setErr(t(`acct.photoErr.${r.error}`))
    setErr(null); setPhoto(r.url)
  }
  const save = () => {
    const n = name.trim()
    if (n.length < 1 || n.length > 40) return setErr(t('acct.nameErr'))
    const u = un.trim().toLowerCase()
    if (u) { const e = checkUsername(user!.id, u); if (e) return setErr(t(`acct.userErr.${e}`)) }
    updateProfile({ displayName: n, username: u || undefined, bio: bio.trim().slice(0, 120) || undefined, photo })
    setOk(true); setErr(null); setTimeout(onClose, 700)
  }
  return (
    <BottomSheet open={open} onClose={onClose} title={t('acct.edit')}
      footer={<button type="button" onClick={save} className="btn3d min-h-11 w-full rounded-full bg-primary text-sm font-extrabold text-white">{ok ? t('acct.saved') : t('acct.save')}</button>}>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <Avatar src={photo || user?.avatarUrl} className="h-20 w-20" />
          <div className="flex flex-col gap-1.5">
            <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={t('acct.photo')} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
            <button type="button" onClick={() => ref.current?.click()} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-aqua/25 px-4 text-xs font-extrabold text-primary"><Camera className="h-4 w-4" aria-hidden="true" />{photo ? t('acct.replacePhoto') : t('acct.uploadPhoto')}</button>
            {photo && <button type="button" onClick={() => setPhoto(null)} className="min-h-9 rounded-full px-4 text-xs font-bold text-ink-muted underline">{t('acct.removePhoto')}</button>}
          </div>
        </div>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('acct.displayName')}</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={field} autoComplete="name" /></label>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('acct.username')}</span><input value={un} maxLength={20} onChange={(e) => setUn(e.target.value.replace(/\s/g, '').toLowerCase())} placeholder="pik.explorer" className={field} autoCapitalize="none" /><span className="mt-1 block text-[11px] text-ink-muted">{t('acct.usernameHelp')}</span></label>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('acct.bio')}</span><textarea value={bio} maxLength={120} rows={2} onChange={(e) => setBio(e.target.value)} className={`${field} py-2`} /></label>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('acct.email')}</span><input value={user?.email ?? ''} readOnly aria-readonly="true" className={`${field} bg-surface text-ink-muted`} /><span className="mt-1 block text-[11px] text-ink-muted">{t('acct.emailHelp')}</span></label>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">{err}</p>}
      </div>
    </BottomSheet>
  )
}

/** My Account: Edit Profile, Language, Notifications, Privacy, Security. */
export function AccountSettings() {
  const { t, i18n } = useTranslation(); const { user, profile, updateProfile, deleteAccount } = useAuth(); const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [del, setDel] = useState<0 | 1 | 2>(0); const [word, setWord] = useState(''); const [delMsg, setDelMsg] = useState<string | null>(null)
  const cur: Lang = i18n.language === 'id' ? 'id' : 'en'
  const tog = (k: string) => setOpen(open === k ? null : k)
  const setNotif = (k: NotifKey, v: boolean) => updateProfile({ notif: { [k]: v } as never })
  const setPriv = (k: PrivacyKey, v: boolean) => updateProfile({ privacy: { [k]: v } as never })
  const google = user?.provider === 'google'
  return (
    <div>
      <ul className="space-y-2">
        <li><button type="button" onClick={() => setEditing(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 text-left shadow-sm ring-1 ring-line"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-aqua/25 text-primary"><UserRound className="h-5 w-5" aria-hidden="true" /></span><span className="flex-1 text-sm font-extrabold text-ink">{t('acct.edit')}</span><ChevronDown className="h-5 w-5 -rotate-90 text-ink-muted" aria-hidden="true" /></button></li>

        <Fold id="lang" icon={<span className="text-xs font-extrabold">{cur.toUpperCase()}</span>} title={t('acct.language')} open={open === 'lang'} onToggle={() => tog('lang')}>
          <div role="radiogroup" aria-label={t('acct.language')} className="space-y-1.5">
            {LANGS.map((l) => <button key={l} type="button" role="radio" aria-checked={l === cur} lang={l} onClick={() => i18n.changeLanguage(l)} className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-sm ${l === cur ? 'bg-aqua/25 font-extrabold text-primary' : 'bg-surface font-medium text-ink'}`}>{LANG_NAMES[l]}{l === cur && <Check className="h-4 w-4" aria-hidden="true" />}</button>)}
          </div>
        </Fold>

        <Fold id="notif" icon={<span aria-hidden="true">🔔</span>} title={t('acct.notifications')} open={open === 'notif'} onToggle={() => tog('notif')}>
          <p className="text-[11px] text-ink-muted">{t('acct.notifNote')}</p>
          {NOTIF_KEYS.map((k) => { const live = NOTIF_LIVE.includes(k); return <Toggle key={k} label={t(`acct.notif.${k}`)} on={live ? !!profile?.notif[k] : false} disabled={!live} tag={live ? undefined : t('acct.soon')} onChange={(v) => setNotif(k, v)} /> })}
        </Fold>

        <Fold id="priv" icon={<span aria-hidden="true">🔒</span>} title={t('acct.privacy')} open={open === 'priv'} onToggle={() => tog('priv')}>
          <p className="text-[11px] text-ink-muted">{t('acct.privNote')}</p>
          <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('acct.priv.visibility')}</span>
            <select value={profile?.privacy.visibility ?? 'private'} onChange={(e) => updateProfile({ privacy: { visibility: e.target.value as Visibility } as never })} className={field}>{(['private', 'friends', 'public'] as const).map((v) => <option key={v} value={v}>{t(`acct.vis.${v}`)}</option>)}</select></label>
          {PRIVACY_KEYS.map((k) => <Toggle key={k} label={t(`acct.priv.${k}`)} on={!!profile?.privacy[k]} onChange={(v) => setPriv(k, v)} />)}
        </Fold>

        <Fold id="sec" icon={<span aria-hidden="true">🛡️</span>} title={t('acct.security')} open={open === 'sec'} onToggle={() => tog('sec')}>
          <p className="rounded-xl bg-surface px-3 py-2 text-sm text-ink"><span className="font-extrabold">{t('acct.signedInWith')}</span> {google ? 'Google' : t('acct.demoProvider')}</p>
          <p className="text-[11px] text-ink-muted">{t('acct.secNote')}</p>
          {google && <a href="https://myaccount.google.com/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary underline-offset-4 hover:underline"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('acct.manageGoogle')}</a>}
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
            <p className="text-sm font-extrabold text-red-800">{t('acct.delete')}</p>
            <p className="mt-0.5 text-xs text-red-900">{t('acct.deleteNote')}</p>
            <button type="button" onClick={() => { setDel(1); setWord(''); setDelMsg(null) }} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-extrabold text-red-700 ring-1 ring-red-300"><Trash2 className="h-4 w-4" aria-hidden="true" />{t('acct.delete')}</button>
          </div>
        </Fold>
      </ul>

      <EditProfileSheet open={editing} onClose={() => setEditing(false)} />
      <BottomSheet open={del > 0} onClose={() => setDel(0)} title={t('acct.delete')}
        footer={del === 1
          ? <button type="button" onClick={() => setDel(2)} className="min-h-11 w-full rounded-full bg-red-600 text-sm font-extrabold text-white">{t('acct.deleteContinue')}</button>
          : <button type="button" disabled={word !== 'DELETE'} onClick={async () => { const r = await deleteAccount(); if (r === 'ok') navigate('/', { replace: true }); else setDelMsg(t('acct.deleteNotConnected')) }} className="min-h-11 w-full rounded-full bg-red-600 text-sm font-extrabold text-white disabled:opacity-40">{t('acct.deleteConfirm')}</button>}>
        {del === 1 && <div className="space-y-2 text-sm text-ink"><p className="font-extrabold">{t('acct.deleteStep1')}</p><ul className="list-disc space-y-1 pl-5 text-ink-muted"><li>{t('acct.deleteL1')}</li><li>{t('acct.deleteL2')}</li><li>{t('acct.deleteL3')}</li></ul><p className="rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold">{DEMO_AUTH ? t('acct.deleteDemo') : t('acct.deleteNotConnected')}</p></div>}
        {del === 2 && <div className="space-y-2"><label className="block text-sm font-bold text-ink">{t('acct.deleteType')}<input value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="characters" className={`${field} mt-1`} placeholder="DELETE" /></label>{delMsg && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">{delMsg}</p>}</div>}
      </BottomSheet>
    </div>
  )
}
