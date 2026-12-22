import { useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ChevronLeft, Copy, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEMO_AUTH } from '../features/auth/AuthProvider'
import { KIND_ICON, useLocalized } from '../features/home/ui'
import { chipCls } from '../features/quests/FilterPanel'
import { AREAS_SEED, DESTINATIONS_SEED } from '../mocks/home'
import { addMission, blankRecord, buildQuest, missionSeeds, newQuestId, questRecord, questRecords, saveQuestRecord, uniqueSlug, availabilityOf, type QuestPublish, type QuestRecord } from '../services/questStore'
import type { Difficulty, MissionKind, QuestType } from '../types/home'

/**
 * Quest management for administrators (prototype): create, duplicate, edit, schedule, publish, archive and reorder missions with no developer.
 * Missions and destinations are referenced by id, never copied. Admin roles are not connected yet, so this only opens in demo mode.
 */
const wrap = 'mx-auto w-full max-w-5xl px-4 pb-10 pt-3'
const input = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-primary'
const btn = 'inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-3 text-xs font-extrabold text-primary ring-1 ring-line hover:bg-aqua/20'
const btnMain = 'btn3d inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-primary px-5 text-sm font-extrabold uppercase tracking-wide text-white'
function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="block"><span className="mb-1 block text-xs font-extrabold text-ink-muted">{label}</span>{children}{hint && <span className="mt-0.5 block text-[11px] text-ink-muted">{hint}</span>}</label>
}
function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-line"><h2 className="text-base font-extrabold text-ink">{title}</h2><div className="mt-3 space-y-3">{children}</div></section>
}
const Guard = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation()
  return DEMO_AUTH ? <>{children}</> : <div className={wrap}><p role="alert" className="rounded-2xl bg-white p-4 text-sm text-ink-muted ring-1 ring-line">{t('admin.demoOnly')}</p></div>
}

