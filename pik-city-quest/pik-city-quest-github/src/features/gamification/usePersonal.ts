import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'
import { homeService } from '../../services/homeService'
import { evaluate, unlockedAt } from '../../services/personal'
import type { AchDef, Snapshot, StampDest } from './engine'

export interface UnlockEvent { achievements: AchDef[]; stamps: StampDest[] }

/** Re-checks achievements and stamps against verified activity; announces anything new (toast in the shell). */
export async function runUnlocks(uid: string): Promise<{ snap: Snapshot; unlocked: Record<string, number> }> {
  const snap = await homeService.snapshot(uid)
  const found = evaluate(uid, snap)
  if (found.achievements.length || found.stamps.length) window.dispatchEvent(new CustomEvent<UnlockEvent>('pik:unlock', { detail: found }))
  return { snap, unlocked: unlockedAt(uid) }
}

/** Snapshot + unlock dates. Lives under the 'progress' key, so every existing progress refresh updates it too. */
export function usePersonal() {
  const { user } = useAuth()
  const uid = user!.id
  return useQuery({ queryKey: ['progress', 'personal', uid], queryFn: () => runUnlocks(uid) })
}
export const useRefreshPersonal = () => { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ['progress'] }) }
