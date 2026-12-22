import type { InterestId } from '../features/onboarding/interests'
import { AREAS_SEED, DESTINATIONS_SEED, MISSIONS_SEED, QUESTS_SEED, type MSeed } from '../mocks/home'
import { store } from '../lib/storage'
import { wibParts } from '../lib/wib'
import type { Bilingual, Difficulty, Quest, QuestAvailability, QuestCategory, QuestType } from '../types/home'

/**
 * Quest content store. Every quest is a QuestRecord (one quest -> many missions by id, never copies), kept in the
 * browser in the prototype. The seed records come from the supplied quest table; administrators can edit them,
 * add unlimited new ones and add new missions. A Supabase table set with the same shape replaces this in production
 * (supabase/migrations/0004_quest_admin.sql).
 */
export type QuestPublish = 'draft' | 'published' | 'archived'
export interface QuestRecord {
  id: string; slug: string; name: Bilingual; description: Bilingual
  /** destination whose photo is the cover; null = first mission that has a photo */
  coverDestinationId: string | null
  type: QuestType; difficulty: Difficulty; category: QuestCategory; interests: InterestId[]
  missionIds: string[]; sequential: boolean
  /** missionId -> prerequisite missionId (used when not sequential) */
  requires: Record<string, string>
  minutesOverride: number | null; bonusXp: number; rewards: Bilingual | null; unlock: Bilingual; completion: Bilingual
  startDate: string | null; endDate: string | null
  /** recurring season (seed data); month numbers are SAMPLE, pending PTB */
  seasonLabel: string | null; seasonMonths: number[] | null
  publish: QuestPublish; active: boolean; publishAt: string | null; featured: boolean
  replayable: boolean; replayXp: boolean; popularity: number; updatedAt: number
}

const QKEY = 'pikx_admin_quests_v1'
const MKEY = 'pikx_admin_missions_v1'
const bi = (id: string, en: string): Bilingual => ({ id, en })
const parse = <T,>(k: string, d: T): T => { try { return JSON.parse(store.get(k) ?? 'null') ?? d } catch { return d } }

export const questDifficulty = (avgXp: number): Difficulty => (avgXp <= 100 ? 'easy' : avgXp <= 150 ? 'medium' : avgXp <= 200 ? 'hard' : 'expert')

const NONE = bi('Tidak ada syarat pembuka.', 'No unlock condition.')
const seedRecords = (): QuestRecord[] => QUESTS_SEED.map((q) => {
  const ms = q.missionIds.map((id) => MISSIONS_SEED.find((m) => m.id === id)!)
  return { id: q.id, slug: q.slug, name: q.name, description: q.description, coverDestinationId: null, type: q.type, difficulty: questDifficulty(ms.reduce((s, m) => s + m.xp, 0) / ms.length),
    category: q.category, interests: q.interests, missionIds: q.missionIds, sequential: true, requires: {}, minutesOverride: null, bonusXp: 0, rewards: null, unlock: NONE, completion: q.requirements,
    startDate: null, endDate: null, seasonLabel: q.seasonLabel, seasonMonths: q.seasonMonths, publish: 'published', active: true, publishAt: null, featured: false,
    replayable: false, replayXp: false, popularity: q.popularity, updatedAt: 0 }
})

export const customMissions = (): MSeed[] => parse<MSeed[]>(MKEY, [])
export const missionSeeds = (): MSeed[] => [...MISSIONS_SEED, ...customMissions()]
export function addMission(m: Omit<MSeed, 'id' | 'number'>): MSeed {
  const list = customMissions(); const n = list.length + 1
  const row: MSeed = { ...m, id: `m-c-${Date.now().toString(36)}${n}`, number: `C${n}` }
  store.set(MKEY, JSON.stringify([...list, row])); return row
}

