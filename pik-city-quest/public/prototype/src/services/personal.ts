/**
 * Personal gamification store (PROTOTYPE): admin config, unlock bookkeeping and My PIK Moments, kept in the browser per account.
 * XP, visits and check-ins are NOT here: they live in the one progress record owned by homeService (single XP balance).
 * A Supabase version needs the tables in supabase/migrations/0005_personal_gamification.sql (draft) and server-side checks.
 */
import { store } from '../lib/storage'
import { DEFAULT_ACHIEVEMENTS, metricsOf, stampDests, thresholdOf, valueOf, type AchDef, type Snapshot } from '../features/gamification/engine'

// ---------- admin configuration ----------
export interface GamiCfg { stampsOff: string[]; areaOverride: Record<string, string>; achievements: AchDef[] | null; momentMaxMb: number; videoMaxMb: number }
const DEF: GamiCfg = { stampsOff: [], areaOverride: {}, achievements: null, momentMaxMb: 5, videoMaxMb: 30 }
const CFG = 'pikx_gami_cfg_v1'
export const gamiCfg = {
  get(): GamiCfg {
    try { return { ...DEF, ...JSON.parse(store.get(CFG) ?? '{}') } } catch { return { ...DEF } }
  },
  set(c: GamiCfg) { store.set(CFG, JSON.stringify(c)) },
}
/** The destinations that can carry a passport stamp, with the admin's settings applied. */
export const passportDests = () => { const c = gamiCfg.get(); return stampDests(c.stampsOff, c.areaOverride) }
export const getAchievements = (): AchDef[] => gamiCfg.get().achievements ?? DEFAULT_ACHIEVEMENTS

// ---------- unlock bookkeeping ----------
interface PState { init: boolean; unlocked: Record<string, number>; stampsSeen: string[] }
const PKEY = (u: string) => `pikx_personal_v1_${u}`
export const readP = (u: string): PState => { try { return { init: false, unlocked: {}, stampsSeen: [], ...JSON.parse(store.get(PKEY(u)) ?? '{}') } } catch { return { init: false, unlocked: {}, stampsSeen: [] } } }
const writeP = (u: string, p: PState) => store.set(PKEY(u), JSON.stringify(p))
export const resetPersonal = (u: string) => store.remove(PKEY(u))

/**
 * Recomputes achievements and stamps from verified activity and records first-unlock dates.
 * The first run for an account backfills silently, so existing users keep their history without a burst of notifications.
 */
export function evaluate(u: string, snap: Snapshot) {
  const dests = passportDests()
  const m = metricsOf(snap, dests)
  const st = readP(u)
  let newA = getAchievements().filter((a) => a.active && !st.unlocked[a.id] && valueOf(a, m, snap, dests) >= thresholdOf(a, dests))
  let newS = dests.filter((d) => d.enabled && snap.visits[d.id] && !st.stampsSeen.includes(d.id))
  const now = Date.now()
  newA.forEach((a) => { st.unlocked[a.id] = now })
  st.stampsSeen = [...new Set([...st.stampsSeen, ...newS.map((d) => d.id)])]
  const silent = !st.init
  st.init = true
  writeP(u, st)
  if (silent) { newA = []; newS = [] }
  return { achievements: newA, stamps: newS }
}
export const unlockedAt = (u: string) => readP(u).unlocked
