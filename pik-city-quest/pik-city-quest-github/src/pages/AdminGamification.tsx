import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEMO_AUTH } from '../features/auth/AuthProvider'
import { ACH_CATEGORIES, ACH_ICON_KEYS, DEFAULT_ACHIEVEMENTS, METRICS, PASSPORT_AREAS, areaName, type AchDef } from '../features/gamification/engine'
import { useLocalized } from '../features/home/ui'
import { INTEREST_IDS } from '../features/onboarding/interests'
import { DESTINATIONS_SEED } from '../mocks/home'
import { MAP_PINS } from '../mocks/mapPins'
import { gamiCfg, getAchievements } from '../services/personal'

/**
 * Passport + achievement management (prototype, browser-stored). Real admin roles, artwork upload storage and server-side
 * rules are not connected yet; see supabase/migrations/0005_personal_gamification.sql (draft).
 */
const field = 'min-h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-primary'
const Box = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) =>
  <section className="mt-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-line"><h2 className="text-base font-extrabold text-ink">{title}</h2>{sub && <p className="text-xs text-ink-muted">{sub}</p>}<div className="mt-3 space-y-2">{children}</div></section>

export default function AdminGamificationPage() {
  const { t } = useTranslation()
  if (!DEMO_AUTH) return <div className="mx-auto max-w-3xl p-4"><p role="alert" className="rounded-2xl bg-white p-4 text-sm text-ink-muted ring-1 ring-line">{t('admin.demoOnly')}</p></div>
  return <Inner />
}

