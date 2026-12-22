/** localStorage that never throws (sandboxed frames, private mode); falls back to memory. */
const mem = new Map<string, string>()
export const store = {
  get(k: string): string | null {
    try { return localStorage.getItem(k) } catch { return mem.get(k) ?? null }
  },
  set(k: string, v: string) {
    try { localStorage.setItem(k, v) } catch { mem.set(k, v) }
  },
  remove(k: string) {
    try { localStorage.removeItem(k) } catch { mem.delete(k) }
  },
}
