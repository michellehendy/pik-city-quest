import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { useAuth } from '../features/auth/AuthProvider'
import { InterestPicker } from '../features/onboarding/InterestPicker'
import { INTEREST_IDS, isInterest, type InterestId } from '../features/onboarding/interests'
import { PrimaryButton, TextButton } from '../features/onboarding/ui'
import { MissionsVisual, TaupikVisual, ZonesVisual } from '../features/onboarding/visuals'
import { store } from '../lib/storage'

const TOTAL = 4
const DRAFT_KEY = 'pikx_onb_draft'
const asset = (f: string) => `${import.meta.env.BASE_URL}${f}`

/** Keeps the step and picks if the page is reloaded or the user navigates away mid-flow. */
function readDraft(): { step: number; selected: InterestId[] } | null {
  try {
    const d = JSON.parse(store.get(DRAFT_KEY) ?? 'null')
    if (d && Number.isInteger(d.step) && d.step >= 0 && d.step < TOTAL && Array.isArray(d.selected))
      return { step: d.step, selected: d.selected.filter(isInterest) }
  } catch { /* ignore a corrupt draft */ }
  return null
}

export default function OnboardingPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { status, interests, completeOnboarding } = useAuth()
  const [draft] = useState(readDraft)
  const [step, setStep] = useState(draft?.step ?? 0)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [selected, setSelected] = useState<InterestId[]>(draft?.selected ?? interests)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)

  useEffect(() => { store.set(DRAFT_KEY, JSON.stringify({ step, selected })) }, [step, selected])
  useEffect(() => { // move screen-reader focus to the new headline on each step
    if (first.current) { first.current = false; return }
    heading.current?.focus({ preventScroll: true })
  }, [step])

  if (status === 'existing') return <Navigate to="/home" replace />

  const go = (to: number) => { setDir(to > step ? 'next' : 'prev'); setStep(to) }
  const toggle = (id: InterestId) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  async function finish(skipped: boolean) {
    if (saving) return
    setSaving(true); setFailed(false)
    const ok = await completeOnboarding({
      skipped,
      interests: INTEREST_IDS.filter((id) => selected.includes(id)),
      language: i18n.language === 'en' ? 'en' : 'id',
    })
    if (!ok) { setSaving(false); setFailed(true); return }
    store.remove(DRAFT_KEY)
    navigate('/home', { replace: true })
  }

  const last = step === TOTAL - 1
  const key = (['s1', 's2', 's3', 's4'] as const)[step]
  const bg = step === 1 ? { src: 'bg-pik.webp', pos: 'object-center' } : step === 2 ? { src: 'bg-sunset.webp', pos: 'object-top' } : null

  const alert = failed && (
    <p role="alert" className="mt-2 rounded-xl border border-danger/30 bg-danger-surface p-3 text-left text-sm text-danger">{t('onboarding.saveError')}</p>
  )

  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-gradient-to-b from-aqua/30 via-surface to-sand/30">
      {bg && <img src={asset(bg.src)} alt="" aria-hidden="true" decoding="async"
        className={`pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover ${bg.pos}`} />}

      <header className="flex items-center gap-2 px-3 pb-2 pt-[max(1.75rem,env(safe-area-inset-top))]">
        {step > 0 ? (
          <button type="button" onClick={() => go(step - 1)} disabled={saving} aria-label={t('onboarding.back')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm backdrop-blur hover:bg-white disabled:opacity-50">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : <span className="h-11 w-11 shrink-0" aria-hidden="true" />}
        <div role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={step + 1}
          aria-valuetext={t('onboarding.progress', { current: step + 1, total: TOTAL })}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 backdrop-blur">
          <div className="flex w-full gap-1.5">
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-ink/15'}`} />
            ))}
          </div>
          <span className="text-[11px] font-bold leading-none text-ink-muted">{t('onboarding.progress', { current: step + 1, total: TOTAL })}</span>
        </div>
        <LanguageSwitcher />
      </header>

      <div key={step} className={`flex min-h-0 flex-1 flex-col ${dir === 'next' ? 'step-next' : 'step-prev'}`}>
        {!last ? (
          <>
            <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-2">
              {step === 0 && <ZonesVisual />}
              {step === 1 && <MissionsVisual />}
              {step === 2 && <TaupikVisual />}
            </div>
            <section aria-labelledby="onb-title" className="mx-4 mb-4 mt-1 rounded-3xl bg-white/85 p-4 pb-3 text-center shadow-xl ring-1 ring-white/70 backdrop-blur-md">
              <h1 id="onb-title" ref={heading} tabIndex={-1} className="text-[1.4rem] font-extrabold leading-tight text-ink outline-none">{t(`onboarding.${key}.title`)}</h1>
              <p className="mt-2 text-sm leading-snug text-ink-muted">{t(`onboarding.${key}.body`)}</p>
              <div className="mt-3 flex flex-col items-center gap-1">
                <PrimaryButton onClick={() => go(step + 1)} disabled={saving}>{t('onboarding.continue')}</PrimaryButton>
                <TextButton onClick={() => finish(true)} disabled={saving}>{t('onboarding.skip')}</TextButton>
              </div>
              {alert}
            </section>
          </>
        ) : (
          <>
            <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-1">
              <h1 id="onb-title" ref={heading} tabIndex={-1} className="text-[1.6rem] font-extrabold leading-tight text-ink outline-none">{t('onboarding.s4.title')}</h1>
              <p className="mb-4 mt-1.5 text-sm leading-snug text-ink-muted">{t('onboarding.s4.body')}</p>
              <InterestPicker selected={selected} onToggle={toggle} disabled={saving} />
            </main>
            <footer className="border-t border-white/70 bg-white/85 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center backdrop-blur-md">
              <PrimaryButton onClick={() => finish(false)} loading={saving}>{t('onboarding.s4.start')}</PrimaryButton>
              <TextButton onClick={() => finish(true)} disabled={saving}>{t('onboarding.s4.skipNow')}</TextButton>
              {alert}
            </footer>
          </>
        )}
      </div>
    </div>
  )
}
