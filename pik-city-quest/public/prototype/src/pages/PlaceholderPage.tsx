import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function PlaceholderPage({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation()
  return (
    <div className="p-6 text-center">
      <h1 className="mt-10 text-2xl font-extrabold text-ink">{t(titleKey)}</h1>
      <p className="mt-2 font-bold text-primary">{t('pages.soon')}</p>
      <p className="mt-1 text-sm text-ink-muted">{t('pages.soonBody')}</p>
      <Link to="/home" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-extrabold text-primary-contrast">{t('pages.backHome')}</Link>
    </div>
  )
}
