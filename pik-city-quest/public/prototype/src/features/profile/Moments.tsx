import { Camera, Info, Lock, Pencil, Play, Plus, Share2, Star, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/BottomSheet'
import { ShellPortal } from '../../components/ShellPortal'
import { useAuth } from '../auth/AuthProvider'
import { PASSPORT_AREAS, areaName } from '../gamification/engine'
import { shareOrDownload } from '../gamification/shareCard'
import { Skeleton, useLocalized } from '../home/ui'
import { chipCls } from '../quests/FilterPanel'
import { DESTINATIONS_SEED } from '../../mocks/home'
import { ACCEPT, MAX_MOMENTS, MAX_VIDEO_SEC, addMoment, deleteMoment, listMoments, persistent, updateMoment, type Moment, type MomentError } from '../../services/moments'
import { gamiCfg } from '../../services/personal'
import { usePersonal } from '../gamification/usePersonal'
import { DEMO_MOMENTS, type DemoMoment } from './demoMoments'

const field = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-primary'
const dests = [...DESTINATIONS_SEED].sort((a, b) => a.name.localeCompare(b.name))
const destOf = (id: string | null) => DESTINATIONS_SEED.find((d) => d.id === id)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export function Moments() {
  const { t } = useTranslation(); const { lang } = useLocalized(); const { user } = useAuth(); const uid = user!.id
  const [list, setList] = useState<Moment[] | null>(null)
  const urls = useRef<string[]>([])
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const load = useCallback(async () => {
    const rows = await listMoments(uid)
    urls.current.forEach(URL.revokeObjectURL); urls.current = []
    const th: Record<string, string> = {}
    for (const m of rows) { const u = URL.createObjectURL(m.kind === 'video' ? m.poster ?? m.media : m.story ?? m.media); urls.current.push(u); th[m.id] = u }
    setThumbs(th); setList(rows)
  }, [uid])
  useEffect(() => { void load(); return () => { urls.current.forEach(URL.revokeObjectURL) } }, [load])
  useEffect(() => { const h = () => void load(); window.addEventListener('pik:momentschanged', h); return () => window.removeEventListener('pik:momentschanged', h) }, [load])
  const personal = usePersonal()
  const firstVisit = Object.values(personal.data?.snap.visits ?? {}).sort((a, b) => a.ts - b.ts)[0]
  const [demoView, setDemoView] = useState<DemoMoment | null>(null)

  const [area, setArea] = useState('all'); const [dest, setDest] = useState('all'); const [sort, setSort] = useState<'new' | 'old'>('new')
  const [view, setView] = useState<Moment | null>(null)
  const shown = useMemo(() => (list ?? []).filter((m) => (area === 'all' || destOf(m.destId)?.areaId === area) && (dest === 'all' || m.destId === dest))
    .sort((a, b) => (sort === 'new' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt)), [list, area, dest, sort])
  const groups = useMemo(() => {
    const g = new Map<string, Moment[]>()
    shown.forEach((m) => { const k = new Date(m.createdAt).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { month: 'long', year: 'numeric' }); g.set(k, [...(g.get(k) ?? []), m]) })
    return [...g.entries()]
  }, [shown, lang])
  const used = [...new Set((list ?? []).map((m) => m.destId).filter(Boolean))] as string[]
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const all = list ?? []
  return (
    <div className="space-y-3">
      <section aria-labelledby="mm-h" className="rounded-3xl bg-gradient-to-br from-[#04738D] to-[#05A2AA] p-4 text-white shadow-lg">
        <h2 id="mm-h" className="flex items-center gap-2 text-xl font-extrabold"><Camera className="h-6 w-6 text-gold" aria-hidden="true" />{t('moments.title')}</h2>
        <p className="text-sm text-white/90">{t('moments.sub')}</p>
        <div className="mt-3 flex items-center gap-3">
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pik:addmoment', { detail: {} }))} disabled={all.length >= MAX_MOMENTS} className="btn3d btn3d-light inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-extrabold text-primary disabled:opacity-60"><Plus className="h-4 w-4" aria-hidden="true" />{t('moments.add')}</button>
          <p className="text-xs font-bold text-white/90">{t('moments.count', { n: all.length })}</p>
        </div>
        <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-white/90"><Lock className="h-3 w-3" aria-hidden="true" />{t('moments.private')}</p>
      </section>
      {firstVisit && list && !list.some((m) => m.missionId === firstVisit.missionId) && (
        <section className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-md ring-2 ring-gold/70">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-ink"><Star className="h-5 w-5 fill-ink" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-ink">{t('moments.firstTitle')}</span><span className="block text-xs text-ink-muted">{t('moments.firstSub')}</span></span>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pik:story', { detail: firstVisit.missionId }))} className="btn3d min-h-10 shrink-0 rounded-full bg-primary px-3 text-xs font-extrabold text-white">{t('moments.firstCta')}</button>
        </section>
      )}
      <section className="flex items-start gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#FCBD1E] via-[#e1306c] to-[#833ab4] text-white"><Share2 className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-ink">{t('moments.igTitle')}</span><span className="block text-xs text-ink-muted">{t('moments.igSub')}</span><span className="mt-1 inline-block rounded-full bg-sand px-2 py-0.5 text-[10px] font-extrabold text-ink">{t('moments.igPending')}</span></span>
      </section>
      {list && !persistent() && <p role="note" className="rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold text-ink">{t('moments.sessionOnly')}</p>}

      {list === null ? <Skeleton className="h-60" /> : (
        <>
          {all.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('moments.filterArea')}>
                {['all', ...PASSPORT_AREAS].map((a) => <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)} className={chipCls(area === a)}>{a === 'all' ? t('passport.all') : areaName(a)}</button>)}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select aria-label={t('moments.filterDest')} value={dest} onChange={(e) => setDest(e.target.value)} className={field}><option value="all">{t('moments.allDest')}</option>{used.map((id) => <option key={id} value={id}>{destOf(id)?.name}</option>)}</select>
                <select aria-label={t('moments.sort')} value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'old')} className={field}><option value="new">{t('moments.newest')}</option><option value="old">{t('moments.oldest')}</option></select>
              </div>
            </div>
          )}
          {all.length === 0
            ? <DemoGrid onOpen={setDemoView} />
            : shown.length === 0
              ? <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink-muted ring-1 ring-line">{t('moments.noMatch')}</p>
              : groups.map(([month, items]) => (
                <section key={month} aria-label={month}>
                  <h3 className="mb-1.5 text-sm font-extrabold text-ink">{month}</h3>
                  {/* archive grid: tall story-shaped tiles, three across */}
                  <ul className="grid grid-cols-3 gap-1">
                    {items.map((m) => (
                      <li key={m.id}>
                        <button type="button" onClick={() => setView(m)} aria-label={`${m.title ?? destOf(m.destId)?.name ?? ''} ${fmt(m.visitDate)}`} className="group relative block aspect-[9/16] w-full overflow-hidden rounded-lg bg-ink/10">
                          <img src={thumbs[m.id]} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-1.5 pt-6 text-left"><span className="block truncate text-[10px] font-extrabold text-white">{m.title ?? destOf(m.destId)?.name ?? m.missionName ?? ''}</span></span>
                          {m.kind === 'video' && <span className="absolute right-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white"><Play className="h-2.5 w-2.5 fill-white" aria-hidden="true" />{m.durationSec ? mmss(m.durationSec) : ''}</span>}
                          {m.source === 'mission' && <span className="absolute left-1 top-1 inline-flex items-center rounded-full bg-gold p-1 text-ink" title={t('moments.fromMission')}><Star className="h-2.5 w-2.5 fill-ink" aria-label={t('moments.fromMission')} /></span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
        </>
      )}
      <DemoViewer m={demoView} onClose={() => setDemoView(null)} />
      <Viewer m={view} onClose={() => setView(null)} uid={uid} onChanged={() => void load()} fmt={fmt} />
    </div>
  )
}

/** Add-a-moment sheet. Mounted once in the app shell; opened from the Moments page, a destination page or a completed quest/mission. */
export function AddMomentSheet({ open, onClose, onSaved, uid, initialDest }: { open: boolean; onClose: () => void; onSaved: () => void; uid: string; initialDest?: string }) {
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null); const [dest, setDest] = useState(''); const [cap, setCap] = useState(''); const [title, setTitle] = useState('')
  useEffect(() => { if (open) setDest(initialDest ?? '') }, [open, initialDest])
  const [err, setErr] = useState<MomentError | null>(null); const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const isVideo = !!file?.type.startsWith('video/')
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const save = async () => {
    if (!file) return setErr('image')
    if (!dest) return setErr('dest')
    setBusy(true); setErr(null)
    const r = await addMoment(uid, { file, title, destId: dest, caption: cap, source: 'upload' })
    setBusy(false)
    if (!r.ok) return setErr(r.error)
    setFile(null); setDest(''); setCap(''); setTitle(''); onSaved()
  }
  const cfg = gamiCfg.get()
  return (
    <BottomSheet open={open} onClose={onClose} title={t('moments.add')}
      footer={<button type="button" onClick={save} disabled={busy} className="btn3d min-h-11 w-full rounded-full bg-primary text-sm font-extrabold text-white disabled:opacity-60">{busy ? t('common.loading') : t('moments.save')}</button>}>
      <div className="space-y-3">
        <input ref={ref} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErr(null) }} aria-label={t('moments.photo')} />
        <button type="button" onClick={() => ref.current?.click()} className="flex min-h-40 w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-surface text-primary">
          {preview ? (isVideo ? <video src={preview} className="max-h-60 w-full object-contain" muted playsInline /> : <img src={preview} alt="" className="max-h-60 w-full object-cover" />) : <span className="flex flex-col items-center gap-1 text-sm font-bold"><Camera className="h-8 w-8" aria-hidden="true" />{t('moments.choose')}</span>}
        </button>
        <p className="text-[11px] text-ink-muted">{t('moments.limits', { mb: cfg.momentMaxMb, vmb: cfg.videoMaxMb, sec: MAX_VIDEO_SEC })}</p>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('moments.titleLabel')}</span>
          <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={t('moments.titlePh')} className={field} /></label>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('moments.destination')}</span>
          <select value={dest} onChange={(e) => { setDest(e.target.value); setErr(null) }} className={field}><option value="">{t('moments.pickDest')}</option>{dests.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{t('moments.caption')}</span>
          <textarea value={cap} maxLength={140} rows={2} onChange={(e) => setCap(e.target.value)} placeholder={t('moments.captionPh')} className={`${field} py-2`} /></label>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">{t(`moments.err.${err}`, { mb: isVideo ? cfg.videoMaxMb : cfg.momentMaxMb, max: MAX_MOMENTS, sec: MAX_VIDEO_SEC })}</p>}
      </div>
    </BottomSheet>
  )
}

