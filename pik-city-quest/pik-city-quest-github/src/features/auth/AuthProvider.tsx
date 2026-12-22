import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { store } from '../../lib/storage'
import { checkinDemo, claimUsername, readProfile, saveProfile, wipeLocal, type ProfileData } from '../../services/profile'
import { deleteAllMoments } from '../../services/moments'
import { isInterest, type InterestId } from '../onboarding/interests'

export type AuthErrorKind = 'cancelled' | 'failed' | 'network' | 'profile' | 'notConfigured'
/** new = account has not finished onboarding; existing = has. */
export type AccountStatus = 'unknown' | 'new' | 'existing' | 'error'
export interface AppUser { id: string; email: string; name: string; avatarUrl?: string | null; createdAt?: number; provider?: 'demo' | 'google' }

/**
 * DEMO MODE (VITE_AUTH_MODE=demo): prototype only. "Google sign-in" is simulated
 * in localStorage: the first sign-in creates an account (-> onboarding), later
 * ones find it (-> home). Never enable in production.
 */
export const DEMO_AUTH = import.meta.env.VITE_AUTH_MODE === 'demo'
// v2: older demo accounts (from the placeholder onboarding) must not skip the new flow.
const ACCOUNT_KEY = 'pikx_demo_account_v2'
const SESSION_KEY = 'pikx_demo_session_v2'
export interface OnboardingResult { skipped: boolean; interests: InterestId[]; language: 'id' | 'en' }
interface DemoAccount extends AppUser {
  onboarded: boolean // onboarding_completed_at is set (finished or skipped)
  createdAt?: number; completed?: boolean; skipped?: boolean; interests?: InterestId[]; language?: string
}

const readAccount = (): DemoAccount | null => {
  try { return JSON.parse(store.get(ACCOUNT_KEY) ?? 'null') } catch { return null }
}
const writeAccount = (a: DemoAccount) => store.set(ACCOUNT_KEY, JSON.stringify(a))
const statusOf = (a: DemoAccount) => (a.onboarded ? 'existing' : 'new') as AccountStatus

interface AuthContextValue {
  user: AppUser | null
  /** true until the stored session has been read once */
  initializing: boolean
  status: AccountStatus
  /** Saved interests from the profile (empty until chosen). */
  interests: InterestId[]
  /** intent: 'start' (Start Your Adventure) opens the interest pages; 'login' goes straight to Home. Demo mode applies it; real mode follows the saved profile. */
  signInWithGoogle: (intent?: 'start' | 'login') => Promise<AuthErrorKind | null>
  completeOnboarding: (r: OnboardingResult) => Promise<boolean>
  refreshStatus: () => void
  signOut: () => Promise<void>
  /** Demo only: forget the demo account so sign-in starts from sign-up again. */
  resetDemo: () => void
  /** Demo only: mark the account as not onboarded so the interest flow shows again. */
  replayOnboarding: () => void
  /** Saved profile + settings of the signed-in account (display name / photo override the provider's). */
  profile: ProfileData | null
  updateProfile: (patch: Partial<ProfileData>) => void
  /** Demo: wipes this browser's data for the account. Real mode is not connected. */
  deleteAccount: () => Promise<'ok' | 'notConnected'>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [rawUser, setUser] = useState<AppUser | null>(null)
  const [ptick, setPtick] = useState(0)
  const [initializing, setInitializing] = useState(true)
  const [status, setStatus] = useState<AccountStatus>('unknown')
  const [interests, setInterests] = useState<InterestId[]>([])
  const [statusTick, setStatusTick] = useState(0)

