import { DEMO_AUTH } from '../features/auth/AuthProvider'
import { levelFor } from '../features/gamification/levels'
import { CHECKIN_XP, streaks, type Checkin, type LedgerTx, type Snapshot, type TxType, type Visit } from '../features/gamification/engine'
import { resetPersonal } from './personal'
import type { InterestId } from '../features/onboarding/interests'
import { AREAS_SEED, DESTINATIONS_SEED, LEGACY_QUEST_MAP, PLAYERS_SEED, type MSeed } from '../mocks/home'
import { availabilityOf, buildQuest, missionSeeds, questRecord, questRecords, type QuestRecord } from './questStore'
import { store } from '../lib/storage'
import { supabaseProgress } from './supabaseAdapter'
import { wibParts } from '../lib/wib'
import type { ActiveQuest, Area, Checkpoint, CurrentQuestState, Destination, LeaderboardEntry, LeaderboardPreview, Mission, Quest, QuestProgress, QuestStatus, Scenario, UserStats } from '../types/home'

export type StartQuestResult =
  | { ok: true; resumed: boolean; firstMissionId: string | null }
  | { ok: false; reason: 'unknown' | 'upcoming' | 'ended' | 'completed' | 'other_active'; otherQuestName?: string }

export class NotConnectedError extends Error { code = 'NOT_CONNECTED' as const }

/**
 * Data-access contract for the Home dashboard. Screens only call this interface (playbook Seq 3).
 * MockAdapter = SAMPLE content + per-account progress kept in the browser (prototype).
 * A SupabaseAdapter must implement the same methods; see docs/home-data-requirements.md.
 */
export interface HomeService {
  stats(userId: string): Promise<UserStats>
  currentQuest(userId: string): Promise<CurrentQuestState>
  /** Home: a prioritised handful (availability first, then the user's interests). */
  todaysMissions(userId: string, interests?: InterestId[]): Promise<Mission[]>
  allMissions(userId: string, interests?: InterestId[]): Promise<Mission[]>
  missionById(userId: string, id: string): Promise<Mission | null>
  destinationById(id: string): Promise<Destination | null>
  allQuests(userId: string, interests?: InterestId[]): Promise<Quest[]>
  areas(): Promise<Area[]>
  destinations(interests: InterestId[], areaId?: string): Promise<Destination[]>
  popularQuests(userId: string, interests: InterestId[]): Promise<Quest[]>
  /** preview = admin preview: also returns drafts and unpublished quests. */
  questBySlug(userId: string, slug: string, preview?: boolean): Promise<Quest | null>
  leaderboard(userId: string, name: string, avatarUrl: string | null): Promise<LeaderboardPreview>
  startMission(userId: string, missionId: string): Promise<void>
  completeMission(userId: string, missionId: string): Promise<{ awardedXp: number; missionId?: string }>
  startQuest(userId: string, questId: string): Promise<StartQuestResult>
  /** Completes the given mission of the user's ongoing quest, or the next allowed one. Rules (order, dependencies, availability, one reward) are enforced here, not in the UI. */
  completeCheckpoint(userId: string, questId: string, missionId?: string): Promise<{ awardedXp: number; questCompleted: boolean; missionId?: string }>
  setScenario?(userId: string, s: Scenario): Promise<void>
  /** Verified activity for the passport, achievements and check-in (read-only view of the one progress record). */
  snapshot(userId: string): Promise<Snapshot>
  /** Once per WIB calendar day. The rule is enforced here, not by the button state. */
  checkIn(userId: string): Promise<CheckInResult>
}
export type CheckInResult = { ok: true; awardedXp: number; txId: string; streak: number } | { ok: false; reason: 'already'; streak: number }

// ---------- Mock adapter ----------
interface Progress {
  xp: number; points: number; updatedAt: number
  active: { questId: string; completed: number; xpEarned: number; done?: string[] } | null
  completedQuests: string[]
  /** per quest: started/completed dates, XP and points earned, reward status, number of runs */
  history?: Record<string, { startedAt: number | null; completedAt: number | null; xpEarned: number; pointsEarned: number; runs: number; rewardPaid: boolean }>
  /** missionId -> { status, day } where day is the WIB date the status applies to */
  missions: Record<string, { status: 'in_progress' | 'completed'; day: string }>
  /** destinationId -> first verified visit (a completed mission located at that destination) */
  visits?: Record<string, Visit>
  /** XP audit trail by transaction type; the balance stays `xp` */
  ledger?: LedgerTx[]
  checkins?: Checkin[]
}
const KEY = (id: string) => `pikx_progress_v1_${id}`

