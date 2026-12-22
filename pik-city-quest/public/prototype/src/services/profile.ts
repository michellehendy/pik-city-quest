/**
 * Profile + settings store (PROTOTYPE): display name, username, bio, photo, notification and privacy preferences,
 * kept in this browser per account. A real version belongs in the `profiles` table with server-side username uniqueness.
 */
import { store } from '../lib/storage'

export const NOTIF_KEYS = ['quests', 'missions', 'achievements', 'rewards', 'friends', 'groups', 'campaigns'] as const
export type NotifKey = (typeof NOTIF_KEYS)[number]
/** Only in-app notifications exist today; the achievement toast is the one that is actually wired. */
export const NOTIF_LIVE: NotifKey[] = ['achievements']
export const PRIVACY_KEYS = ['leaderboard', 'friendsAchievements', 'friendsProgress', 'momentsSharing'] as const
export type PrivacyKey = (typeof PRIVACY_KEYS)[number]
export type Visibility = 'private' | 'friends' | 'public'

export interface ProfileData {
  displayName?: string; username?: string; bio?: string; photo?: string | null; joinedAt?: number
  notif: Record<NotifKey, boolean>
  privacy: Record<PrivacyKey, boolean> & { visibility: Visibility }
}
const DEF = (): ProfileData => ({
  notif: { quests: true, missions: true, achievements: true, rewards: true, friends: true, groups: true, campaigns: false },
  privacy: { visibility: 'private', leaderboard: false, friendsAchievements: false, friendsProgress: false, momentsSharing: false },
})
const KEY = (u: string) => `pikx_profile_v1_${u}`
const NAMES = 'pikx_usernames_v1'

export function readProfile(u: string): ProfileData {
  const d = DEF()
  try {
    const p = JSON.parse(store.get(KEY(u)) ?? '{}') as Partial<ProfileData>
    return { ...d, ...p, notif: { ...d.notif, ...p.notif }, privacy: { ...d.privacy, ...p.privacy } }
  } catch { return d }
}
export function saveProfile(u: string, patch: Partial<ProfileData>): ProfileData {
  const cur = readProfile(u)
  const next: ProfileData = { ...cur, ...patch, notif: { ...cur.notif, ...patch.notif }, privacy: { ...cur.privacy, ...patch.privacy } }
  store.set(KEY(u), JSON.stringify(next))
  return next
}

// ---------- username (local uniqueness only; the real check needs the backend) ----------
const usernames = (): Record<string, string> => { try { return JSON.parse(store.get(NAMES) ?? '{}') } catch { return {} } }
export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/
export type UsernameError = 'format' | 'taken'
export function checkUsername(u: string, name: string): UsernameError | null {
  if (!USERNAME_RE.test(name)) return 'format'
  const owner = usernames()[name]
  return owner && owner !== u ? 'taken' : null
}
export function claimUsername(u: string, name: string | undefined) {
  const m = usernames()
  for (const k of Object.keys(m)) if (m[k] === u) delete m[k]
  if (name) m[name] = u
  store.set(NAMES, JSON.stringify(m))
}

// ---------- photo ----------
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_MAX_MB = 5
export type PhotoError = 'type' | 'size' | 'read'
/** Validates, centre-crops to a square and shrinks to 256px JPEG (drops EXIF/location). Returns a data URL. */
export async function processPhoto(file: File): Promise<{ ok: true; url: string } | { ok: false; error: PhotoError }> {
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, error: 'type' }
  if (file.size > PHOTO_MAX_MB * 1024 * 1024) return { ok: false, error: 'size' }
  try {
    const bmp = await createImageBitmap(file)
    const side = Math.min(bmp.width, bmp.height)
    const c = document.createElement('canvas'); c.width = c.height = 256
    c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256)
    return { ok: true, url: c.toDataURL('image/jpeg', 0.85) }
  } catch { return { ok: false, error: 'read' } }
}

/** Removes every key this prototype keeps for the account (demo mode "delete account"). */
export function wipeLocal(u: string) {
  for (const k of [KEY(u), `pikx_progress_v1_${u}`, `pikx_personal_v1_${u}`, `pikx_moments_v1_${u}`, `pikx_checkin_demo_${u}`]) store.remove(k)
  claimUsername(u, undefined)
}

// ---------- check-in demo preview (after onboarding is replayed) ----------
export const checkinDemo = {
  get: (u: string) => store.get(`pikx_checkin_demo_${u}`),
  set: (u: string, v: 'fresh' | 'done') => store.set(`pikx_checkin_demo_${u}`, v),
}
