import { Check, ChevronDown, Globe } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS, type Lang } from '../i18n'

const NAMES: Record<Lang, string> = { id: 'Bahasa Indonesia', en: 'English' }

/** Compact language dropdown (top-right). The choice is saved by the i18n layer and survives reloads. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const cur: Lang = i18n.language === 'id' ? 'id' : 'en'
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${t('language.group')}: ${NAMES[cur]}`} onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-white/90 px-2 text-xs font-extrabold tracking-wide text-primary shadow-sm hover:bg-aqua/20">
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />{cur.toUpperCase()}<ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" aria-label={t('language.group')} className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-2xl border border-line bg-white p-1 shadow-xl anim-pop">
          {LANGS.map((lng) => (
            <li key={lng} role="option" aria-selected={lng === cur}>
              <button type="button" lang={lng} onClick={() => { i18n.changeLanguage(lng); setOpen(false) }}
                className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-sm ${lng === cur ? 'bg-aqua/25 font-extrabold text-primary' : 'font-medium text-ink hover:bg-aqua/15'}`}>
                <span>{NAMES[lng]}</span>{lng === cur && <Check className="h-4 w-4" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
