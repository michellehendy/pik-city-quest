/**
 * Passport + achievements engine. Everything here is DERIVED from verified activity (mission completions, quest completions,
 * check-ins recorded by the service). Nothing is unlocked from a click on a map pin or a button state.
 * Achievements are data, not code: the admin can add unlimited ones (see AdminGamification).
 */
import { AREAS_SEED, DESTINATIONS_SEED } from '../../mocks/home'
import type { Bilingual } from '../../types/home'
import type { InterestId } from '../onboarding/interests'
import { wibParts } from '../../lib/wib'

export const CHECKIN_XP = 5
/** The four PIK areas shown in the passport. */
export const PASSPORT_AREAS = ['pik1', 'golf-island', 'riverwalk-island', 'pik2'] as const
export const areaName = (id: string | null) => AREAS_SEED.find((a) => a.id === id)?.name ?? null

export type TxType = 'quest_completion' | 'mission_completion' | 'daily_checkin' | 'admin_reward' | 'group_challenge_reward'
/** One XP transaction. The single XP balance is `Progress.xp`; this is its audit trail. */
export interface LedgerTx { id: string; type: TxType; sourceId: string; xp: number; ts: number; relatedId?: string }
export interface Visit { date: string; ts: number; missionId: string }
export interface Checkin { date: string; ts: number; txId: string; xp: number }

export interface Snapshot {
  xp: number
  visits: Record<string, Visit>
  ledger: LedgerTx[]
  checkins: Checkin[]
  missions: number
  quests: string[]
  specialQuests: number
}

export interface StampDest { id: string; name: string; areaId: string | null; areaLabel: string; category: InterestId | null; cover: (typeof DESTINATIONS_SEED)[number]['cover']; enabled: boolean }

/** Passport stamps exist only for the four PIK areas. `override` is the admin's destination → area assignment. */
export function stampDests(off: string[], override: Record<string, string> = {}): StampDest[] {
  return DESTINATIONS_SEED.map((d) => {
    const areaId = override[d.id] ?? d.areaId
    return { id: d.id, name: d.name, areaId, areaLabel: areaName(areaId) ?? '', category: d.category, cover: d.cover, enabled: !off.includes(d.id) && (PASSPORT_AREAS as readonly string[]).includes(areaId ?? '') }
  })
}

