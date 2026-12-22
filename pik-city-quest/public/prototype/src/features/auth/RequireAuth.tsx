import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from './AuthProvider'

export function RequireAuth() {
  const { t } = useTranslation()
  const { user, initializing } = useAuth()
  if (initializing) return <p role="status" className="p-8 text-center text-ink-muted">{t('common.loading')}</p>
  if (!user) return <Navigate to="/" replace />
  return <Outlet />
}