export const questRecords = (): QuestRecord[] => {
  const saved = parse<Record<string, QuestRecord>>(QKEY, {})
  const seeds = seedRecords().map((r) => saved[r.id] ?? r)
  const seedIds = new Set(seeds.map((r) => r.id))
  return [...seeds, ...Object.values(saved).filter((r) => !seedIds.has(r.id)).sort((a, b) => a.updatedAt - b.updatedAt)]
}
export const questRecord = (id: string) => questRecords().find((r) => r.id === id) ?? null
export function saveQuestRecord(r: QuestRecord) {
  const saved = parse<Record<string, QuestRecord>>(QKEY, {})
  saved[r.id] = { ...r, updatedAt: Date.now() }; store.set(QKEY, JSON.stringify(saved))
}
const slugify = (n: string) => n.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export function newQuestId(): string { return `qx-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}` }
export function uniqueSlug(name: string, selfId: string): string {
  const base = slugify(name) || 'quest'; const taken = new Set(questRecords().filter((r) => r.id !== selfId).map((r) => r.slug))
  let s = base; let i = 2; while (taken.has(s)) s = `${base}-${i++}`; return s
}
export function blankRecord(): QuestRecord {
  return { id: newQuestId(), slug: '', name: bi('', ''), description: bi('', ''), coverDestinationId: null, type: 'regular', difficulty: 'easy', category: 'explore', interests: [],
    missionIds: [], sequential: true, requires: {}, minutesOverride: null, bonusXp: 0, rewards: null, unlock: NONE, completion: bi('Selesaikan semua misi.', 'Complete every mission.'),
    startDate: null, endDate: null, seasonLabel: null, seasonMonths: null, publish: 'draft', active: true, publishAt: null, featured: false, replayable: false, replayXp: false, popularity: 50, updatedAt: Date.now() }
}

/** Global availability from publishing + schedule (WIB). `visible` is false for drafts, archived, inactive and not-yet-scheduled quests. */
export function availabilityOf(r: QuestRecord): { visible: boolean; availability: QuestAvailability } {
  const { date } = wibParts(); const month = Number(date.slice(5, 7))
  const visible = r.publish === 'published' && r.active && (!r.publishAt || r.publishAt <= date)
  let state: QuestAvailability['state'] = 'open'
  if (r.endDate && r.endDate < date) state = 'ended'
  else if (r.startDate && r.startDate > date) state = 'upcoming'
  else if (r.seasonMonths && !r.seasonMonths.includes(month)) state = 'upcoming'
  return { visible, availability: { state, startsOn: r.startDate, endsOn: r.endDate } }
}

const destOf = (id: string | null) => (id ? DESTINATIONS_SEED.find((d) => d.id === id) ?? null : null)
/** Builds the user-facing quest (without per-user fields, which the service adds). */
export function buildQuest(r: QuestRecord): Omit<Quest, 'userStatus' | 'progress' | 'status' | 'recommended'> {
  const seeds = missionSeeds(); const ms = r.missionIds.map((id) => seeds.find((m) => m.id === id)).filter((m): m is MSeed => !!m)
  const checkpoints = ms.map((m) => ({ destinationId: m.destinationId, destinationName: m.locationName, name: m.name, minutes: m.minutes, xp: m.xp, missionId: m.id,
    number: m.number, kind: m.kind, description: m.description, requirements: m.requirements, paid: m.paid }))
  const areaIds = [...new Set(ms.map((m) => m.areaId).filter((a): a is string => !!a))].sort((a, b) => AREAS_SEED.findIndex((x) => x.id === a) - AREAS_SEED.findIndex((x) => x.id === b))
  const { availability } = availabilityOf(r)
  const minutes = r.minutesOverride ?? checkpoints.reduce((s, c) => s + c.minutes, 0)
  return { id: r.id, slug: r.slug, name: r.name, description: r.description, difficulty: r.difficulty, category: r.category, minutes, checkpoints,
    xp: checkpoints.reduce((s, c) => s + c.xp, 0) + r.bonusXp, type: r.type, interests: r.interests, requirements: r.completion, replayable: r.replayable, popularity: r.popularity,
    areaIds, areaUnverified: false, destinationIds: [...new Set(ms.map((m) => m.destinationId).filter((d): d is string => !!d))],
    seasonLabel: r.seasonLabel, inSeason: availability.state === 'open',
    cover: (r.coverDestinationId ? destOf(r.coverDestinationId)?.cover : null) ?? ms.map((m) => destOf(m.destinationId)?.cover).find(Boolean) ?? null,
    availability, startPoint: checkpoints[0]?.destinationName ?? '', endPoint: checkpoints[checkpoints.length - 1]?.destinationName ?? '',
    sequential: r.sequential, requires: r.requires, featured: r.featured, bonusXp: r.bonusXp, rewards: r.rewards, unlock: r.unlock, completion: r.completion }
}
