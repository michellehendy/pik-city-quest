/**
 * My PIK Moments store (PROTOTYPE). Photos and videos are kept as Blobs in this browser's IndexedDB, per account.
 * Moments are private: nothing here is uploaded or published. If IndexedDB is unavailable (some embedded frames) it falls back to
 * memory for the current session and `persistent()` says so, so the UI can tell the user honestly.
 * A real version needs a private storage bucket + the `moments` table (see supabase/migrations/0005_personal_gamification.sql).
 */
import { store } from '../lib/storage'
import { wibParts } from '../lib/wib'
import { gamiCfg } from './personal'

export interface Moment {
  id: string; userId: string; kind: 'image' | 'video'
  media: Blob
  /** the rendered Instagram-Story card (photos / mission cards) */
  story?: Blob
  /** still frame for videos */
  poster?: Blob
  durationSec?: number
  title?: string
  destId: string | null; caption: string; visitDate: string; createdAt: number
  questId?: string; missionId?: string; missionName?: string; xp?: number
  source: 'upload' | 'mission'
  shared: false
}
export type MomentError = 'type' | 'size' | 'duration' | 'limit' | 'storage' | 'image' | 'dest'
export const MAX_MOMENTS = 120
export const MAX_VIDEO_SEC = 30
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const VID_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']
export const ACCEPT = [...IMG_TYPES, ...VID_TYPES].join(',')

// ---------- storage ----------
const DB = 'pikx_moments'; const ST = 'moments'
const mem = new Map<string, Moment>()
let persistentOk = true
let dbp: Promise<IDBDatabase | null> | null = null
function open(): Promise<IDBDatabase | null> {
  return (dbp ??= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { const s = r.result.createObjectStore(ST, { keyPath: 'id' }); s.createIndex('user', 'userId') }
      r.onsuccess = () => res(r.result)
      r.onerror = () => { persistentOk = false; res(null) }
    } catch { persistentOk = false; res(null) }
  }))
}
export const persistent = () => persistentOk
const wrap = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })

async function migrateLegacy(u: string) {
  const key = `pikx_moments_v1_${u}`; const raw = store.get(key); if (!raw) return
  try {
    const old = JSON.parse(raw) as { id: string; destId: string | null; caption: string; visitDate: string; img: string; createdAt: number; questId?: string }[]
    for (const m of old) await put({ id: m.id, userId: u, kind: 'image', media: await (await fetch(m.img)).blob(), destId: m.destId, caption: m.caption, visitDate: m.visitDate, createdAt: m.createdAt, questId: m.questId, source: 'upload', shared: false })
  } catch { /* keep going */ }
  store.remove(key)
}
async function put(m: Moment) {
  const db = await open()
  if (!db) { mem.set(m.id, m); return }
  const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(m)
  await new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error) })
}
export async function listMoments(u: string): Promise<Moment[]> {
  await migrateLegacy(u)
  const db = await open()
  const rows = db ? await wrap<Moment[]>(db.transaction(ST).objectStore(ST).index('user').getAll(u)) : [...mem.values()].filter((m) => m.userId === u)
  return rows.sort((a, b) => b.createdAt - a.createdAt)
}
export async function deleteMoment(u: string, id: string) {
  const db = await open()
  if (!db) { if (mem.get(id)?.userId === u) mem.delete(id); return }
  const st = db.transaction(ST, 'readwrite').objectStore(ST); const m = await wrap<Moment | undefined>(st.get(id))
  if (m?.userId === u) await wrap(db.transaction(ST, 'readwrite').objectStore(ST).delete(id))
}
export async function updateMoment(u: string, id: string, patch: Partial<Pick<Moment, 'caption' | 'destId' | 'title'>>) {
  const db = await open()
  const m = db ? await wrap<Moment | undefined>(db.transaction(ST).objectStore(ST).get(id)) : mem.get(id)
  if (!m || m.userId !== u) return
  await put({ ...m, ...patch, caption: (patch.caption ?? m.caption).slice(0, 140), title: (patch.title ?? m.title ?? '').trim().slice(0, 60) || undefined })
}

// ---------- media helpers ----------
const canvasBlob = (c: HTMLCanvasElement, q = 0.8) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/jpeg', q))
/** Downsizes a photo (max side px) to JPEG: drops EXIF/location data and the original file name. */
export async function shrinkImage(file: Blob, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return canvasBlob(c, 0.8)
}
/** Reads duration and a poster frame of a video. */
export function videoInfo(file: Blob): Promise<{ duration: number; poster: Blob }> {
  return new Promise((res, rej) => {
    const v = document.createElement('video'); const url = URL.createObjectURL(file)
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = url
    const done = (f: () => void) => { URL.revokeObjectURL(url); f() }
    v.onerror = () => done(() => rej(new Error('video')))
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.2, (v.duration || 1) / 2) }
    v.onseeked = () => {
      const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight, 1))
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k))
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
      canvasBlob(c, 0.75).then((poster) => done(() => res({ duration: v.duration, poster })), () => done(() => rej(new Error('poster'))))
    }
  })
}

export interface NewMoment { file: Blob; title?: string; destId: string | null; caption: string; questId?: string; missionId?: string; missionName?: string; xp?: number; story?: Blob; source: 'upload' | 'mission' }
export async function addMoment(u: string, i: NewMoment): Promise<{ ok: true; moment: Moment } | { ok: false; error: MomentError }> {
  const isVideo = VID_TYPES.includes(i.file.type); const isImage = IMG_TYPES.includes(i.file.type)
  if (!isVideo && !isImage) return { ok: false, error: 'type' }
  const cfg = gamiCfg.get()
  if (i.file.size > (isVideo ? cfg.videoMaxMb : cfg.momentMaxMb) * 1024 * 1024) return { ok: false, error: 'size' }
  if ((await listMoments(u)).length >= MAX_MOMENTS) return { ok: false, error: 'limit' }
  let media: Blob = i.file; let poster: Blob | undefined; let durationSec: number | undefined
  try {
    if (isVideo) { const info = await videoInfo(i.file); if (info.duration > MAX_VIDEO_SEC + 0.5) return { ok: false, error: 'duration' }; poster = info.poster; durationSec = info.duration }
    else media = await shrinkImage(i.file)
  } catch { return { ok: false, error: 'image' } }
  const m: Moment = { id: `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, userId: u, kind: isVideo ? 'video' : 'image', media, story: i.story, poster, durationSec,
    title: i.title?.trim().slice(0, 60) || i.missionName, destId: i.destId, caption: i.caption.trim().slice(0, 140), visitDate: wibParts().date, createdAt: Date.now(), questId: i.questId, missionId: i.missionId, missionName: i.missionName, xp: i.xp, source: i.source, shared: false }
  try { await put(m) } catch { return { ok: false, error: 'storage' } }
  return { ok: true, moment: m }
}

/** Deletes every moment of the account (used by "delete account"). */
export async function deleteAllMoments(u: string) {
  for (const m of await listMoments(u)) await deleteMoment(u, m.id)
}
