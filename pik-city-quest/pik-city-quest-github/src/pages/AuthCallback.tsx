import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Spinner } from '../components/Spinner'
import { destinationFor, useAuth, type AuthErrorKind } from '../features/auth/AuthProvider'

/** OAuth providers return errors in the query string or the hash. */
function readCallbackError(): AuthErrorKind | null {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const code = params.get('error') ?? hash.get('error')
  if (!code) return null
  const detail = `${params.get('error_code') ?? hash.get('error_code') ?? ''} ${params.get('error_description') ?? hash.get('error_description') ?? ''}`
  if (code === 'access_denied' || /denied|cancel/i.test(detail)) return 'cancelled'
  return 'failed'
}

export default function AuthCallback() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, initializing, status, refreshStatus } = useAuth()
  const error = readCallbackError()

  useEffect(() => {
    if (error) { navigate('/', { replace: true, state: { authError: error } }); return }
    // No session after 15s means the code exchange failed.
    const id = window.setTimeout(() => { if (!user) navigate('/', { replace: true, state: { authError: 'failed' } }) }, 15000)
    return () => window.clearTimeout(id)
  }, [error, user, navigate])

  if (error) return null
  if (!initializing && user && status === 'error') {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="max-w-sm text-danger">{t('auth.errors.profile')}</p>
        <button type="button" onClick={refreshStatus}
          className="min-h-11 rounded-full bg-primary px-6 font-bold text-primary-contrast hover:bg-primary-hover">{t('auth.retry')}</button>
      </div>
    )
  }
  if (user && (status === 'new' || status === 'existing')) return <Navigate to={destinationFor(status)} replace />
  return (
    <div role="status" className="flex min-h-full flex-col items-center justify-center gap-3 text-ink-muted">
      <Spinner className="h-8 w-8 text-primary" />
      <p>{t('auth.callbackLoading')}</p>
    </div>
  )
}