const wibMonth = () => Number(wibParts().date.slice(5, 7))
const inSeason = (months: number[] | null) => !months || months.includes(wibMonth())
type BaseQuest = ReturnType<typeof buildQuest>
const baseOf = (r: QuestRecord) => buildQuest(r)
/** Which checkpoints may be completed now: sequential quests one at a time, otherwise those whose prerequisite is done. */
const canDo = (q: Pick<BaseQuest, 'checkpoints' | 'sequential' | 'requires'>, done: string[], mid: string) => {
  if (done.includes(mid)) return false
  const cps = q.checkpoints.filter((c) => c.missionId)
  if (q.sequential) return cps.find((c) => !done.includes(c.missionId!))?.missionId === mid
  const req = q.requires[mid]
  return !req || done.includes(req) || !cps.some((c) => c.missionId === req)
}
const nextOf = (q: Pick<BaseQuest, 'checkpoints' | 'sequential' | 'requires'>, done: string[]): Checkpoint | null => q.checkpoints.find((c) => c.missionId && canDo(q, done, c.missionId)) ?? null

/** Adds the signed-in user's own status and progress to a quest. */
function withUser(r: QuestRecord, p: Progress, interests: InterestId[] = []): Quest {
  const q = baseOf(r); const h = p.history?.[r.id]
  const ongoing = p.active?.questId === r.id
  const finished = p.completedQuests.includes(r.id)
  const userStatus: QuestStatus = ongoing ? 'ongoing' : finished ? 'completed' : q.availability.state === 'open' ? 'available' : 'upcoming'
  const done = ongoing ? p.active!.done ?? [] : finished ? q.checkpoints.map((c) => c.missionId!).filter(Boolean) : []
  const progress: QuestProgress | null = ongoing || finished ? {
    completed: done.length, total: q.checkpoints.length, xpEarned: ongoing ? p.active!.xpEarned : h?.xpEarned ?? 0, pointsEarned: h?.pointsEarned ?? 0, doneIds: done,
    currentMissionId: ongoing ? nextOf(q, done)?.missionId ?? null : null, startedAt: h?.startedAt ?? null, completedAt: h?.completedAt ?? null, rewardPaid: h?.rewardPaid ?? finished, runs: h?.runs ?? 1,
  } : null
  return { ...q, userStatus, progress, recommended: interests.length > 0 && q.interests.some((x) => interests.includes(x)),
    status: ongoing ? 'in_progress' : finished ? 'completed' : 'available' }
}
/** What a user may see: published, active quests that are open or upcoming, plus any quest they have started or finished (history). */
function visibleFor(p: Progress, preview = false): QuestRecord[] {
  return questRecords().filter((r) => {
    if (preview) return true
    const mine = p.active?.questId === r.id || p.completedQuests.includes(r.id)
    const a = availabilityOf(r)
    return mine || (a.visible && a.availability.state !== 'ended')
  })
}
const questsFor = (p: Progress, interests: InterestId[] = [], preview = false) => visibleFor(p, preview).map((r) => withUser(r, p, interests))
const questOr = (id: string) => { const r = questRecord(id); return r ? baseOf(r) : null }

/**
 * Carries progress saved against the earlier sample quests onto the revised quests.
 * XP, points and the missions map are never touched (completed records stay, even if their mission
 * is no longer listed); only quest ids are re-pointed, and a quest whose new length is already
 * covered is marked complete without paying XP again.
 */