export function AdminQuestsPage() {
  return <Guard><List /></Guard>
}
function List() {
  const { t } = useTranslation(); const { tr } = useLocalized(); const qc = useQueryClient()
  const [ver, setVer] = useState(0); const [term, setTerm] = useState('')
  const refresh = () => { setVer((v) => v + 1); qc.invalidateQueries({ queryKey: ['progress'] }); qc.invalidateQueries({ queryKey: ['areas'] }); qc.invalidateQueries({ queryKey: ['destinations'] }) }
  const rows = useMemo(() => questRecords().filter((r) => `${r.name.en} ${r.name.id} ${r.id}`.toLowerCase().includes(term.toLowerCase())), [ver, term]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (r: QuestRecord, patch: Partial<QuestRecord>) => { saveQuestRecord({ ...r, ...patch }); refresh() }
  const dup = (r: QuestRecord) => { const id = newQuestId(); saveQuestRecord({ ...r, id, slug: uniqueSlug(`${r.name.en} copy`, id), name: { id: `${r.name.id} (salinan)`, en: `${r.name.en} (copy)` }, publish: 'draft', featured: false }); refresh() }
  return (
    <div className={wrap}>
      <Link to="/quests" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('q.title')}</Link>
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-2xl font-extrabold text-ink">{t('admin.title')}</h1><p className="text-sm text-ink-muted">{t('admin.sub')}</p></div>
        <Link to="/admin/quests/new" className={btnMain}><Plus className="h-4 w-4" aria-hidden="true" />{t('admin.new')}</Link></div>
      <label className="relative mt-3 block"><span className="sr-only">{t('admin.search')}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('admin.search')} className={input + ' pl-9'} /></label>
      <p className="mt-2 text-[11px] text-ink-muted">{t('admin.notice')}</p>
      {rows.length === 0 && <p className="mt-4 text-sm text-ink-muted">{t('admin.empty')}</p>}
      <ul className="mt-3 space-y-2">
        {rows.map((r) => {
          const av = availabilityOf(r)
          return (
            <li key={r.id} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${r.publish === 'published' ? 'bg-emerald-100 text-emerald-900' : r.publish === 'draft' ? 'bg-sand text-ink' : 'bg-slate-200 text-slate-700'}`}>{t(`admin.status${r.publish[0].toUpperCase()}${r.publish.slice(1)}`)}</span>
                <span className="rounded-full bg-aqua/30 px-2 py-0.5 text-[10px] font-extrabold uppercase text-primary">{t(`q.type.${r.type}`)}</span>
                {!r.active && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-900">{t('admin.inactive')}</span>}
                {r.publishAt && r.publishAt > (availabilityOf({ ...r, publishAt: null }).availability.startsOn ?? '') && !av.visible && r.publish === 'published' && <span className="rounded-full bg-lemon px-2 py-0.5 text-[10px] font-extrabold uppercase text-ink">{t('admin.scheduled')} {r.publishAt}</span>}
                {r.featured && <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-extrabold uppercase text-ink">{t('q.featured')}</span>}
              </div>
              <p className="mt-1 text-sm font-extrabold text-ink">{tr(r.name) || '—'}</p>
              <p className="text-[11px] text-ink-muted">{r.id} · {t('admin.missionsCount', { count: r.missionIds.length })}{r.startDate || r.endDate ? ` · ${r.startDate ?? '…'} → ${r.endDate ?? '…'}` : ''}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Link className={btn} to={`/admin/quests/${r.id}`}><Pencil className="h-3.5 w-3.5" aria-hidden="true" />{t('admin.edit')}</Link>
                <button type="button" className={btn} onClick={() => dup(r)}><Copy className="h-3.5 w-3.5" aria-hidden="true" />{t('admin.duplicate')}</button>
                <Link className={btn} to={`/quests/${r.slug}?preview=1`}><Eye className="h-3.5 w-3.5" aria-hidden="true" />{t('admin.preview')}</Link>
                <button type="button" className={btn} onClick={() => set(r, { publish: r.publish === 'published' ? 'draft' : 'published' })}>{r.publish === 'published' ? t('admin.unpublish') : t('admin.publish')}</button>
                <button type="button" className={btn} onClick={() => set(r, { publish: r.publish === 'archived' ? 'draft' : 'archived' })}>{r.publish === 'archived' ? t('admin.restore') : t('admin.archive')}</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const KINDS = Object.keys(KIND_ICON) as MissionKind[]
export function AdminQuestEditorPage() {
  return <Guard><Editor /></Guard>
}
function Editor() {
  const { id = 'new' } = useParams(); const { t } = useTranslation(); const nav = useNavigate(); const qc = useQueryClient()
  const [r, setR] = useState<QuestRecord>(() => (id === 'new' ? blankRecord() : questRecord(id) ?? blankRecord()))
  const loc = useLocation()
  const [err, setErr] = useState(''); const [ok, setOk] = useState(!!(loc.state as { saved?: boolean } | null)?.saved); const [term, setTerm] = useState(''); const [ver, setVer] = useState(0)
  const [nm, setNm] = useState({ name: '', dest: '', kind: 'checkin' as MissionKind, xp: 100, minutes: 20, how: '', paid: false })
  const all = useMemo(() => missionSeeds(), [ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const byId = new Map(all.map((m) => [m.id, m]))
  const chosen = r.missionIds.map((m) => byId.get(m)).filter((m): m is NonNullable<typeof m> => !!m)
  const pool = all.filter((m) => !r.missionIds.includes(m.id) && `${m.name.en} ${m.locationName} ${m.number}`.toLowerCase().includes(term.toLowerCase())).slice(0, 25)
  const preview = buildQuest({ ...r, slug: r.slug || 'x' })
  const up = <K extends keyof QuestRecord>(k: K, v: QuestRecord[K]) => { setOk(false); setR((o) => ({ ...o, [k]: v })) }
  const move = (i: number, d: -1 | 1) => { const a = [...r.missionIds]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; up('missionIds', a) }
  const rm = (mid: string) => { const req = { ...r.requires }; delete req[mid]; for (const k of Object.keys(req)) if (req[k] === mid) delete req[k]; setR((o) => ({ ...o, missionIds: o.missionIds.filter((x) => x !== mid), requires: req })); setOk(false) }
  const save = () => {
    if (!r.name.en.trim()) return setErr(t('admin.errName'))
    if (!r.description.en.trim()) return setErr(t('admin.errDesc'))
    if (!r.missionIds.length) return setErr(t('admin.errMissions'))
    if (r.startDate && r.endDate && r.endDate < r.startDate) return setErr(t('admin.errDates'))
    setErr('')
    const rec: QuestRecord = { ...r, slug: r.slug || uniqueSlug(r.name.en, r.id), name: { en: r.name.en.trim(), id: r.name.id.trim() || r.name.en.trim() }, description: { en: r.description.en.trim(), id: r.description.id.trim() || r.description.en.trim() },
      difficulty: r.difficulty }
    saveQuestRecord(rec); setR(rec); setOk(true)
    qc.invalidateQueries({ queryKey: ['progress'] }); qc.invalidateQueries({ queryKey: ['areas'] }); qc.invalidateQueries({ queryKey: ['destinations'] })
    if (id === 'new') nav(`/admin/quests/${rec.id}`, { replace: true, state: { saved: true } })
  }
  const createMission = () => {
    const d = DESTINATIONS_SEED.find((x) => x.id === nm.dest); if (!nm.name.trim() || !d) return
    const area = AREAS_SEED.find((a) => a.id === d.areaId)
    const m = addMission({ questId: '', kind: nm.kind, name: { id: nm.name, en: nm.name }, description: { id: nm.how, en: nm.how }, instructions: { id: nm.how, en: nm.how },
      requirements: { id: nm.paid ? 'Berbayar.' : 'Gratis.', en: nm.paid ? 'Paid.' : 'Free.' }, destinationId: d.id, locationName: d.name, areaId: d.areaId, areaLabel: area?.name ?? '',
      paid: nm.paid, minutes: nm.minutes, xp: nm.xp, points: Math.round(nm.xp / 10), difficulty: nm.xp <= 100 ? 'easy' : nm.xp <= 150 ? 'medium' : 'hard', interests: d.category ? [d.category] : [], repeat: 'once', days: null, endDate: null, seasonMonths: null })
    setVer((v) => v + 1); up('missionIds', [...r.missionIds, m.id]); setNm({ ...nm, name: '', how: '' })
  }
  const areaNames = preview.areaIds.map((a) => t(`q.area.${a}`, { defaultValue: a })).join(', ')
  return (
    <div className={wrap}>
      <Link to="/admin/quests" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('admin.back')}</Link>
      <h1 className="text-2xl font-extrabold text-ink">{r.name.en || t('admin.new')}</h1>

      <Box title={t('admin.basic')}>
        <Field label={t('admin.id')}><input className={input + ' bg-slate-50'} value={r.id} readOnly /></Field>
        <Field label={t('admin.nameEn')}><input className={input} value={r.name.en} onChange={(e) => up('name', { ...r.name, en: e.target.value })} /></Field>
        <Field label={t('admin.nameId')}><input className={input} value={r.name.id} onChange={(e) => up('name', { ...r.name, id: e.target.value })} /></Field>
        <Field label={t('admin.descEn')}><textarea rows={3} className={input} value={r.description.en} onChange={(e) => up('description', { ...r.description, en: e.target.value })} /></Field>
        <Field label={t('admin.descId')}><textarea rows={3} className={input} value={r.description.id} onChange={(e) => up('description', { ...r.description, id: e.target.value })} /></Field>
        <Field label={t('admin.cover')}><select className={input} value={r.coverDestinationId ?? ''} onChange={(e) => up('coverDestinationId', e.target.value || null)}>
          <option value="">{t('admin.coverAuto')}</option>{DESTINATIONS_SEED.filter((d) => d.cover).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.type')}><select className={input} value={r.type} onChange={(e) => up('type', e.target.value as QuestType)}><option value="regular">{t('q.type.regular')}</option><option value="special">{t('q.type.special')}</option></select></Field>
          <Field label={t('admin.difficulty')}><select className={input} value={r.difficulty} onChange={(e) => up('difficulty', e.target.value as Difficulty)}>{(['easy', 'medium', 'hard', 'expert'] as const).map((d) => <option key={d} value={d}>{t(`home.difficulty.${d}`)}</option>)}</select></Field>
        </div>
      </Box>

      <Box title={t('admin.missions')}>
        <p className="text-xs text-ink-muted">{t('admin.missionsHelp')}</p>
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold text-ink"><input type="checkbox" className="h-5 w-5" checked={r.sequential} onChange={(e) => up('sequential', e.target.checked)} />{t('admin.sequential')}</label>
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">{t('admin.selected')} ({chosen.length})</h3>
        {chosen.length === 0 && <p className="text-sm text-ink-muted">{t('admin.none')}</p>}
        <ol className="space-y-2">
          {chosen.map((m, i) => (
            <li key={m.id} className="rounded-2xl bg-surface p-2.5">
              <div className="flex items-start gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-extrabold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1"><p className="text-sm font-extrabold leading-tight text-ink">{m.name.en}</p><p className="text-[11px] text-ink-muted">{m.number} · {m.locationName} · +{m.xp} XP</p></div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" className={btn + ' !px-2'} aria-label={t('admin.up')} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" className={btn + ' !px-2'} aria-label={t('admin.down')} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" className={btn + ' !px-2'} aria-label={t('admin.remove')} onClick={() => rm(m.id)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                </div>
              </div>
              {!r.sequential && i > 0 && (
                <label className="mt-2 block"><span className="text-[11px] font-bold text-ink-muted">{t('admin.requires')}</span>
                  <select className={input + ' !min-h-9 text-xs'} value={r.requires[m.id] ?? ''} onChange={(e) => { const q = { ...r.requires }; if (e.target.value) q[m.id] = e.target.value; else delete q[m.id]; up('requires', q) }}>
                    <option value="">{t('admin.noReq')}</option>{chosen.filter((x) => x.id !== m.id && r.requires[x.id] !== m.id).map((x) => <option key={x.id} value={x.id}>#{chosen.indexOf(x) + 1} {x.name.en}</option>)}</select></label>
              )}
            </li>
          ))}
        </ol>
        <h3 className="pt-2 text-xs font-extrabold uppercase tracking-wide text-ink-muted">{t('admin.addMission')}</h3>
        <input type="search" className={input} placeholder={t('admin.searchMissions')} value={term} onChange={(e) => setTerm(e.target.value)} />
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {pool.map((m) => <li key={m.id} className="flex items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-line"><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-ink">{m.name.en}</p><p className="truncate text-[11px] text-ink-muted">{m.number} · {m.locationName}</p></div>
            <button type="button" className={btn} onClick={() => up('missionIds', [...r.missionIds, m.id])}><Plus className="h-3.5 w-3.5" aria-hidden="true" />{t('admin.add')}</button></li>)}
        </ul>
        <details className="rounded-2xl bg-surface p-3"><summary className="cursor-pointer text-sm font-extrabold text-primary">{t('admin.newMission')}</summary>
          <div className="mt-2 space-y-2">
            <Field label={t('admin.mName')}><input className={input} value={nm.name} onChange={(e) => setNm({ ...nm, name: e.target.value })} /></Field>
            <Field label={t('admin.mDest')}><select className={input} value={nm.dest} onChange={(e) => setNm({ ...nm, dest: e.target.value })}><option value="" />{DESTINATIONS_SEED.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label={t('admin.mKind')}><select className={input} value={nm.kind} onChange={(e) => setNm({ ...nm, kind: e.target.value as MissionKind })}>{KINDS.map((k) => <option key={k} value={k}>{t(`home.kind.${k}`)}</option>)}</select></Field>
              <Field label={t('admin.mXp')}><input type="number" min={0} className={input} value={nm.xp} onChange={(e) => setNm({ ...nm, xp: Math.max(0, Number(e.target.value)) })} /></Field>
              <Field label={t('admin.mMin')}><input type="number" min={1} className={input} value={nm.minutes} onChange={(e) => setNm({ ...nm, minutes: Math.max(1, Number(e.target.value)) })} /></Field>
            </div>
            <Field label={t('admin.mHow')}><textarea rows={2} className={input} value={nm.how} onChange={(e) => setNm({ ...nm, how: e.target.value })} /></Field>
            <label className="flex min-h-10 items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={nm.paid} onChange={(e) => setNm({ ...nm, paid: e.target.checked })} />{t('admin.mPaid')}</label>
            <button type="button" className={btnMain} onClick={createMission} disabled={!nm.name.trim() || !nm.dest}>{t('admin.createMission')}</button>
          </div></details>
      </Box>

      <Box title={t('admin.derived')}>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div><dt className="text-[11px] font-bold text-ink-muted">{t('admin.start')}</dt><dd className="font-extrabold text-ink">{preview.startPoint || '—'}</dd></div>
          <div><dt className="text-[11px] font-bold text-ink-muted">{t('admin.end')}</dt><dd className="font-extrabold text-ink">{preview.endPoint || '—'}</dd></div>
          <div><dt className="text-[11px] font-bold text-ink-muted">{t('admin.areas')}</dt><dd className="font-extrabold text-ink">{areaNames || '—'}</dd></div>
          <div><dt className="text-[11px] font-bold text-ink-muted">{t('admin.stops')}</dt><dd className="font-extrabold text-ink">{preview.checkpoints.length}</dd></div>
          <div><dt className="text-[11px] font-bold text-ink-muted">{t('admin.totalXp')}</dt><dd className="font-extrabold text-ink">{preview.xp}</dd></div>
        </dl>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.duration')} hint={t('admin.durAuto')}><input type="number" min={1} className={input} value={r.minutesOverride ?? ''} placeholder={String(preview.checkpoints.reduce((s, c) => s + c.minutes, 0))} onChange={(e) => up('minutesOverride', e.target.value ? Math.max(1, Number(e.target.value)) : null)} /></Field>
          <Field label={t('admin.bonus')}><input type="number" min={0} className={input} value={r.bonusXp} onChange={(e) => up('bonusXp', Math.max(0, Number(e.target.value) || 0))} /></Field>
        </div>
        <Field label={t('admin.rewards')}><input className={input} value={r.rewards?.en ?? ''} onChange={(e) => up('rewards', e.target.value || r.rewards?.id ? { en: e.target.value, id: r.rewards?.id ?? '' } : null)} /></Field>
        <Field label={t('admin.rewardsId')}><input className={input} value={r.rewards?.id ?? ''} onChange={(e) => up('rewards', e.target.value || r.rewards?.en ? { id: e.target.value, en: r.rewards?.en ?? '' } : null)} /></Field>
        <Field label={t('admin.unlock')}><input className={input} value={r.unlock.en} onChange={(e) => up('unlock', { ...r.unlock, en: e.target.value })} /></Field>
        <Field label={t('admin.unlockId')}><input className={input} value={r.unlock.id} onChange={(e) => up('unlock', { ...r.unlock, id: e.target.value })} /></Field>
        <Field label={t('admin.completion')}><input className={input} value={r.completion.en} onChange={(e) => up('completion', { ...r.completion, en: e.target.value })} /></Field>
        <Field label={t('admin.completionId')}><input className={input} value={r.completion.id} onChange={(e) => up('completion', { ...r.completion, id: e.target.value })} /></Field>
      </Box>

      <Box title={t('admin.availability')}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.startDate')}><input type="date" className={input} value={r.startDate ?? ''} onChange={(e) => up('startDate', e.target.value || null)} /></Field>
          <Field label={t('admin.endDate')}><input type="date" className={input} value={r.endDate ?? ''} onChange={(e) => up('endDate', e.target.value || null)} /></Field>
        </div>
        <Field label={t('admin.publishAt')}><input type="date" className={input} value={r.publishAt ?? ''} onChange={(e) => up('publishAt', e.target.value || null)} /></Field>
        <div role="group" aria-label={t('admin.publishState')} className="flex flex-wrap gap-1.5">
          {(['draft', 'published', 'archived'] as QuestPublish[]).map((p) => <button key={p} type="button" aria-pressed={r.publish === p} className={chipCls(r.publish === p)} onClick={() => up('publish', p)}>{t(`admin.status${p[0].toUpperCase()}${p.slice(1)}`)}</button>)}
        </div>
        {([['active', 'admin.active'], ['featured', 'admin.featured'], ['replayable', 'admin.replayable'], ['replayXp', 'admin.replayXp']] as const).map(([k, l]) => (
          <label key={k} className="flex min-h-10 items-center gap-2 text-sm font-bold text-ink"><input type="checkbox" className="h-5 w-5" checked={r[k]} onChange={(e) => up(k, e.target.checked)} />{t(l)}</label>
        ))}
      </Box>

      {err && <p role="alert" className="mt-3 rounded-2xl bg-danger-surface p-3 text-sm font-bold text-danger">{err}</p>}
      {ok && <p role="status" className="mt-3 text-sm font-bold text-emerald-700">{t('admin.saved')}</p>}
      <div className="sticky bottom-2 mt-4 flex flex-wrap gap-2">
        <button type="button" className={btnMain} onClick={save}>{t('admin.save')}</button>
        {ok && <Link to={`/quests/${r.slug}?preview=1`} className={btn + ' !min-h-11'}><Eye className="h-4 w-4" aria-hidden="true" />{t('admin.preview')}</Link>}
      </div>
    </div>
  )
}
