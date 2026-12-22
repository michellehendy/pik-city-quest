/**
 * SAMPLE level thresholds (total XP needed to enter level n = LEVEL_XP[n-1]).
 * Pending PTB Confirmation: replace with the real levels table (Seq 26).
 */
export const LEVEL_XP = [0, 250, 600, 1200, 2000, 3000, 4200, 5600, 7200, 9000]

export interface LevelProgress { level: number; xp: number; floor: number; next: number | null; remaining: number; pct: number }
export function levelFor(xp: number): LevelProgress {
  const safe = Math.max(0, Math.floor(xp))
  let level = 1
  for (let i = 0; i < LEVEL_XP.length; i++) if (safe >= LEVEL_XP[i]) level = i + 1
  const floor = LEVEL_XP[level - 1]
  const next = level < LEVEL_XP.length ? LEVEL_XP[level] : null
  const pct = next === null ? 100 : Math.round(((safe - floor) / (next - floor)) * 100)
  return { level, xp: safe, floor, next, remaining: next === null ? 0 : next - safe, pct }
}
