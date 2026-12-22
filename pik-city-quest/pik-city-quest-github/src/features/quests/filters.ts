import type { Difficulty, Quest, QuestStatus, QuestType } from '../../types/home'

export type Dur = 'u1' | 'd12' | 'd24' | 'half' | 'full'
export interface Filters { q: string; type: 'all' | QuestType; status: 'all' | QuestStatus; diffs: Difficulty[]; durs: Dur[]; areas: string[] }
export const EMPTY: Filters = { q: '', type: 'all', status: 'all', diffs: [], durs: [], areas: [] }
export const DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'expert']
export const DURS: Dur[] = ['u1', 'd12', 'd24', 'half', 'full']
export const STATUSES: QuestStatus[] = ['available', 'ongoing', 'completed']

/** Duration buckets (minutes): under 1 h, 1-2 h, 2-4 h, half-day (4-6 h), full-day (over 6 h). Quest minutes are sample estimates until PTB confirms them. */
export const durOf = (m: number): Dur => (m < 60 ? 'u1' : m <= 120 ? 'd12' : m <= 240 ? 'd24' : m <= 360 ? 'half' : 'full')

export const activeCount = (f: Filters) => Number(f.type !== 'all') + Number(f.status !== 'all') + f.diffs.length + f.durs.length + f.areas.length
export const isEmpty = (f: Filters) => activeCount(f) === 0 && !f.q.trim()

export function haystack(q: Quest): string {
  return [q.name.en, q.name.id, q.description.en, q.description.id, q.startPoint, q.endPoint, ...q.checkpoints.flatMap((c) => [c.destinationName, c.name.en])].join(' ').toLowerCase()
}
export function applyFilters(list: Quest[], f: Filters): Quest[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((q) => {
    if (f.type !== 'all' && q.type !== f.type) return false
    if (f.status !== 'all' && q.userStatus !== f.status) return false
    if (f.diffs.length && !f.diffs.includes(q.difficulty)) return false
    if (f.durs.length && !f.durs.includes(durOf(q.minutes))) return false
    if (f.areas.length && !q.areaIds.some((a) => f.areas.includes(a))) return false
    if (words.length) { const h = haystack(q); if (!words.every((w) => h.includes(w))) return false }
    return true
  })
}
export const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

export function fmtDate(iso: string, lang: 'id' | 'en'): string {
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
}
