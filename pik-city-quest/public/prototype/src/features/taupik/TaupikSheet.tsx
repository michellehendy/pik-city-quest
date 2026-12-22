import { Compass, Map as MapIcon, MessageCircle, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BRAND } from '../../brand/assets'
import { sendToTaupik, type ChatFailure, type ChatMessage } from '../../services/chatService'

/** Real chat client: answers come only from the TauPIK backend. No backend => an honest notice, never a canned reply. */
export function TaupikSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<ChatFailure | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }) }, [open])
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight }, [msgs, busy, fail, open])
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const content = text.trim()
    if (!content || busy) return
    const next = [...msgs, { role: 'user' as const, content }]
    setMsgs(next); setText(''); setBusy(true); setFail(null)
    const r = await sendToTaupik(next, i18n.language.startsWith('en') ? 'en' : 'id')
    setBusy(false)
    if (r.ok) setMsgs([...next, r.message]); else setFail(r.reason)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={t('taupik.title')} inert={!open}
      className={`absolute inset-0 z-40 flex flex-col justify-end bg-slate-900/50 transition-opacity lg:items-end lg:p-6 lg:items-end lg:p-6 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
      <button type="button" aria-label={t('taupik.close')} tabIndex={-1} className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className={`relative flex h-[78%] flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl transition-transform lg:h-[min(36rem,100%)] lg:w-[26rem] lg:rounded-3xl lg:h-[min(36rem,100%)] lg:w-[26rem] lg:rounded-3xl ${open ? 'translate-y-0' : 'translate-y-full'}`}>
        <header className="flex items-center gap-3 bg-primary p-3 text-primary-contrast">
          <img src={BRAND.taupik} alt="" width={44} height={44} className="h-11 w-11 rounded-full bg-white object-contain p-0.5" />
          <h2 className="flex flex-1 items-center gap-1.5 text-lg font-extrabold"><MessageCircle className="h-5 w-5" aria-hidden="true" />{t('taupik.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('taupik.close')} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15"><X className="h-5 w-5" aria-hidden="true" /></button>
        </header>
        <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-white p-3 text-sm text-ink shadow-sm">{t('taupik.greeting')}</p>
          <div className="flex flex-wrap gap-2" aria-label={t('taupik.quickLinks')}>
            <Link to="/quests" onClick={onClose} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-primary ring-1 ring-line transition hover:bg-aqua/15"><Compass className="h-4 w-4" aria-hidden="true" />{t('nav.quests')}</Link>
            <Link to="/map" onClick={onClose} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-primary ring-1 ring-line transition hover:bg-aqua/15"><MapIcon className="h-4 w-4" aria-hidden="true" />{t('nav.map')}</Link>
          </div>
          {msgs.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : ''}>
              <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.role === 'user' ? 'rounded-br-sm bg-primary text-primary-contrast' : 'rounded-bl-sm bg-white text-ink shadow-sm'}`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.links?.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="mt-1 block font-bold underline">{l.label}</a>)}
              </div>
            </div>
          ))}
          {busy && (
            <div role="status" aria-label={t('taupik.typing')} className="inline-flex gap-1 rounded-2xl rounded-bl-sm bg-white p-3 shadow-sm">
              {[0, 1, 2].map((i) => <span key={i} className="anim-dot h-2 w-2 rounded-full bg-secondary" style={{ animationDelay: `${i * 150}ms` }} />)}
            </div>
          )}
          {fail && <p role="alert" className="rounded-xl bg-sand/30 p-3 text-sm text-ink ring-1 ring-sand">{t(`taupik.${fail}`)}</p>}
        </div>
        <form onSubmit={submit} className="flex gap-2 border-t border-line bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('taupik.placeholder')} aria-label={t('taupik.placeholder')}
            className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm" />
          <button type="submit" disabled={busy || !text.trim()} aria-label={t('taupik.send')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white disabled:opacity-50"><Send className="h-5 w-5" aria-hidden="true" /></button>
        </form>
      </div>
    </div>
  )
}