// ---------- streaks (WIB calendar days) ----------
const dayNum = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000
export function streaks(dates: string[], today = wibParts().date) {
  const days = [...new Set(dates)].map(dayNum).sort((a, b) => a - b)
  let best = 0; let run = 0
  days.forEach((d, i) => { run = i > 0 && d === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  const t = dayNum(today); const last = days[days.length - 1]
  let current = 0
  if (last !== undefined && (last === t || last === t - 1)) { current = 1; for (let i = days.length - 2; i >= 0 && days[i] === days[i + 1] - 1; i--) current++ }
  return { current, best }
}

// ---------- achievements ----------
export type Metric = 'destinations' | 'areas' | 'areas_complete' | 'area_complete' | 'passport_pct' | 'quests' | 'special_quests' | 'weekend_quests' | 'missions' | 'checkins' | 'streak' | 'category_visits'
export type AchCategory = 'explorer' | 'quest' | 'mission' | 'engagement' | 'discovery'
export const ACH_CATEGORIES: AchCategory[] = ['explorer', 'quest', 'mission', 'engagement', 'discovery']
export const METRICS: Metric[] = ['destinations', 'areas', 'areas_complete', 'area_complete', 'passport_pct', 'quests', 'special_quests', 'weekend_quests', 'missions', 'checkins', 'streak', 'category_visits']
export const ACH_ICON_KEYS = ['footprints', 'compass', 'map', 'trophy', 'flag', 'star', 'crown', 'medal', 'calendar', 'flame', 'utensils', 'landmark', 'trees', 'waves', 'target', 'gem', 'rocket'] as const
export type AchIcon = (typeof ACH_ICON_KEYS)[number]

export interface AchDef {
  id: string; category: AchCategory; title: Bilingual; desc: Bilingual; icon: AchIcon
  metric: Metric; threshold: number
  /** category_visits: the destination category (interest id). area_complete: the passport area id. */
  param?: string
  active: boolean; shareable: boolean
}
const b = (en: string, id: string): Bilingual => ({ en, id })
const A = (id: string, category: AchCategory, icon: AchIcon, metric: Metric, threshold: number, title: Bilingual, desc: Bilingual, param?: string): AchDef =>
  ({ id, category, icon, metric, threshold, title, desc, param, active: true, shareable: true })

const AREA_EN: Record<string, string> = { pik1: 'PIK1', 'golf-island': 'Golf Island', 'riverwalk-island': 'Riverwalk Island', pik2: 'PIK2' }
/** SAMPLE achievement set (thresholds are proposals pending PTB). Admin can edit, disable or add more. */
export const DEFAULT_ACHIEVEMENTS: AchDef[] = [
  A('first_adventure', 'explorer', 'footprints', 'destinations', 1, b('First Adventure', 'Petualangan Pertama'), b('Visit your first destination in PIK.', 'Kunjungi destinasi pertamamu di PIK.')),
  A('pik_explorer', 'explorer', 'compass', 'destinations', 3, b('PIK Explorer', 'Penjelajah PIK'), b('Visit 3 different destinations.', 'Kunjungi 3 destinasi berbeda.')),
  A('five_destinations', 'explorer', 'map', 'destinations', 5, b('Five Destinations Visited', 'Lima Destinasi Dikunjungi'), b('Visit 5 different destinations.', 'Kunjungi 5 destinasi berbeda.')),
  A('first_area', 'explorer', 'flag', 'areas_complete', 1, b('First PIK Area Completed', 'Area PIK Pertama Selesai'), b('Collect every stamp in one PIK area.', 'Kumpulkan semua stempel di satu area PIK.')),
  A('four_areas', 'explorer', 'rocket', 'areas', 4, b('Four Areas Explorer', 'Penjelajah Empat Area'), b('Visit all four PIK areas: PIK1, Golf Island, Riverwalk Island and PIK2.', 'Kunjungi keempat area PIK: PIK1, Golf Island, Riverwalk Island, dan PIK2.')),
  ...PASSPORT_AREAS.map((a, i) => A(`area_${a}`, 'explorer', (['map', 'trophy', 'compass', 'flag'] as AchIcon[])[i], 'area_complete', 1,
    b(`${AREA_EN[a]} Explorer`, `Penjelajah ${AREA_EN[a]}`), b(`Complete all passport stamps in ${AREA_EN[a]}.`, `Lengkapi semua stempel paspor di ${AREA_EN[a]}.`), a)),
  A('master_explorer', 'explorer', 'crown', 'passport_pct', 100, b('PIK Master Explorer', 'Master Penjelajah PIK'), b('Complete the whole PIK Passport.', 'Lengkapi seluruh Paspor PIK.')),
  A('first_quest', 'quest', 'trophy', 'quests', 1, b('First Quest Completed', 'Quest Pertama Selesai'), b('Complete your first quest.', 'Selesaikan quest pertamamu.')),
  A('quest_collector', 'quest', 'medal', 'quests', 5, b('Quest Collector', 'Kolektor Quest'), b('Complete 5 quests.', 'Selesaikan 5 quest.')),
  A('weekend_adventurer', 'quest', 'calendar', 'weekend_quests', 1, b('Weekend Adventurer', 'Petualang Akhir Pekan'), b('Complete a quest on a Saturday or Sunday (WIB).', 'Selesaikan quest pada hari Sabtu atau Minggu (WIB).')),
  A('special_champion', 'quest', 'crown', 'special_quests', 1, b('Special Quest Champion', 'Juara Quest Spesial'), b('Complete a Special Quest.', 'Selesaikan Quest Spesial.')),
  A('first_mission', 'mission', 'target', 'missions', 1, b('First Mission Completed', 'Misi Pertama Selesai'), b('Complete your first mission.', 'Selesaikan misi pertamamu.')),
  A('checkpoint_collector', 'mission', 'flag', 'missions', 10, b('Checkpoint Collector', 'Kolektor Checkpoint'), b('Complete 10 different missions.', 'Selesaikan 10 misi berbeda.')),
  A('mission_master', 'mission', 'gem', 'missions', 25, b('Mission Master', 'Master Misi'), b('Complete 25 different missions.', 'Selesaikan 25 misi berbeda.')),
  A('daily_checkin', 'engagement', 'calendar', 'checkins', 1, b('Daily Check-In', 'Check-In Harian'), b('Make your first daily check-in.', 'Lakukan check-in harian pertamamu.')),
  A('streak_3', 'engagement', 'flame', 'streak', 3, b('3-Day Streak', 'Streak 3 Hari'), b('Check in 3 days in a row.', 'Check-in 3 hari berturut-turut.')),
  A('streak_7', 'engagement', 'flame', 'streak', 7, b('Seven-Day Streak', 'Streak Tujuh Hari'), b('Check in 7 days in a row.', 'Check-in 7 hari berturut-turut.')),
  A('streak_14', 'engagement', 'flame', 'streak', 14, b('14-Day Streak', 'Streak 14 Hari'), b('Check in 14 days in a row.', 'Check-in 14 hari berturut-turut.')),
  A('consistent_explorer', 'engagement', 'star', 'checkins', 10, b('Consistent Explorer', 'Penjelajah Konsisten'), b('Check in on 10 different days.', 'Check-in pada 10 hari berbeda.')),
  A('food_hunter', 'discovery', 'utensils', 'category_visits', 3, b('Food Hunter', 'Pemburu Kuliner'), b('Visit 3 Culinary & Photo destinations.', 'Kunjungi 3 destinasi Kuliner & Foto.'), 'culinary_photo'),
  A('culture_explorer', 'discovery', 'landmark', 'category_visits', 3, b('Culture Explorer', 'Penjelajah Budaya'), b('Visit 3 Culture & Spiritual destinations.', 'Kunjungi 3 destinasi Budaya & Spiritual.'), 'culture_spiritual'),
  A('nature_explorer', 'discovery', 'trees', 'category_visits', 3, b('Nature Explorer', 'Penjelajah Alam'), b('Visit 3 Green Lifestyle destinations.', 'Kunjungi 3 destinasi Gaya Hidup Hijau.'), 'green_lifestyle'),
  A('beach_explorer', 'discovery', 'waves', 'category_visits', 3, b('Beach Explorer', 'Penjelajah Pantai'), b('Visit 3 Entertainment & Beaches destinations.', 'Kunjungi 3 destinasi Hiburan & Pantai.'), 'entertainment_beaches'),
]

export function metricsOf(s: Snapshot, dests: StampDest[]): Record<Metric, number> & { total: number } {
  const on = dests.filter((d) => d.enabled)
  const visited = on.filter((d) => s.visits[d.id])
  const areaStats = PASSPORT_AREAS.map((a) => { const all = on.filter((d) => d.areaId === a); return { all: all.length, got: all.filter((d) => s.visits[d.id]).length } })
  const weekend = s.ledger.filter((x) => x.type === 'quest_completion').filter((x) => { const w = wibParts(new Date(x.ts)).weekday; return w === 0 || w === 6 }).length
  return {
    total: on.length,
    destinations: visited.length,
    areas: areaStats.filter((a) => a.got > 0).length,
    area_complete: 0,
    areas_complete: areaStats.filter((a) => a.all > 0 && a.got === a.all).length,
    passport_pct: on.length ? Math.floor((visited.length / on.length) * 100) : 0,
    quests: s.quests.length, special_quests: s.specialQuests, weekend_quests: weekend,
    missions: s.missions, checkins: s.checkins.length, streak: streaks(s.checkins.map((c) => c.date)).best,
    category_visits: 0,
  }
}
/** area_complete needs every stamp of its area, whatever the admin area size is; other metrics use the configured number. */
export function thresholdOf(a: AchDef, dests: StampDest[]): number {
  if (a.metric !== 'area_complete') return a.threshold
  const n = dests.filter((d) => d.enabled && d.areaId === a.param).length
  return n || Number.POSITIVE_INFINITY
}
export function valueOf(a: AchDef, m: ReturnType<typeof metricsOf>, s: Snapshot, dests: StampDest[]): number {
  if (a.metric === 'area_complete') return dests.filter((d) => d.enabled && d.areaId === a.param && s.visits[d.id]).length
  if (a.metric === 'category_visits') return dests.filter((d) => d.enabled && d.category === a.param && s.visits[d.id]).length
  return m[a.metric]
}

// ---------- medal tracks (Pokémon GO medals / Duolingo achievements) ----------
/** Achievements that measure the same thing form one track with tiers (1, 3, 5 destinations = Bronze, Silver, Gold...). */
export const TIERS = ['bronze', 'silver', 'gold', 'platinum'] as const
export type Tier = (typeof TIERS)[number]
export interface Track { key: string; category: AchCategory; icon: AchIcon; tiers: AchDef[] }
export function tracksOf(list: AchDef[]): Track[] {
  const m = new Map<string, Track>()
  for (const a of list) {
    const key = `${a.metric}|${a.param ?? ''}|${a.category}`
    const t = m.get(key) ?? { key, category: a.category, icon: a.icon, tiers: [] }
    t.tiers.push(a); m.set(key, t)
  }
  return [...m.values()].map((t) => ({ ...t, tiers: t.tiers.sort((a, b) => a.threshold - b.threshold) }))
}
/** Maps tier position to a medal colour: a single-tier track is Gold; longer tracks climb Bronze → Platinum. */
export const tierOf = (index: number, count: number): Tier => TIERS[count <= 1 ? 2 : Math.min(3, Math.round((index * 3) / (count - 1)))]
