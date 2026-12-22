import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { INTEREST_IDS, INTEREST_STYLE, type InterestId } from './interests'

interface Props { selected: InterestId[]; onToggle: (id: InterestId) => void; disabled?: boolean }

/** Four multi-select cards. Native checkboxes give keyboard and screen-reader support. */
export function InterestPicker({ selected, onToggle, disabled }: Props) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('onboarding.s4.group')} className="grid grid-cols-2 gap-3">
      {INTEREST_IDS.map((id) => {
        const { Icon, tile } = INTEREST_STYLE[id]
        const on = selected.includes(id)
        const items = t(`onboarding.interests.${id}.items`, { returnObjects: true }) as string[]
        return (
          <label key={id} className="relative block cursor-pointer">
            <input type="checkbox" checked={on} disabled={disabled} onChange={() => onToggle(id)} className="peer sr-only" />
            <span className={`flex h-full min-h-44 flex-col gap-2 rounded-2xl border-2 p-3 text-left shadow-sm transition active:scale-[0.98] motion-reduce:transition-none
              peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:opacity-60
              ${on ? 'anim-pop border-primary bg-aqua/15 shadow-md' : 'border-line bg-white hover:border-primary/50'}`}>
              <span className="flex items-start justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tile}`}><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <span aria-hidden="true" className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${on ? 'border-primary bg-primary text-white' : 'border-line bg-white text-transparent'}`}>
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
              </span>
              <span className="text-sm font-extrabold leading-tight text-ink">{t(`onboarding.interests.${id}.title`)}</span>
              <span className="block space-y-0.5 text-xs leading-snug text-ink-muted">
                {items.map((item) => <span key={item} className="block">• {item}</span>)}
              </span>
              {on && <span className="sr-only">{t('onboarding.s4.selected')}</span>}
            </span>
          </label>
        )
      })}
    </div>
  )
}
