import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'
import { homeService } from '../../services/homeService'
import { runUnlocks } from '../gamification/usePersonal'
import type { Scenario } from '../../types/home'

/** All hooks are keyed by the signed-in user id, so one account never sees another's cache. */
export function useHomeData() {
  const { user, interests } = useAuth()
  const uid = user!.id
  const name = user!.name
  const avatar = user!.avatarUrl ?? null
  const key = interests.join(',')
  return {
    stats: useQuery({ queryKey: ['progress', 'stats', uid], queryFn: () => homeService.stats(uid) }),
    current: useQuery({ queryKey: ['progress', 'current', uid], queryFn: () => homeService.currentQuest(uid) }),
    missions: useQuery({ queryKey: ['progress', 'missions', uid, key], queryFn: () => homeService.todaysMissions(uid, interests) }),
    areas: useQuery({ queryKey: ['areas'], queryFn: () => homeService.areas() }),
    destinations: useQuery({ queryKey: ['destinations', key], queryFn: () => homeService.destinations(interests) }),
    quests: useQuery({ queryKey: ['progress', 'popular', uid, key], queryFn: () => homeService.popularQuests(uid, interests) }),
    board: useQuery({ queryKey: ['progress', 'board', uid, name], queryFn: () => homeService.leaderboard(uid, name, avatar) }),
  }
}

/** Tells the shell to show the "+XP" toast; only fires for XP the service actually awarded. */
function announce<R extends { awardedXp: number; missionId?: string }>(r: R): R {
  if (r.awardedXp > 0) window.dispatchEvent(new CustomEvent('pik:xp', { detail: r.awardedXp }))
  // a mission was verified and paid just now: offer to share it as an Instagram Story
  if (r.missionId) window.dispatchEvent(new CustomEvent('pik:missiondone', { detail: r.missionId }))
  return r
}

/** Mutations refresh every progress-dependent query, so XP, level and statuses update immediately. */
export function useProgressActions() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const uid = user!.id
  const refresh = () => qc.invalidateQueries({ queryKey: ['progress'] })
  const wrap = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A) => { const r = await fn(...a); await runUnlocks(uid); await refresh(); return r }
  return {
    startMission: wrap((id: string) => homeService.startMission(uid, id)),
    completeMission: wrap(async (id: string) => announce(await homeService.completeMission(uid, id))),
    startQuest: wrap((id: string) => homeService.startQuest(uid, id)),
    completeCheckpoint: wrap(async (id: string, missionId?: string) => announce(await homeService.completeCheckpoint(uid, id, missionId))),
    setScenario: wrap((s: Scenario) => homeService.setScenario!(uid, s)),
  }
}