function migrate(p: Progress): Progress {
  const map = (id: string) => LEGACY_QUEST_MAP[id] ?? id
  const completedQuests = [...new Set(p.completedQuests.map(map))]
  let active = p.active ? { ...p.active, questId: map(p.active.questId) } : null
  if (active) {
    const q = questOr(active.questId)
    if (!q) active = null
    else {
      if (!active.done) active = { ...active, done: q.checkpoints.slice(0, active.completed).map((c) => c.missionId!).filter(Boolean) }
      if (active.completed >= q.checkpoints.length) { if (!completedQuests.includes(q.id)) completedQuests.push(q.id); active = null }
    }
  }
  // Existing accounts: derive first visits from missions already completed, so nothing earned before is lost.
  let visits = p.visits
  if (!visits) {
    visits = {}
    for (const [mid, r] of Object.entries(p.missions)) {
      const m = missionSeeds().find((x) => x.id === mid)
      if (r.status === 'completed' && m?.destinationId && !visits[m.destinationId]) visits[m.destinationId] = { date: r.day, ts: Date.parse(r.day) || Date.now(), missionId: mid }
    }
  }
  return { ...p, active, completedQuests, visits, ledger: p.ledger ?? [], checkins: p.checkins ?? [] }
}
const read = (id: string): Progress => {
  try { const p = JSON.parse(store.get(KEY(id)) ?? 'null'); if (p) return migrate(p) } catch { /* fall through */ }
  return { xp: 0, points: 0, updatedAt: Date.now(), active: null, completedQuests: [], missions: {} }
}
const write = (id: string, p: Progress) => store.set(KEY(id), JSON.stringify({ ...p, updatedAt: Date.now() }))
const txId = () => `tx_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
function log(p: Progress, type: TxType, sourceId: string, xp: number, relatedId?: string): string {
  const id = txId(); (p.ledger ??= []).push({ id, type, sourceId, xp, ts: Date.now(), relatedId }); return id
}
const delay = <T,>(v: T, ms = 280) => new Promise<T>((r) => setTimeout(() => r(v), ms))

function missionStatus(m: MSeed, p: Progress): Pick<Mission, 'status' | 'lockedHint'> {
  const { date, weekday } = wibParts()
  if (m.endDate && m.endDate < date) return { status: 'expired' }
  const rec = p.missions[m.id]
  if (rec?.status === 'completed' && (m.repeat === 'once' || rec.day === date)) return { status: 'completed' }
  if (!inSeason(m.seasonMonths)) return { status: 'locked', lockedHint: 'season' }
  if (m.days && !m.days.includes(weekday)) return { status: 'locked', lockedHint: 'weekends' }
  if (rec?.status === 'in_progress' && rec.day === date) return { status: 'in_progress' }
  return { status: 'available' }
}
const destOf = (id: string | null) => (id ? DESTINATIONS_SEED.find((d) => d.id === id) ?? null : null)
const matches = (a: InterestId[], b: InterestId[]) => a.some((x) => b.includes(x))
const UNVERIFIED = 'unverified'
const toMission = (m: MSeed, p: Progress): Mission => {
  const d = destOf(m.destinationId)
  return { id: m.id, number: m.number, questId: m.questId, kind: m.kind, name: m.name, description: m.description, instructions: m.instructions, requirements: m.requirements, minutes: m.minutes,
    destinationId: m.destinationId, destinationName: m.locationName, areaId: m.areaId, areaLabel: m.areaLabel, paid: m.paid, cover: d?.cover ?? null, xp: m.xp, points: m.points,
    difficulty: m.difficulty, interests: m.interests, ...missionStatus(m, p) }
}
const STATUS_RANK: Record<Mission['status'], number> = { in_progress: 0, available: 1, locked: 2, completed: 3, expired: 4 }
const rankMissions = (list: Mission[], interests: InterestId[]) =>
  [...list].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || Number(matches(b.interests, interests)) - Number(matches(a.interests, interests)))

/** Quests users can currently discover (not drafts/archived/ended); used for counts on areas and destinations. */
const publishedQuests = () => questRecords().filter((r) => { const a = availabilityOf(r); return a.visible && a.availability.state !== 'ended' }).map(baseOf)
const toDestination = (d: (typeof DESTINATIONS_SEED)[number]): Destination => ({
  id: d.id, name: d.name, areaId: d.areaId, areaName: d.areaId ? AREAS_SEED.find((a) => a.id === d.areaId)!.name : null,
  description: d.description, cover: d.cover, category: d.category, websiteUrl: d.websiteUrl,
  missionCount: missionSeeds().filter((m) => m.destinationId === d.id).length,
  questCount: publishedQuests().filter((q) => q.destinationIds.includes(d.id)).length,
})

class MockAdapter implements HomeService {
  stats = async (u: string) => { const p = read(u); return delay({ xp: p.xp, points: p.points }) }

  async currentQuest(u: string): Promise<CurrentQuestState> {
    const p = read(u)
    if (p.active) {
      const quest = withUser(questRecord(p.active.questId)!, p)
      const done = p.active.done ?? []
      const active: ActiveQuest = {
        quest, completed: done.length, xpEarned: p.active.xpEarned,
        nextCheckpoint: nextOf(quest, done),
        remainingMinutes: quest.checkpoints.filter((c) => !done.includes(c.missionId ?? '')).reduce((s, c) => s + c.minutes, 0),
      }
      return delay({ kind: 'active', active })
    }
    const open = questsFor(p).filter((q) => q.availability.state === 'open' && (q.replayable || q.userStatus !== 'completed'))
    return delay(open.length ? { kind: 'none' } : { kind: 'all_done' })
  }

  async allMissions(u: string, interests: InterestId[] = []) {
    const p = read(u)
    return delay(rankMissions(missionSeeds().map((m) => toMission(m, p)), interests))
  }
  /** Home: open missions only (not season-locked), one per mission name (the table repeats a few across quests). */
  async todaysMissions(u: string, interests: InterestId[] = []) {
    const seen = new Set<string>()
    const open = (await this.allMissions(u, interests)).filter((m) => !(m.status === 'locked' && m.lockedHint === 'season'))
    return open.filter((m) => { if (seen.has(m.name.en)) return false; seen.add(m.name.en); return true }).slice(0, 4)
  }
  async missionById(u: string, id: string) {
    const m = missionSeeds().find((x) => x.id === id)
    return delay(m ? toMission(m, read(u)) : null, 120)
  }

  async areas(): Promise<Area[]> {
    const count = (match: (d: (typeof DESTINATIONS_SEED)[number]) => boolean, qMatch: (q: BaseQuest) => boolean) => {
      const dests = DESTINATIONS_SEED.filter(match)
      return { destinationCount: dests.length, questCount: publishedQuests().filter(qMatch).length, missionCount: missionSeeds().filter((m) => dests.some((d) => d.id === m.destinationId)).length }
    }
    const list: Area[] = AREAS_SEED.map((a) => ({ ...a, ...count((d) => d.areaId === a.id, (q) => q.areaIds.includes(a.id)), missionCount: missionSeeds().filter((m) => m.areaId === a.id).length }))
    // Destinations whose area is not verified yet are grouped separately instead of being guessed into an area.
    list.push({ id: UNVERIFIED, name: '', description: null, cover: null, unverified: true, ...count((d) => !d.areaId, (q) => q.areaUnverified) })
    return delay(list)
  }

  async destinations(interests: InterestId[], areaId?: string): Promise<Destination[]> {
    const list = DESTINATIONS_SEED
      .filter((d) => !areaId || (areaId === UNVERIFIED ? !d.areaId : d.areaId === areaId))
      .map(toDestination)
    // Interests and photo availability only reorder; every destination stays visible.
    const score = (d: Destination) => Number(!!d.category && interests.includes(d.category)) * 2 + Number(!!d.cover)
    return delay(list.sort((a, b) => score(b) - score(a)))
  }
  async destinationById(id: string) {
    const d = DESTINATIONS_SEED.find((x) => x.id === id)
    return delay(d ? toDestination(d) : null, 120)
  }

  private rankQuests(u: string, interests: InterestId[], preview = false): Quest[] {
    const p = read(u)
    return questsFor(p, interests, preview).sort((a, b) => Number(b.availability.state === 'open') - Number(a.availability.state === 'open') || Number(b.featured) - Number(a.featured)
      || Number(!!b.recommended) - Number(!!a.recommended) || b.popularity - a.popularity)
  }
  async popularQuests(u: string, interests: InterestId[]) {
    return delay(this.rankQuests(u, interests).filter((q) => q.availability.state === 'open' && (q.replayable || q.userStatus !== 'completed')))
  }
  async allQuests(u: string, interests: InterestId[] = []) { return delay(this.rankQuests(u, interests)) }
  async questBySlug(u: string, slug: string, preview = false) { return delay(this.rankQuests(u, [], preview).find((q) => q.slug === slug) ?? null, 120) }

  async leaderboard(u: string, name: string, avatarUrl: string | null): Promise<LeaderboardPreview> {
    const p = read(u)
    // Rule (SAMPLE, pending PTB): XP desc, then level desc, then earliest to reach it, then id.
    const rows = [...PLAYERS_SEED.filter((x) => !x.optOut).map((x) => ({ userId: x.id, name: x.name, xp: x.xp, reachedAt: x.reachedAt, avatarUrl: null as string | null })),
      { userId: u, name, xp: p.xp, reachedAt: p.updatedAt, avatarUrl }]
    rows.sort((a, b) => b.xp - a.xp || levelFor(b.xp).level - levelFor(a.xp).level || a.reachedAt - b.reachedAt || a.userId.localeCompare(b.userId))
    const ranked: LeaderboardEntry[] = rows.map((r, i) => ({ rank: i + 1, userId: r.userId, name: r.name, level: levelFor(r.xp).level, xp: r.xp, avatarUrl: r.avatarUrl, isMe: r.userId === u }))
    return delay({ top: ranked.slice(0, 3), me: ranked.find((r) => r.isMe)! })
  }

  async startMission(u: string, id: string) {
    const p = read(u); const m = missionSeeds().find((x) => x.id === id)
    if (m && missionStatus(m, p).status === 'available') { p.missions[id] = { status: 'in_progress', day: wibParts().date }; write(u, p) }
  }
  /**
   * Pays a mission once and, when it belongs to the user's ongoing quest and is allowed by the quest's rules (order / dependencies),
   * counts it towards that quest. Finishing the last mission completes the quest and pays its bonus once (never again on replay unless allowed).
   */
  private complete(p: Progress, id: string): { awardedXp: number; questCompleted: boolean; missionId?: string; newlyPaid: boolean } {
    const m = missionSeeds().find((x) => x.id === id)
    if (!m) return { awardedXp: 0, questCompleted: false, newlyPaid: false }
    const st = missionStatus(m, p).status
    if (st === 'locked' || st === 'expired') return { awardedXp: 0, questCompleted: false, newlyPaid: false }
    let paid = 0
    if (st !== 'completed') {
      p.missions[id] = { status: 'completed', day: wibParts().date }; p.xp += m.xp; p.points += m.points; paid = m.xp
      log(p, 'mission_completion', id, m.xp)
      if (m.destinationId) (p.visits ??= {})[m.destinationId] ??= { date: wibParts().date, ts: Date.now(), missionId: id }
    }
    let bonus = 0; let questCompleted = false
    const a = p.active; const rec = a ? questRecord(a.questId) : null
    if (a && rec) {
      const q = baseOf(rec); const done = a.done ?? []
      if (q.checkpoints.some((c) => c.missionId === id) && canDo(q, done, id)) {
        a.done = [...done, id]; a.completed = a.done.length; a.xpEarned += paid
        const h = (p.history ??= {})[rec.id] ??= { startedAt: Date.now(), completedAt: null, xpEarned: 0, pointsEarned: 0, runs: 1, rewardPaid: false }
        h.xpEarned += paid; h.pointsEarned += paid ? m.points : 0
        if (a.done.length >= q.checkpoints.length) {
          if (q.bonusXp > 0 && (!h.rewardPaid || (rec.replayable && rec.replayXp))) { bonus = q.bonusXp; p.xp += bonus; h.xpEarned += bonus; a.xpEarned += bonus }
          log(p, 'quest_completion', rec.id, bonus)
          h.rewardPaid = true; h.completedAt = Date.now()
          if (!p.completedQuests.includes(rec.id)) p.completedQuests.push(rec.id)
          p.active = null; questCompleted = true
        }
      }
    }
    return { awardedXp: paid + bonus, questCompleted, missionId: paid ? id : undefined, newlyPaid: paid > 0 }
  }
  async completeMission(u: string, id: string) {
    const p = read(u); const r = this.complete(p, id); write(u, p)
    return { awardedXp: r.awardedXp, missionId: r.missionId }
  }
  async startQuest(u: string, questId: string): Promise<StartQuestResult> {
    const p = read(u); const rec = questRecord(questId)
    // Availability, ownership and duplicates are checked here (server-side style), never only in the button state.
    if (!rec) return { ok: false, reason: 'unknown' }
    if (p.active?.questId === questId) { const q = withUser(rec, p); return delay({ ok: true, resumed: true, firstMissionId: q.progress?.currentMissionId ?? null }) }
    if (p.active) return { ok: false, reason: 'other_active', otherQuestName: questRecord(p.active.questId)?.name.en }
    const av = availabilityOf(rec)
    if (!av.visible) return { ok: false, reason: 'unknown' }
    if (av.availability.state === 'ended') return { ok: false, reason: 'ended' }
    if (av.availability.state === 'upcoming') return { ok: false, reason: 'upcoming' }
    if (p.completedQuests.includes(questId) && !rec.replayable) return { ok: false, reason: 'completed' }
    p.active = { questId, completed: 0, xpEarned: 0, done: [] }
    const h = (p.history ??= {})[questId]
    p.history[questId] = { startedAt: Date.now(), completedAt: null, xpEarned: 0, pointsEarned: 0, runs: (h?.runs ?? 0) + 1, rewardPaid: h?.rewardPaid ?? false }
    write(u, p)
    return delay({ ok: true, resumed: false, firstMissionId: nextOf(baseOf(rec), [])?.missionId ?? null })
  }
  async completeCheckpoint(u: string, questId: string, missionId?: string) {
    const p = read(u)
    if (!p.active || p.active.questId !== questId) return { awardedXp: 0, questCompleted: false }
    const q = questOr(questId)!
    const mid = missionId ?? nextOf(q, p.active.done ?? [])?.missionId
    if (!mid || !canDo(q, p.active.done ?? [], mid)) return { awardedXp: 0, questCompleted: false }
    const r = this.complete(p, mid); write(u, p); return r
  }
  async snapshot(u: string): Promise<Snapshot> {
    const p = read(u)
    return { xp: p.xp, visits: p.visits ?? {}, ledger: p.ledger ?? [], checkins: p.checkins ?? [],
      missions: Object.values(p.missions).filter((r) => r.status === 'completed').length, quests: p.completedQuests,
      specialQuests: p.completedQuests.filter((id) => questRecord(id)?.type === 'special').length }
  }
  async checkIn(u: string): Promise<CheckInResult> {
    // Read-modify-write in one synchronous step: two clicks / two tabs cannot both pass the "already claimed" test.
    const p = read(u); const { date } = wibParts(); const list = p.checkins ?? []
    if (list.some((c) => c.date === date)) return delay({ ok: false, reason: 'already', streak: streaks(list.map((c) => c.date)).current })
    const id = log(p, 'daily_checkin', date, CHECKIN_XP)
    p.xp += CHECKIN_XP
    p.checkins = [...list, { date, ts: Date.now(), txId: id, xp: CHECKIN_XP }]
    write(u, p)
    return delay({ ok: true, awardedXp: CHECKIN_XP, txId: id, streak: streaks(p.checkins.map((c) => c.date)).current })
  }
  async setScenario(u: string, s: Scenario) {
    const p = read(u)
    if (s === 'new') { resetPersonal(u); write(u, { ...p, xp: 0, points: 0, active: null, completedQuests: [], missions: {}, history: {}, visits: {}, ledger: [], checkins: [] }) }
    if (s === 'progress') {
      const q = questOr('q04')!; const done = q.checkpoints.slice(0, 2).map((c) => c.missionId!)
      write(u, { ...p, xp: 2450, points: 180, active: { questId: q.id, completed: 2, xpEarned: q.checkpoints[0].xp + q.checkpoints[1].xp, done }, completedQuests: [], missions: {},
        history: { q04: { startedAt: Date.now(), completedAt: null, xpEarned: q.checkpoints[0].xp + q.checkpoints[1].xp, pointsEarned: 0, runs: 1, rewardPaid: false } } })
    }
    if (s === 'complete') write(u, { ...p, xp: 6300, points: 540, active: null, completedQuests: questRecords().map((r) => r.id), missions: {} })
  }
}

/** Real mode has no quest/mission/leaderboard tables yet: fail loudly instead of inventing data. */
const notConnected = () => Promise.reject(new NotConnectedError('Home data backend not connected'))
const NotConnectedAdapter: HomeService = {
  stats: notConnected, currentQuest: notConnected, todaysMissions: notConnected, allMissions: notConnected, missionById: notConnected,
  areas: notConnected, destinations: notConnected, destinationById: notConnected, popularQuests: notConnected, allQuests: notConnected,
  questBySlug: notConnected, leaderboard: notConnected, startMission: notConnected,
  completeMission: notConnected, startQuest: notConnected, completeCheckpoint: notConnected, snapshot: notConnected, checkIn: notConnected,
}

export const USING_SAMPLE_DATA = DEMO_AUTH || import.meta.env.VITE_DATA_MODE === 'mock'
/** VITE_DATA_MODE=supabase: XP / mission / quest / check-in writes and the progress snapshot go to Supabase; content reads stay not-connected until mapped. */
const SupabaseAdapter: HomeService = { ...NotConnectedAdapter, ...supabaseProgress }
export const homeService: HomeService = USING_SAMPLE_DATA ? new MockAdapter() : import.meta.env.VITE_DATA_MODE === 'supabase' ? SupabaseAdapter : NotConnectedAdapter
