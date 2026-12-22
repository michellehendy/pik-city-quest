import { CalendarClock, Check, Clock, Flag, Hourglass, MapPin, PlayCircle, Sparkles, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Difficulty, Quest, QuestStatus } from '../../types/home'
import { Chip, CoverImage, ProgressBar, useLocalized } from '../home/ui'
import { fmtDate } from './filters'

const STATUS_UI: Record<QuestStatus, { tone: string; Icon: typeof Check }> = {
  available: { tone: 'bg-emerald-100 text-emerald-900', Icon: PlayCircle },
  ongoing: { tone: 'bg-gold text-ink', Icon: Hourglass },
  completed: { tone: 'bg-emerald-600 text-white', Icon: Check },
  upcoming: { tone: 'bg-sand text-ink', Icon: CalendarClock },
}
export function QuestStatusPill({ s }: { s: QuestStatus }) {
  const { t } = useTranslation(); const { tone, Icon } = STATUS_UI[s]
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}><Icon className="h-3 w-3" aria-hidden="true" />{t(`q.status.${s}`)}</span>
}
export function TypeBadge({ type }: { type: Quest['type'] }) {
  const { t } = useTranslation()
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${type === 'special' ? 'bg-gradient-to-r from-gold to-lemon text-ink' : 'bg-white text-primary shadow'}`}>
    {type === 'special' && <Sparkles className="h-3 w-3" aria-hidden="true" />}{t(`q.type.${type}`)}</span>
}
const LEVEL: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3, expert: 4 }
/** Four-bar difficulty meter with the label; the bars are decorative, the label carries the meaning. */
export function DifficultyMeter({ d }: { d: Difficulty }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink">
      <span aria-hidden="true" className="flex items-end gap-px">{[1, 2, 3, 4].map((i) => <span key={i} className={`w-1 rounded-sm ${i <= LEVEL[d] ? 'bg-primary' : 'bg-line'}`} style={{ height: 4 + i * 2 }} />)}</span>{t(`home.difficulty.${d}`)}
    </span>
  )
}
/** Availability line: season / dates for scheduled quests; special quests without a period say it is to be confirmed. */
export function useAvailabilityText() {
  const { t } = useTranslation(); const { lang } = useLocalized()
  return (q: Quest): string | null => {
    const { startsOn, endsOn, state } = q.availability
    if (state === 'upcoming') return startsOn ? t('q.opensOn', { date: fmtDate(startsOn, lang) }) : q.seasonLabel ? t('q.opensSeason', { label: q.seasonLabel }) : t('q.opensSoon')
    if (startsOn && endsOn) return t('q.period', { from: fmtDate(startsOn, lang), to: fmtDate(endsOn, lang) })
    if (endsOn) return t('q.until', { date: fmtDate(endsOn, lang) })
    if (q.seasonLabel) return t('q.season', { label: q.seasonLabel })
    return q.type === 'special' ? t('q.periodTbc') : null
  }
}

/** Compact horizontal quest card: image left, details right (stacks only on very narrow screens). One link covers the card, so there are no competing click targets. */
export function QuestRow({ q }: { q: Quest }) {
  const { t } = useTranslation(); const { tr, n } = useLocalized()
  const avail = useAvailabilityText()(q)
  const cta = q.userStatus === 'ongoing' ? 'q.continue' : q.userStatus === 'completed' ? (q.replayable ? 'q.replay' : 'q.review') : 'q.view'
  const pct = q.progress ? Math.round((q.progress.completed / Math.max(1, q.progress.total)) * 100) : 0
  return (
    <article className={`group relative grid grid-cols-[6.75rem_1fr] overflow-hidden rounded-2xl bg-white shadow-md ring-1 transition hover:shadow-lg max-[359px]:grid-cols-1 ${q.userStatus === 'ongoing' ? 'ring-2 ring-gold' : 'ring-line'} ${q.userStatus === 'upcoming' ? 'opacity-95' : ''}`}>
      <div className="relative min-h-[9rem] max-[359px]:min-h-0 max-[359px]:aspect-[16/8]">
        <CoverImage cover={q.cover} label className="absolute inset-0 h-full w-full transition duration-500 group-hover:scale-105" />
        <span className="absolute left-1.5 top-1.5"><TypeBadge type={q.type} /></span>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 p-2.5">
        <div className="flex flex-wrap items-center gap-1"><QuestStatusPill s={q.userStatus} />{q.featured && <Chip tone="bg-lemon text-ink" icon={<Star className="h-3 w-3" aria-hidden="true" />}>{t('q.featured')}</Chip>}</div>
        <h3 className="text-[15px] font-extrabold leading-tight text-ink">{tr(q.name)}</h3>
        <p className="line-clamp-2 text-xs text-ink-muted">{tr(q.description)}</p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-ink">
          <span className="inline-flex items-center gap-1"><Flag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{t('q.stops', { count: q.checkpoints.length })}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{t('home.quest.min', { count: q.minutes })}</span>
          <DifficultyMeter d={q.difficulty} />
          <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />{n(q.xp)} XP</span>
        </div>
        {q.areaIds.length > 0 && <p className="flex items-center gap-1 text-[11px] font-bold text-primary"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{q.areaIds.map((a) => t(`q.area.${a}`, { defaultValue: a })).join(' | ')}</span></p>}
        {avail && <p className="text-[11px] font-bold text-primary">{avail}</p>}
        {q.progress && q.userStatus === 'ongoing' && <div className="mt-0.5"><ProgressBar pct={pct} label={t('q.progress', { done: q.progress.completed, total: q.progress.total })} tone="bg-gradient-to-r from-gold to-lemon" /><p className="mt-0.5 text-[11px] font-bold text-ink-muted">{t('q.progress', { done: q.progress.completed, total: q.progress.total })}</p></div>}
        <div className="mt-auto pt-1">
          <Link to={`/quests/${q.slug}`} className="btn3d flex min-h-10 items-center justify-center rounded-full bg-primary px-4 text-xs font-extrabold uppercase tracking-wide text-white after:absolute after:inset-0 after:content-['']">
            {t(cta)}
          </Link>
        </div>
      </div>
    </article>
  )
}
