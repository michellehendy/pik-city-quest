import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { Mascot } from '../components/Mascot'
import { Spinner } from '../components/Spinner'
import { destinationFor, useAuth, type AuthErrorKind } from '../features/auth/AuthProvider'

function GoogleMark() {
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white" aria-hidden="true">
      <svg viewBox="0 0 48 48" className="h-4 w-4">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
        <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
      </svg>
    </span>
  )
}

export default function WelcomePage() {
  const { t } = useTranslation()
  const location = useLocation()
  const { user, status, initializing, signInWithGoogle } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<AuthErrorKind | null>(
    (location.state as { authError?: AuthErrorKind } | null)?.authError ?? null,
  )

  // Coming back via the browser's back button must not leave a stuck spinner.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setLoading(false) }
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  // Signed-in visitors never see the welcome page.
  if (!initializing && user) {
    if (status === 'unknown') return <p role="status" className="p-8 text-center text-ink-muted">{t('common.loading')}</p>
    return <Navigate to={destinationFor(status)} replace />
  }

  async function start(intent: 'start' | 'login') {
    if (loading) return
    setError(null)
    setLoading(true)
    const failure = await signInWithGoogle(intent)
    if (failure) { setLoading(false); setError(failure) }
    // on success the browser is navigating to Google; keep the spinner up
  }

  return (
    <div className="relative isolate flex min-h-full flex-col overflow-hidden bg-surface">
      {/* Decorative PIK aerial illustration; the text sits on a frosted panel so contrast never depends on it. */}
      <img src={`${import.meta.env.BASE_URL}bg-pik.webp`} alt="" aria-hidden="true" width={800} height={1422}
        decoding="async" className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover object-top" />

      <header className="flex justify-end px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center
        [--mascot-size:min(62cqw,32cqh,20rem)]">
        <Mascot />

        <div className="flex w-full flex-col items-center gap-3 rounded-3xl bg-white/85 p-4 shadow-xl ring-1 ring-white/70 backdrop-blur-md">
          <h1 className="anim-rise anim-rise-1 text-4xl font-extrabold tracking-tight text-ink">
            {t('app.name')}
          </h1>
          <p className="anim-rise anim-rise-2 max-w-sm text-base text-ink-muted">
            {t('welcome.subtitle')}
          </p>

          <button type="button" onClick={() => start('start')} disabled={loading} aria-busy={loading}
            className="btn3d anim-rise anim-rise-3 mt-3 flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-primary px-4 text-lg font-bold whitespace-nowrap text-primary-contrast shadow-lg shadow-primary/30 transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 motion-reduce:transition-none">
            {loading ? <Spinner /> : <GoogleMark />}
            <span>{loading ? t('welcome.ctaLoading') : t('welcome.cta')}</span>
          </button>

          <p className="anim-rise anim-rise-4 text-base text-ink-muted">
            {t('welcome.loginPrompt')}{' '}
            <button type="button" onClick={() => start('login')} disabled={loading}
              className="min-h-11 rounded px-1 font-bold text-primary underline underline-offset-4 hover:text-primary-hover disabled:opacity-60">
              {t('welcome.loginLink')}
            </button>
          </p>

          <div role="status" aria-live="polite" className="sr-only">{loading ? t('welcome.ctaLoading') : ''}</div>
          {error && (
            <div role="alert" className="flex w-full items-start gap-3 rounded-2xl border border-danger/30 bg-danger-surface p-4 text-left text-sm text-danger">
              <p className="flex-1">{t(`auth.errors.${error}`)}</p>
              <button type="button" onClick={() => setError(null)} aria-label={t('auth.dismiss')}
                className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg hover:bg-danger/10">×</button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
