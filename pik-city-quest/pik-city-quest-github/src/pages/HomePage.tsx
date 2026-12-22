import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DEMO_AUTH, useAuth } from '../features/auth/AuthProvider'
import { CurrentQuestSection } from '../features/home/CurrentQuestSection'
import { ExploreSection } from '../features/home/ExploreSection'
import { DailyCheckIn } from '../features/home/DailyCheckIn'
import { HeroSection } from '../features/home/HeroSection'
import { LeaderboardSection } from '../features/home/LeaderboardSection'
import { MissionsSection } from '../features/home/MissionsSection'
import { QuestsSection } from '../features/home/QuestsSection'
import { useHomeData, useProgressActions } from '../features/home/useHome'
import { USING_SAMPLE_DATA } from '../services/homeService'
import type { Scenario } from '../types/home'

function DemoTools() {
  const { t } = useTranslation()
  const a = useProgressActions()
  const { replayOnboarding } = useAuth()
  const navigate = useNavigate()
  const sc: Scenario[] = ['new', 'progress', 'complete']
  return (
    <section aria-label={t('home.demo.title')} className="mx-4 mt-8 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-3">
      <p className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">{t('home.demo.title')}</p>
      <p className="mt-0.5 text-xs text-ink-muted">{t('home.demo.body')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {sc.map((s) => <button key={s} type="button" onClick={() => a.setScenario(s)} className="min-h-11 rounded-full bg-slate-100 px-3 text-xs font-bold text-ink">{t(`home.demo.${s}`)}</button>)}
      </div>
      <div className="mt-2">
        <button type="button" onClick={() => { replayOnboarding(); navigate('/onboarding') }} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-slate-400 bg-white px-3 text-xs font-bold text-ink"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />{t('home.demo.replay')}</button>
      </div>
    </section>
  )
}

export default function HomePage() {
  const { t } = useTranslation()
  const d = useHomeData()
  return (
    <div className="mx-auto w-full max-w-6xl pb-6">
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-2">
        <div><HeroSection stats={d.stats} /><DailyCheckIn /></div>
        <CurrentQuestSection current={d.current} />
      </div>
      <MissionsSection missions={d.missions} />
      <ExploreSection areas={d.areas} destinations={d.destinations} />
      <QuestsSection quests={d.quests} />
      <LeaderboardSection board={d.board} />
      {DEMO_AUTH && <DemoTools />}
      {USING_SAMPLE_DATA && <p className="mx-4 mt-4 rounded-lg bg-sand/30 px-3 py-1.5 text-center text-[11px] font-bold text-ink ring-1 ring-sand">{t('home.sampleBanner')}</p>}
    </div>
  )
}
