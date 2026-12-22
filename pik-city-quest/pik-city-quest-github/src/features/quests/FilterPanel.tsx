import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { QuestType } from '../../types/home'
import { DIFFS, DURS, STATUSES, toggle, type Filters } from './filters'

const AREAS = ['pik1', 'golf-island', 'riverwalk-island', 'pik2']
export const chipCls = (on: boolean) => `inline-flex min-h-9 items-center rounded-full px-3 text-xs font-bold transition ${on ? 'bg-primary text-white shadow' : 'bg-white text-primary shadow-sm ring-1 ring-line hover:bg-aqua/20'}`
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset className="mt-3 first:mt-0"><legend className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted">{title}</legend><div className="flex flex-wrap gap-1.5">{children}</div></fieldset>
}

/** All filters. Within a group choices are alternatives (OR); across groups they combine (AND). */
export function FilterPanel({ f, set }: { f: Filters; set: (f: Filters) => void }) {
  const { t } = useTranslation()
  return (
    <div>
      <Group title={t('q.filters.type')}>{(['all', 'regular', 'special'] as const).map((k) => <button key={k} type="button" aria-pressed={f.type === k} className={chipCls(f.type === k)} onClick={() => set({ ...f, type: k as 'all' | QuestType })}>{t(k === 'all' ? 'q.all' : `q.type.${k}`)}</button>)}</Group>
      <Group title={t('q.filters.status')}>{(['all', ...STATUSES] as const).map((k) => <button key={k} type="button" aria-pressed={f.status === k} className={chipCls(f.status === k)} onClick={() => set({ ...f, status: k })}>{t(k === 'all' ? 'q.all' : `q.status.${k}`)}</button>)}</Group>
      <Group title={t('q.filters.difficulty')}>{DIFFS.map((d) => <button key={d} type="button" aria-pressed={f.diffs.includes(d)} className={chipCls(f.diffs.includes(d))} onClick={() => set({ ...f, diffs: toggle(f.diffs, d) })}>{t(`home.difficulty.${d}`)}</button>)}</Group>
      <Group title={t('q.filters.duration')}>{DURS.map((d) => <button key={d} type="button" aria-pressed={f.durs.includes(d)} className={chipCls(f.durs.includes(d))} onClick={() => set({ ...f, durs: toggle(f.durs, d) })}>{t(`q.dur.${d}`)}</button>)}</Group>
      <Group title={t('q.filters.area')}>{AREAS.map((a) => <button key={a} type="button" aria-pressed={f.areas.includes(a)} className={chipCls(f.areas.includes(a))} onClick={() => set({ ...f, areas: toggle(f.areas, a) })}>{t(`q.area.${a}`)}</button>)}</Group>
    </div>
  )
}

/** Removable chips for every active filter. */
export function ActiveChips({ f, set }: { f: Filters; set: (f: Filters) => void }) {
  const { t } = useTranslation()
  const items: { key: string; label: string; clear: () => void }[] = []
  if (f.type !== 'all') items.push({ key: 'type', label: t(`q.type.${f.type}`), clear: () => set({ ...f, type: 'all' }) })
  if (f.status !== 'all') items.push({ key: 'status', label: t(`q.status.${f.status}`), clear: () => set({ ...f, status: 'all' }) })
  f.diffs.forEach((d) => items.push({ key: `d${d}`, label: t(`home.difficulty.${d}`), clear: () => set({ ...f, diffs: f.diffs.filter((x) => x !== d) }) }))
  f.durs.forEach((d) => items.push({ key: `u${d}`, label: t(`q.dur.${d}`), clear: () => set({ ...f, durs: f.durs.filter((x) => x !== d) }) }))
  f.areas.forEach((a) => items.push({ key: `a${a}`, label: t(`q.area.${a}`), clear: () => set({ ...f, areas: f.areas.filter((x) => x !== a) }) }))
  if (!items.length) return null
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t('q.activeFilters')}>
      {items.map((i) => <li key={i.key}><button type="button" onClick={i.clear} aria-label={`${t('q.removeFilter')}: ${i.label}`} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-gold/30 px-2.5 text-xs font-bold text-ink ring-1 ring-gold/60">{i.label}<X className="h-3 w-3" aria-hidden="true" /></button></li>)}
    </ul>
  )
}