  // Restore the stored session.
  useEffect(() => {
    if (DEMO_AUTH) {
      const acc = readAccount()
      if (acc && store.get(SESSION_KEY)) { setUser({ id: acc.id, email: acc.email, name: acc.name, createdAt: acc.createdAt, provider: 'demo' }); setStatus(statusOf(acc)); setInterests(acc.interests ?? []) }
      setInitializing(false)
      return
    }
    if (!supabase) { setInitializing(false); return }
    const toUser = (u: { id: string; email?: string; created_at?: string; user_metadata?: Record<string, unknown> } | undefined): AppUser | null =>
      u ? { id: u.id, email: u.email ?? '', name: (u.user_metadata?.full_name as string | undefined) ?? u.email ?? '',
          avatarUrl: ((u.user_metadata?.avatar_url ?? u.user_metadata?.picture) as string | undefined) ?? null,
          createdAt: (u as { created_at?: string }).created_at ? Date.parse((u as { created_at?: string }).created_at!) : undefined, provider: 'google' } : null
    supabase.auth.getSession().then(({ data }) => { setUser(toUser(data.session?.user)); setInitializing(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, next) => setUser(toUser(next?.user)))
    return () => data.subscription.unsubscribe()
  }, [])

  // Real mode: new vs existing comes from the profile row.
  const userId = rawUser?.id
  useEffect(() => {
    if (DEMO_AUTH) return
    if (!supabase || !userId) { setStatus('unknown'); return }
    let cancelled = false
    setStatus('unknown')
    supabase.from('profiles').select('onboarding_completed_at, selected_interests').eq('id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        setStatus(error ? 'error' : data?.onboarding_completed_at ? 'existing' : 'new')
        setInterests(((data?.selected_interests as unknown[] | null) ?? []).filter(isInterest))
      }, () => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [userId, statusTick])

  const signInWithGoogle = useCallback(async (intent: 'start' | 'login' = 'start'): Promise<AuthErrorKind | null> => {
    if (DEMO_AUTH) {
      await new Promise((r) => setTimeout(r, 900)) // visible loading state
      const base: DemoAccount = readAccount() ?? {
        id: `demo-${Date.now().toString(36)}`, name: 'Demo Explorer', email: 'demo.explorer@example.com', onboarded: false, createdAt: Date.now(),
      }
      // Start -> interest pages (saved interests are kept unless the user picks new ones). Log In -> Home; never-answered onboarding counts as skipped.
      const acc: DemoAccount = intent === 'login'
        ? (base.onboarded ? base : { ...base, onboarded: true, completed: false, skipped: true })
        : { ...base, onboarded: false }
      writeAccount(acc.createdAt ? acc : { ...acc, createdAt: Date.now() })
      store.set(SESSION_KEY, '1')
      setStatus(statusOf(acc))
      setInterests(acc.interests ?? [])
      setUser({ id: acc.id, email: acc.email, name: acc.name, createdAt: acc.createdAt ?? Date.now(), provider: 'demo' })
      return null
    }
    if (!supabase) return 'notConfigured'
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'network'
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
      })
      if (error) return /fetch|network/i.test(error.message) ? 'network' : 'failed'
      return null // browser is redirecting to Google
    } catch {
      return 'network'
    }
  }, [])

  const completeOnboarding = useCallback(async (r: OnboardingResult): Promise<boolean> => {
    const now = new Date().toISOString()
    // Skipping never writes selected_interests, so earlier choices are not wiped.
    if (DEMO_AUTH) {
      const acc = readAccount()
      if (!acc || acc.onboarded) return !!acc
      writeAccount({ ...acc, onboarded: true, completed: !r.skipped, skipped: r.skipped, language: r.language,
        interests: r.skipped ? (acc.interests ?? []) : r.interests })
      if (!r.skipped) setInterests(r.interests)
      setStatus('existing'); return true
    }
    if (!supabase || !userId) return false
    const patch: Record<string, unknown> = {
      onboarding_completed: !r.skipped, onboarding_skipped: r.skipped,
      preferred_language: r.language, onboarding_completed_at: now,
    }
    if (!r.skipped) patch.selected_interests = r.interests
    // Only while onboarding is still open: a repeated call can never overwrite saved preferences.
    const { data, error } = await supabase.from('profiles').update(patch)
      .eq('id', userId).is('onboarding_completed_at', null).select('id')
    if (error) return false
    if (!r.skipped && data?.length) setInterests(r.interests)
    setStatus('existing'); return true
  }, [userId])

  const signOut = useCallback(async () => {
    if (DEMO_AUTH) store.remove(SESSION_KEY) // account is kept, so the next sign-in is "existing"
    else await supabase?.auth.signOut()
    setUser(null)
    setInterests([])
    setStatus('unknown')
  }, [])

  const resetDemo = useCallback(() => {
    store.remove(ACCOUNT_KEY); store.remove(SESSION_KEY); store.remove('pikx_onb_draft')
    setUser(null); setInterests([]); setStatus('unknown')
  }, [])

  const replayOnboarding = useCallback(() => {
    const acc = readAccount()
    if (!acc) return
    writeAccount({ ...acc, onboarded: false, completed: false, skipped: false, interests: [] })
    checkinDemo.set(acc.id, 'fresh') // Daily Check-In shows its demo preview again; real records are untouched
    store.remove('pikx_onb_draft')
    setInterests([]); setStatus('new')
  }, [])

  // Saved profile overrides the provider's name / photo everywhere (greeting, header badge, profile).
  const profile = useMemo(() => (rawUser ? readProfile(rawUser.id) : null), [rawUser, ptick]) // eslint-disable-line react-hooks/exhaustive-deps
  const user = useMemo<AppUser | null>(() => (rawUser ? { ...rawUser, name: profile?.displayName || rawUser.name, avatarUrl: profile?.photo || rawUser.avatarUrl || null, createdAt: rawUser.createdAt ?? profile?.joinedAt } : null), [rawUser, profile])
  useEffect(() => { // remember when this browser first saw the account (older demo accounts have no creation date)
    if (rawUser && profile && !profile.joinedAt && !rawUser.createdAt) { saveProfile(rawUser.id, { joinedAt: Date.now() }); setPtick((n) => n + 1) }
  }, [rawUser, profile])
  const updateProfile = useCallback((patch: Partial<ProfileData>) => {
    if (!userId) return
    const next = saveProfile(userId, patch)
    if ('username' in patch) claimUsername(userId, next.username)
    setPtick((n) => n + 1)
  }, [userId])
  const deleteAccount = useCallback(async (): Promise<'ok' | 'notConnected'> => {
    if (!DEMO_AUTH || !userId) return 'notConnected'
    try { await deleteAllMoments(userId) } catch { /* nothing stored */ }
    wipeLocal(userId)
    store.remove(ACCOUNT_KEY); store.remove(SESSION_KEY); store.remove('pikx_onb_draft')
    setUser(null); setInterests([]); setStatus('unknown')
    return 'ok'
  }, [userId])

  const value = useMemo<AuthContextValue>(
    () => ({ user, initializing, status, interests, signInWithGoogle, completeOnboarding, signOut, resetDemo, replayOnboarding, profile, updateProfile, deleteAccount,
      refreshStatus: () => setStatusTick((n) => n + 1) }),
    [user, initializing, status, interests, signInWithGoogle, completeOnboarding, signOut, resetDemo, replayOnboarding, profile, updateProfile, deleteAccount],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export const destinationFor = (status: AccountStatus) => (status === 'new' ? '/onboarding' : '/home')