/** Story-style full-screen viewer, like an Instagram archive item. */
function Viewer({ m, onClose, uid, onChanged, fmt }: { m: Moment | null; onClose: () => void; uid: string; onChanged: () => void; fmt: (d: string) => string }) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false); const [ttl, setTtl] = useState(''); const [cap, setCap] = useState(''); const [dest, setDest] = useState(''); const [confirm, setConfirm] = useState(false); const [note, setNote] = useState<string | null>(null)
  const url = useMemo(() => (m ? URL.createObjectURL(m.kind === 'image' ? m.story ?? m.media : m.media) : null), [m])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => { if (m) { setTtl(m.title ?? ''); setCap(m.caption); setDest(m.destId ?? ''); setEditing(false); setConfirm(false); setNote(null) } }, [m])
  useEffect(() => { if (!m) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [m, onClose])
  if (!m || !url) return null
  const d = destOf(m.destId)
  const share = async () => { const blob = m.kind === 'video' ? m.media : m.story ?? m.media; const r = await shareOrDownload(blob, m.kind === 'video' ? `pik-story.${m.media.type.includes('webm') ? 'webm' : 'mp4'}` : 'pik-story.jpg'); setNote(r === 'downloaded' ? t('story.downloaded') : r === 'shared' ? t('story.shared') : null) }
  return (
    <ShellPortal>
    <div className="fixed inset-0 z-[85] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={m.title ?? d?.name ?? t('moments.noDest')}>
      <div className="flex items-center justify-between gap-2 p-3 text-white">
        <div className="min-w-0"><p className="truncate text-sm font-extrabold">{m.title ?? d?.name ?? m.missionName ?? t('moments.noDest')}</p>{m.title && d && <p className="truncate text-xs font-bold text-sand">{d.name}</p>}<p className="text-[11px] text-white/80">{fmt(m.visitDate)} · {areaName(d?.areaId ?? null) ?? t('passport.areaTbc')} · <Lock className="inline h-3 w-3" aria-hidden="true" /> {t('moments.onlyYou')}</p></div>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15"><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {m.kind === 'video' ? <video src={url} controls autoPlay playsInline className="max-h-full max-w-full" /> : <img src={url} alt={m.caption} className="max-h-full max-w-full object-contain" />}
      </div>
      <div className="space-y-2 bg-gradient-to-t from-black to-transparent p-3 text-white">
        {m.caption && !editing && <p className="text-sm">{m.caption}</p>}
        {m.missionName && <p className="text-xs font-bold text-sand">{t('moments.fromMissionName', { name: m.missionName })}{m.xp ? ` · +${m.xp} XP` : ''}</p>}
        {editing && (
          <div className="space-y-2 rounded-2xl bg-white p-3 text-ink">
            <input value={ttl} maxLength={60} onChange={(e) => setTtl(e.target.value)} className={field} aria-label={t('moments.titleLabel')} placeholder={t('moments.titlePh')} />
            <select value={dest} onChange={(e) => setDest(e.target.value)} className={field} aria-label={t('moments.destination')}>{dests.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            <textarea value={cap} maxLength={140} rows={2} onChange={(e) => setCap(e.target.value)} className={`${field} py-2`} aria-label={t('moments.caption')} />
            <button type="button" onClick={async () => { await updateMoment(uid, m.id, { title: ttl, caption: cap, destId: dest || null }); onChanged(); onClose() }} className="btn3d min-h-11 w-full rounded-full bg-primary text-sm font-extrabold text-white">{t('moments.saveChanges')}</button>
          </div>
        )}
        {note && <p role="status" className="text-xs font-bold text-sand">{note}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={share} className="btn3d inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-gold text-sm font-extrabold text-ink"><Share2 className="h-4 w-4" aria-hidden="true" />{t('moments.shareStory')}</button>
          <button type="button" onClick={() => setEditing((v) => !v)} aria-label={t('moments.edit')} className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15"><Pencil className="h-5 w-5" aria-hidden="true" /></button>
          {confirm
            ? <button type="button" onClick={async () => { await deleteMoment(uid, m.id); onChanged(); onClose() }} className="min-h-11 rounded-full bg-red-600 px-4 text-sm font-extrabold text-white">{t('moments.confirmDelete')}</button>
            : <button type="button" onClick={() => setConfirm(true)} aria-label={t('moments.delete')} className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15"><Trash2 className="h-5 w-5" aria-hidden="true" /></button>}
        </div>
      </div>
    </div>
    </ShellPortal>
  )
}

const fmtD = (d: string, lang: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Preview content for an empty page. Clearly labelled DEMO; not stored and not counted anywhere. */
function DemoGrid({ onOpen }: { onOpen: (m: DemoMoment) => void }) {
  const { t } = useTranslation(); const { lang, tr } = useLocalized()
  return (
    <section aria-label={t('moments.demoTitle')} className="space-y-2">
      <p role="note" className="flex items-start gap-2 rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold text-ink"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><b>{t('moments.demoTitle')}</b> · {t('moments.demoNote')}</span></p>
      <ul className="grid grid-cols-2 gap-2">
        {DEMO_MOMENTS.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => onOpen(m)} aria-label={`DEMO: ${tr(m.title)}`} className="group relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-ink/10 text-left shadow-sm">
              <img src={`${import.meta.env.BASE_URL}${m.photo}`} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
              <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">DEMO</span>
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 pt-8"><span className="block truncate text-xs font-extrabold text-white">{tr(m.title)}</span><span className="block truncate text-[10px] font-semibold text-white/85">{m.place} · {fmtD(m.date, lang)}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-ink-muted">{t('moments.emptySub')}</p>
    </section>
  )
}
function DemoViewer({ m, onClose }: { m: DemoMoment | null; onClose: () => void }) {
  const { t } = useTranslation(); const { lang, tr } = useLocalized()
  return (
    <BottomSheet open={!!m} onClose={onClose} title={m ? tr(m.title) : ''}>
      {m && (
        <div>
          <div className="relative overflow-hidden rounded-2xl"><img src={`${import.meta.env.BASE_URL}${m.photo}`} alt={tr(m.title)} className="max-h-72 w-full object-cover" /><span className="absolute left-2 top-2 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">DEMO</span></div>
          <p className="mt-3 text-sm font-extrabold text-ink">{m.place}</p>
          <p className="text-xs font-semibold text-ink-muted">{fmtD(m.date, lang)}</p>
          <p className="mt-2 text-sm text-ink">{tr(m.caption)}</p>
          <p className="mt-3 rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold text-ink">{t('moments.demoNote')}</p>
        </div>
      )}
    </BottomSheet>
  )
}
