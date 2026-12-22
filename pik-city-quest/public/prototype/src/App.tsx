import { lazy, Suspense, type ComponentType } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Spinner } from './components/Spinner'
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
import { AppShell } from './components/AppShell'
import { DemoBadge } from './components/DemoBadge'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppLayout } from './features/shell/AppLayout'
import WelcomePage from './pages/WelcomePage'

const AuthCallback = lazy(() => import('./pages/AuthCallback'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const AdminQuestsPage = lazy(() => import('./pages/AdminQuests').then((m) => ({ default: m.AdminQuestsPage })))
const AdminQuestEditorPage = lazy(() => import('./pages/AdminQuests').then((m) => ({ default: m.AdminQuestEditorPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const AdminGamificationPage = lazy(() => import('./pages/AdminGamification'))
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'))
const page = <K extends string>(k: K) => lazy(() => import('./pages/ContentPages').then((m) => ({ default: (m as unknown as Record<K, ComponentType>)[k] })))
const QuestsPage = page('QuestsPage')
const QuestDetailPage = page('QuestDetailPage')
const MissionsPage = page('MissionsPage')
const MissionDetailPage = page('MissionDetailPage')
const DestinationPage = page('DestinationPage')
const DestinationsPage = page('DestinationsPage')
const AreaPage = page('AreaPage')
const MapPage = page('MapPage')
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

// The hosted prototype runs in a sandboxed frame without a usable URL, so it routes in memory.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter

export default function App() {
  return (
    <Router>
      <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppShell>
        <DemoBadge />
        <ErrorBoundary>
        <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-sky-500"><Spinner className="h-8 w-8" /></div>}>
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route element={<RequireAuth />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route element={<AppLayout />}>
                <Route path="/home" element={<HomePage />} />
                <Route path="/quests" element={<QuestsPage />} />
                <Route path="/quests/:slug" element={<QuestDetailPage />} />
                <Route path="/admin/quests" element={<AdminQuestsPage />} />
                <Route path="/admin/quests/:id" element={<AdminQuestEditorPage />} />
                <Route path="/missions" element={<MissionsPage />} />
                <Route path="/missions/:id" element={<MissionDetailPage />} />
                <Route path="/areas/:id" element={<AreaPage />} />
                <Route path="/destinations" element={<DestinationsPage />} />
                <Route path="/destinations/:id" element={<DestinationPage />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/admin/gamification" element={<AdminGamificationPage />} />
                <Route path="/leaderboard" element={<PlaceholderPage titleKey="home.board.title" />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
        </AppShell>
      </AuthProvider>
      </QueryClientProvider>
    </Router>
  )
}