function Inner() {
  const { t } = useTranslation(); const { tr } = useLocalized(); const qc = useQueryClient()
  const [cfg, setCfg] = useState(gamiCfg.get())
  const [edit, setEdit] = useState<string | null>(null)
  const list = cfg.achievements ?? getAchievements()
  const save = (c: typeof cfg) => { setCfg(c); gamiCfg.set(c); qc.invalidateQueries({ queryKey: ['progress'] }) }
  const setAch = (next: AchDef[]) => save({ ...cfg, achievements: next })
  const patch = (id: string, p: Partial<AchDef>) => setAch(list.map((a) => (a.id === id ? { ...a, ...p } : a)))
  const add = () => { const id = `custom_${Date.now().toString(36)}`; setAch([...list, { id, category: 'explorer', icon: 'star', metric: 'destinations', threshold: 1, title: { en: 'New achievement', id: 'Pencapaian baru' }, desc: { en: '', id: '' }, active: false, shareable: true }]); setEdit(id) }
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-3">
      <Link to="/profile?tab=achievements" className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-primary"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('nav.profile')}</Link>
      <h1 className="text-2xl font-extrabold text-ink">{t('gadmin.title')}</h1>
      <p role="note" className="mt-1 rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold text-ink">{t('gadmin.proto')}</p>

      <Box title={t('gadmin.stamps')} sub={t('gadmin.stampsSub')}>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {DESTINATIONS_SEED.map((d) => {
            const on = !cfg.stampsOff.includes(d.id)
            return <li key={d.id}><label className="flex min-h-11 items-center gap-2 rounded-xl bg-surface px-3 text-sm"><input type="checkbox" checked={on} onChange={() => save({ ...cfg, stampsOff: on ? [...cfg.stampsOff, d.id] : cfg.stampsOff.filter((x) => x !== d.id) })} className="h-4 w-4" />
              <span className="min-w-0 flex-1"><span className="block truncate font-bold text-ink">{d.name}</span>
                <select aria-label={`${d.name}: ${t('gadmin.area')}`} value={cfg.areaOverride[d.id] ?? d.areaId ?? ''} onClick={(e) => e.stopPropagation()}
                  onChange={(e) => { const o = { ...cfg.areaOverride }; if (e.target.value === (d.areaId ?? '')) delete o[d.id]; else o[d.id] = e.target.value; save({ ...cfg, areaOverride: o }) }}
                  className="mt-0.5 w-full rounded-lg border border-line bg-white px-1 py-0.5 text-[11px] text-ink-muted">
                  {!d.areaId && <option value="">{t('passport.areaTbc')}</option>}
                  {PASSPORT_AREAS.map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
                  {d.areaId && !(PASSPORT_AREAS as readonly string[]).includes(d.areaId) && <option value={d.areaId}>{areaName(d.areaId)} ({t('gadmin.noStamp')})</option>}
                </select></span></label></li>
          })}
        </ul>
        <p className="text-[11px] text-ink-muted">{t('gadmin.unlockRule')}</p>
        <p className="text-[11px] text-ink-muted">{t('gadmin.artworkMissing')}</p>
      </Box>

      <Box title={t('gadmin.mapReview')} sub={t('gadmin.mapReviewSub')}>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {DESTINATIONS_SEED.filter((d) => !MAP_PINS.some((p) => p.id === d.id)).map((d) => <li key={d.id} className="rounded-xl bg-sand/40 px-3 py-2 text-sm font-bold text-ink">{d.name}<span className="block text-[11px] font-normal text-ink-muted">{areaName(d.areaId) ?? t('passport.areaTbc')}</span></li>)}
        </ul>
      </Box>

      <Box title={t('gadmin.achievements')} sub={t('gadmin.achSub')}>
        <ul className="space-y-1.5">
          {list.map((a) => (
            <li key={a.id} className="rounded-2xl bg-surface p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setEdit(edit === a.id ? null : a.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-extrabold text-ink">{tr(a.title)}</span><span className="block text-[11px] text-ink-muted">{t(`trophy.cat.${a.category}`)} · {t(`gadmin.metric.${a.metric}`)} ≥ {a.threshold}</span></button>
                <label className="flex items-center gap-1 text-xs font-bold"><input type="checkbox" checked={a.active} onChange={(e) => patch(a.id, { active: e.target.checked })} />{t('gadmin.active')}</label>
                <label className="flex items-center gap-1 text-xs font-bold"><input type="checkbox" checked={a.shareable} onChange={(e) => patch(a.id, { shareable: e.target.checked })} />{t('gadmin.shareable')}</label>
              </div>
              {edit === a.id && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block text-xs font-bold">{t('gadmin.titleEn')}<input className={field} value={a.title.en} onChange={(e) => patch(a.id, { title: { ...a.title, en: e.target.value } })} /></label>
                  <label className="block text-xs font-bold">{t('gadmin.titleId')}<input className={field} value={a.title.id} onChange={(e) => patch(a.id, { title: { ...a.title, id: e.target.value } })} /></label>
                  <label className="block text-xs font-bold">{t('gadmin.descEn')}<input className={field} value={a.desc.en} onChange={(e) => patch(a.id, { desc: { ...a.desc, en: e.target.value } })} /></label>
                  <label className="block text-xs font-bold">{t('gadmin.descId')}<input className={field} value={a.desc.id} onChange={(e) => patch(a.id, { desc: { ...a.desc, id: e.target.value } })} /></label>
                  <label className="block text-xs font-bold">{t('gadmin.category')}<select className={field} value={a.category} onChange={(e) => patch(a.id, { category: e.target.value as AchDef['category'] })}>{ACH_CATEGORIES.map((c) => <option key={c} value={c}>{t(`trophy.cat.${c}`)}</option>)}</select></label>
                  <label className="block text-xs font-bold">{t('gadmin.icon')}<select className={field} value={a.icon} onChange={(e) => patch(a.id, { icon: e.target.value as AchDef['icon'] })}>{ACH_ICON_KEYS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
                  <label className="block text-xs font-bold">{t('gadmin.condition')}<select className={field} value={a.metric} onChange={(e) => patch(a.id, { metric: e.target.value as AchDef['metric'] })}>{METRICS.map((c) => <option key={c} value={c}>{t(`gadmin.metric.${c}`)}</option>)}</select></label>
                  <label className="block text-xs font-bold">{t('gadmin.threshold')}<input type="number" min={1} className={field} value={a.threshold} onChange={(e) => patch(a.id, { threshold: Math.max(1, Number(e.target.value) || 1) })} /></label>
                  {a.metric === 'area_complete' && <label className="block text-xs font-bold">{t('gadmin.area')}<select className={field} value={a.param ?? PASSPORT_AREAS[0]} onChange={(e) => patch(a.id, { param: e.target.value })}>{PASSPORT_AREAS.map((c) => <option key={c} value={c}>{areaName(c)}</option>)}</select></label>}
                  {a.metric === 'category_visits' && <label className="block text-xs font-bold">{t('gadmin.param')}<select className={field} value={a.param ?? INTEREST_IDS[0]} onChange={(e) => patch(a.id, { param: e.target.value })}>{INTEREST_IDS.map((c) => <option key={c} value={c}>{t(`onboarding.interests.${c}.title`, { defaultValue: c })}</option>)}</select></label>}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={add} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-primary px-4 text-xs font-extrabold text-white"><Plus className="h-4 w-4" aria-hidden="true" />{t('gadmin.add')}</button>
          <button type="button" onClick={() => save({ ...cfg, achievements: null })} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-4 text-xs font-extrabold text-primary ring-1 ring-line"><RotateCcw className="h-4 w-4" aria-hidden="true" />{t('gadmin.reset', { n: DEFAULT_ACHIEVEMENTS.length })}</button>
        </div>
      </Box>

      <Box title={t('gadmin.moments')}>
        <label className="block text-xs font-bold">{t('gadmin.maxMb')}<input type="number" min={1} max={10} className={field} value={cfg.momentMaxMb} onChange={(e) => save({ ...cfg, momentMaxMb: Math.min(10, Math.max(1, Number(e.target.value) || 5)) })} /></label>
        <label className="block text-xs font-bold">{t('gadmin.maxVideoMb')}<input type="number" min={5} max={100} className={field} value={cfg.videoMaxMb} onChange={(e) => save({ ...cfg, videoMaxMb: Math.min(100, Math.max(5, Number(e.target.value) || 30)) })} /></label>
        <p className="text-[11px] text-ink-muted">{t('gadmin.momentsNote')}</p>
      </Box>
    </div>
  )
}
