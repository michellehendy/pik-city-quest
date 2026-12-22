/**
 * TauPIK client. There is no AI backend in this project yet, so nothing is simulated:
 * without VITE_TAUPIK_URL every send fails with 'notConfigured'.
 * Expected contract: POST { messages: [{role, content}], language: 'id'|'en' } -> { reply: string, links?: [{label, url}] }
 */
export interface ChatMessage { role: 'user' | 'assistant'; content: string; links?: { label: string; url: string }[] }
export type ChatFailure = 'notConfigured' | 'network' | 'failed'

const URL_ = import.meta.env.VITE_TAUPIK_URL as string | undefined
export const TAUPIK_CONFIGURED = !!URL_

export async function sendToTaupik(history: ChatMessage[], language: 'id' | 'en'): Promise<{ ok: true; message: ChatMessage } | { ok: false; reason: ChatFailure }> {
  if (!URL_) return { ok: false, reason: 'notConfigured' }
  try {
    const res = await fetch(URL_, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })), language }),
    })
    if (!res.ok) return { ok: false, reason: 'failed' }
    const data = await res.json()
    if (typeof data?.reply !== 'string') return { ok: false, reason: 'failed' }
    const links = Array.isArray(data.links) ? data.links.filter((l: { label?: unknown; url?: unknown }) => typeof l?.label === 'string' && typeof l?.url === 'string') : undefined
    return { ok: true, message: { role: 'assistant', content: data.reply, links } }
  } catch {
    return { ok: false, reason: 'network' }
  }
}
