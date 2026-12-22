import { useTranslation } from 'react-i18next'
import { DEMO_AUTH } from '../features/auth/AuthProvider'

export function DemoBadge() {
  const { t } = useTranslation()
  if (!DEMO_AUTH) return null
  return (
    <div className="pointer-events-none absolute left-3 top-1 z-50 rounded-full border border-accent/60 bg-white/90 px-2 py-0.5 text-[10px] leading-4 font-bold text-ink shadow-sm">
      {t('common.demo')}
    </div>
  )
}
