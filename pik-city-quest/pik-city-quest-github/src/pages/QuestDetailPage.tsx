import { useQuery } from '@tanstack/react-query'
import { Check, ChevronLeft, Flag, Lock, MapPin, PlayCircle, Star, Unlock } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEMO_AUTH, useAuth } from '../features/auth/AuthProvider'
import { Chip, CoverImage, KindChip, ProgressBar, QueryBoundary, Skeleton, useLocalized } from '../features/home/ui'
import { useProgressActions } from '../features/home/useHome'
import { DifficultyMeter, QuestStatusPill, TypeBadge, useAvailabilityText } from '../features/quests/QuestRow'
import { RouteMap } from '../features/quests/RouteMap'
import { fmtDate } from '../features/quests/filters'
import { homeService } from '../services/homeService'
import type { Quest } from '../types/home'

function Fact({ icon, label, children }: { icon?: React.ReactNode; label: string; children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white p-2.5 ring-1 ring-line"><dt className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted">{icon}{label}</dt><dd className="mt-0.5 text-sm font-extrabold text-ink">{children}</dd></div>
}

/** Mission state in the quest: done, can be done now, or locked (not started / order / dependency). Derived from the same rules the service enforces. */
function stateOf(q: Quest, mid: string, i: number): { kind: 'done' | 'open' | 'locked'; why?: string } {
  const done = q.progress?.doneIds ?? []
  if (done.includes(mid)) return { kind: 'done' }
  if (q.sequential) {
    const firstUndone = q.checkpoints.find((c) => c.missionId && !done.includes(c.missionId))
    return firstUndone?.missionId === mid ? { kind: 'open' } : { kind: 'locked', why: `seq:${i}` }
  }
  const req = q.requires[mid]
  return !req || done.includes(req) || !q.checkpoints.some((c) => c.missionId === req) ? { kind: 'open' } : { kind: 'locked', why: `dep:${req}` }
}

export function QuestDetailPage() {
  const { slug = '' } = useParams()
  const [sp] = useSearchParams(); const preview = sp.get('preview') === '1' && DEMO_AUTH
  const { t } = useTranslation(); const { tr, n, lang } = useLocalized()
  const { user } = useAuth(); const a = useProgressActions(); const nav = useNavigate()
  const avail = useAvailabilityText()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const q = useQuery({ queryKey: ['progress', 'quest', user!.id, slug, preview], queryFn: async () => { const r = await homeService.questBySlug(user!.id, slug, preview); if (!r) throw new Error('nf'); return r } })

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-3">
      <Link to="/quests" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('q.title')}</Link>
      <QueryBoundary query={q} skeleton={<Skeleton className="h-72" />}>
        {(quest) => {
          const total = quest.checkpoints.length
          const pct = quest.progress ? Math.round((quest.progress.completed / Math.max(1, total)) * 100) : 0
          const upcoming = quest.availability.state === 'upcoming'
          const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn() } finally { setBusy(false) } }
          const start = () => run(async () => {
            const r = await a.startQuest(quest.id)
            if (r.ok) { if (r.firstMissionId) nav(`/missions/${r.firstMissionId}`); else setMsg({ ok: true, text: t('q.started') }); return }
            setMsg({ ok: false, text: r.reason === 'other_active' ? t('q.errOther', { name: r.otherQuestName ?? '' }) : t(`q.err.${r.reason}`) })
          })
          return (
            <article className="mt-1">
              {preview && <p role="note" className="mb-2 rounded-2xl bg-lemon px-3 py-2 text-xs font-extrabold text-ink">{t('q.previewBanner')}</p>}
              <div className="overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-line lg:grid lg:grid-cols-2">
                <div className="relative">
                  <CoverImage cover={quest.cover} label eager className="aspect-[16/9] w-full lg:aspect-auto lg:h-full lg:min-h-72" />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-primary/50 to-transparent" />
                  <div className="absolute left-3 top-3 flex gap-1.5"><TypeBadge type={quest.type} /><QuestStatusPill s={quest.userStatus} /></div>
                </div>
                <div className="p-4 md:p-6">
                  <h1 className="text-2xl font-extrabold leading-tight text-ink">{tr(quest.name)}</h1>
                  <p className="mt-1 text-sm text-ink-muted">{tr(quest.description)}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    <Fact icon={<PlayCircle className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />} label={t('q.start')}>{quest.startPoint}</Fact>
                    <Fact icon={<Flag className="h-3.5 w-3.5 text-gold" aria-hidden="true" />} label={t('q.end')}>{quest.endPoint}</Fact>
                    <Fact label={t('pages.difficulty')}><DifficultyMeter d={quest.difficulty} /></Fact>
                    <Fact label={t('pages.duration')}>{t('home.quest.min', { count: quest.minutes })}</Fact>
                    <Fact icon={<Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />} label={t('pages.reward')}>{n(quest.xp)} XP{quest.bonusXp > 0 && <span className="block text-[11px] font-semibold text-ink-muted">{t('q.bonusIncl', { xp: n(quest.bonusXp) })}</span>}</Fact>
                    <Fact label={t('q.checkpoints')}>{total}</Fact>
                    <div className="col-span-2 rounded-2xl bg-white p-2.5 ring-1 ring-line"><dt className="text-[11px] font-semibold text-ink-muted">{t('pages.areas')}</dt>
                      <dd className="mt-1 flex flex-wrap gap-1">{quest.areaIds.map((id) => <Chip key={id} icon={<MapPin className="h-3 w-3" aria-hidden="true" />}>{t(`q.area.${id}`, { defaultValue: id })}</Chip>)}</dd></div>
                  </dl>
                  {(avail(quest) || quest.availability.endsOn) && <p className="mt-2 rounded-2xl bg-sand/50 px-3 py-2 text-xs font-bold text-ink">{avail(quest)}{quest.availability.endsOn && quest.availability.startsOn == null ? '' : ''}</p>}
                  {quest.progress && quest.userStatus === 'ongoing' && <div className="mt-3"><ProgressBar pct={pct} label={t('q.progress', { done: quest.progress.completed, total })} tone="bg-gradient-to-r from-gold to-lemon" />
                    <p className="mt-1 text-xs font-bold text-ink-muted">{t('q.progress', { done: quest.progress.completed, total })} · +{n(quest.progress.xpEarned)} XP</p></div>}
                  {quest.progress?.completedAt && <p className="mt-2 text-xs font-bold text-emerald-700">{t('q.completedOn', { date: fmtDate(new Date(quest.progress.completedAt).toISOString().slice(0, 10), lang) })}</p>}
                  <div className="mt-4">
                    {quest.userStatus === 'ongoing' ? (
                      <button type="button" disabled={busy} className="btn3d min-h-12 w-full rounded-full bg-primary text-sm font-extrabold uppercase tracking-wide text-white" onClick={() => quest.progress?.currentMissionId ? nav(`/missions/${quest.progress.currentMissionId}`) : undefined}>{t('q.continue')}</button>
                    ) : quest.userStatus === 'completed' ? (
                      quest.replayable
                        ? <button type="button" disabled={busy} className="btn3d min-h-12 w-full rounded-full bg-primary text-sm font-extrabold uppercase tracking-wide text-white" onClick={start}>{t('q.replay')}</button>
                        : <p className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-emerald-50 text-sm font-extrabold text-emerald-800"><Check className="h-4 w-4" aria-hidden="true" />{t('q.status.completed')}</p>
                    ) : upcoming ? (
                      <button type="button" disabled className="min-h-12 w-full rounded-full bg-slate-200 text-sm font-extrabold uppercase tracking-wide text-slate-600">{avail(quest) ?? t('q.status.upcoming')}</button>
                    ) : (
                      <button type="button" disabled={busy || preview} className="btn3d min-h-12 w-full rounded-full bg-primary text-sm font-extrabold uppercase tracking-wide text-white" onClick={start}>{t('q.startThis')}</button>
                    )}
                    {msg && <p role="status" className={`mt-2 text-sm font-bold ${msg.ok ? 'text-emerald-700' : 'text-danger'}`}>{msg.text}</p>}
                  </div>
                </div>
              </div>

              <section aria-labelledby="rt-h" className="mt-6">
                <h2 id="rt-h" className="text-lg font-extrabold text-ink">{t('q.route')}</h2>
                <div className="mt-2"><RouteMap checkpoints={quest.checkpoints} /></div>
              </section>

              <section aria-labelledby="ms-h" className="mt-6">
                <h2 id="ms-h" className="text-lg font-extrabold text-ink">{t('q.sequence')} ({total})</h2>
                <p className="text-xs text-ink-muted">{quest.sequential ? t('q.seqRule') : t('q.indepRule')}</p>
                <ol className="mt-2 space-y-2">
                  {quest.checkpoints.map((c, i) => {
                    const st = c.missionId ? stateOf(quest, c.missionId, i) : { kind: 'locked' as const }
                    const lockedUp = upcoming
                    const kind = lockedUp && st.kind === 'open' ? 'locked' : st.kind
                    const reason = lockedUp ? t('q.lockUpcoming') : st.why?.startsWith('seq') ? t('q.lockSeq', { n: (quest.checkpoints.findIndex((x) => x.missionId && !(quest.progress?.doneIds ?? []).includes(x.missionId)) + 1) || 1 }) : st.why?.startsWith('dep') ? t('q.lockDep', { n: quest.checkpoints.findIndex((x) => x.missionId === st.why!.slice(4)) + 1 }) : ''
                    const current = quest.progress?.currentMissionId === c.missionId
                    return (
                      <li key={c.missionId ?? i} className={`rounded-2xl bg-white p-3 shadow-sm ring-1 ${current ? 'ring-2 ring-gold' : 'ring-line'} ${kind === 'locked' ? 'opacity-80' : ''}`}>
                        <div className="flex items-start gap-3">
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${kind === 'done' ? 'bg-emerald-600 text-white' : current ? 'bg-gold text-ink anim-glow' : 'bg-secondary text-white'}`}>{kind === 'done' ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-extrabold leading-tight text-ink">{c.missionId ? <Link to={`/missions/${c.missionId}`} className="hover:underline">{tr(c.name)}</Link> : tr(c.name)}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-primary"><MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {c.destinationId ? <Link to={`/destinations/${c.destinationId}`} className="hover:underline">{c.destinationName}</Link> : c.destinationName}</p>
                            {c.description && <p className="mt-1 line-clamp-3 text-xs text-ink-muted">{tr(c.description)}</p>}
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {c.kind && <KindChip kind={c.kind} />}
                              <Chip tone="bg-gold/25 text-ink" icon={<Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />}>+{c.xp} XP</Chip>
                              {c.requirements && <Chip tone="bg-slate-100 text-slate-700">{tr(c.requirements)}</Chip>}
                              <Chip tone={kind === 'locked' ? 'bg-sand text-ink' : 'bg-emerald-100 text-emerald-900'} icon={kind === 'locked' ? <Lock className="h-3 w-3" aria-hidden="true" /> : <Unlock className="h-3 w-3" aria-hidden="true" />}>{kind === 'done' ? t('q.mDone') : kind === 'locked' ? t('q.mLocked') : t('q.mOpen')}</Chip>
                            </div>
                            {kind === 'locked' && reason && <p className="mt-1 text-[11px] text-ink-muted">{reason}</p>}
                            {DEMO_AUTH && quest.userStatus === 'ongoing' && kind === 'open' && c.missionId && (
                              <button type="button" disabled={busy} className="mt-2 min-h-10 rounded-full bg-aqua/30 px-4 text-xs font-extrabold text-primary ring-1 ring-primary/30"
                                onClick={() => run(async () => { const r = await a.completeCheckpoint(quest.id, c.missionId); setMsg({ ok: true, text: r.awardedXp ? t('pages.awarded', { xp: r.awardedXp }) + (r.questCompleted ? ' · ' + t('pages.questFinished') : '') : t('pages.noReward') }) })}>
                                {t('q.demoComplete')}
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>

              <section className="mt-6 grid gap-2 md:grid-cols-3">
                {[['q.rulesComplete', tr(quest.completion)], ['q.rulesUnlock', tr(quest.unlock)], ...(quest.rewards ? [['q.rulesRewards', tr(quest.rewards)]] : [])].map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-white p-3 ring-1 ring-line"><h3 className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">{t(k)}</h3><p className="mt-1 text-sm text-ink">{v}</p></div>
                ))}
              </section>
              <p className="mt-3 text-xs text-ink-muted">{t('pages.ptbNote')} {t('pages.demoNote')}</p>
            </article>
          )
        }}
      </QueryBoundary>
    </div>
  )
}
