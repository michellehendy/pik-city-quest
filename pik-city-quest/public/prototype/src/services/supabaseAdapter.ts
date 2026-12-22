import { supabase } from '../lib/supabase'
import type { Snapshot } from '../features/gamification/engine'
import type { CheckInResult, StartQuestResult } from './homeService'

/**
 * Progress / XP / quest / check-in half of HomeService backed by Supabase (migrations 0004–0006).
 * Every write is a server RPC that enforces availability, order, dependencies and one-payout-per-source;
 * the client only displays the result. Content reads (quests, missions, areas, destinations) are not mapped yet.
 */
const db = () => { if (!supabase) throw new Error('Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)'); return supabase }
const ts = (s: string) => Date.parse(s)
type Rpc = Record<string, unknown>
async function rpc(fn: string, args?: Record<string, unknown>): Promise<Rpc> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return (data ?? {}) as Rpc
}

export const supabaseProgress = {
  async stats(_userId: string) {
    const r = await rpc('my_stats'); return { xp: Number(r.xp ?? 0), points: Number(r.points ?? 0) }
  },
  async startMission(_userId: string, missionId: string) { await rpc('start_mission', { mission_id: missionId }) },
  async completeMission(_userId: string, missionId: string) {
    const r = await rpc('complete_mission', { mission_id: missionId })
    // reason 'verification_required': the server refuses unverified completions until a verifier (QR/GPS/admin) is connected.
    if (r.ok === false && r.reason === 'verification_required') throw new Error('Mission verification is not enabled yet')
    return { awardedXp: Number(r.awarded_xp ?? 0), missionId: (r.mission_id as string | null) ?? undefined }
  },
  async startQuest(_userId: string, questId: string): Promise<StartQuestResult> {
    const r = await rpc('start_quest', { quest_id: questId })
    if (r.ok) return { ok: true, resumed: !!r.resumed, firstMissionId: (r.first_mission_id as string | null) ?? null }
    return { ok: false, reason: r.reason as 'unknown' | 'upcoming' | 'ended' | 'completed' | 'other_active' }
  },
  async completeCheckpoint(_userId: string, questId: string, missionId?: string) {
    const r = await rpc('complete_checkpoint', { quest_id: questId, mission_id: missionId ?? null })
    if (r.ok === false && r.reason === 'verification_required') throw new Error('Mission verification is not enabled yet')
    return { awardedXp: Number(r.awarded_xp ?? 0), questCompleted: !!r.quest_completed, missionId: (r.mission_id as string | null) ?? undefined }
  },
  async checkIn(userId: string): Promise<CheckInResult> {
    const r = await rpc('daily_check_in')
    if (r.ok) return { ok: true, awardedXp: Number(r.awarded_xp), txId: String(r.tx), streak: Number(r.streak) }
    void userId; return { ok: false, reason: 'already', streak: Number(r.streak ?? 0) }
  },
  async snapshot(userId: string): Promise<Snapshot> {
    const c = db()
    const [prof, visits, ledger, checkins, missions, quests] = await Promise.all([
      c.from('profiles').select('xp').eq('id', userId).single(),
      c.from('destination_visits').select('destination_id,mission_id,visited_at'),
      c.from('xp_transactions').select('id,type,source_id,related_id,xp,created_at').order('created_at'),
      c.from('daily_checkins').select('checkin_date,created_at,xp_transaction_id'),
      c.from('user_missions').select('mission_id', { count: 'exact', head: true }).eq('status', 'completed'),
      c.from('user_quest_progress').select('quest_id,quests(quest_type)').eq('status', 'completed'),
    ])
    for (const x of [prof, visits, ledger, checkins, missions, quests]) if (x.error) throw new Error(x.error.message)
    const done = (quests.data ?? []) as unknown as { quest_id: string; quests: { quest_type: string } | null }[]
    const xpOf = new Map((ledger.data ?? []).map((t) => [t.id as string, t.xp as number]))
    return {
      xp: Number(prof.data?.xp ?? 0),
      visits: Object.fromEntries((visits.data ?? []).map((v) => [v.destination_id, { date: String(v.visited_at).slice(0, 10), ts: ts(v.visited_at), missionId: v.mission_id }])),
      ledger: (ledger.data ?? []).map((t) => ({ id: t.id, type: t.type, sourceId: t.source_id, xp: t.xp, ts: ts(t.created_at), relatedId: t.related_id ?? undefined })),
      checkins: (checkins.data ?? []).map((k) => ({ date: k.checkin_date, ts: ts(k.created_at), txId: k.xp_transaction_id, xp: xpOf.get(k.xp_transaction_id) ?? 5 })),
      missions: missions.count ?? 0,
      quests: [...new Set(done.map((q) => q.quest_id))],
      specialQuests: done.filter((q) => q.quests?.quest_type === 'special').length,
    }
  },
}
