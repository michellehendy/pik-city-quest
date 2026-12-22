import { useQuery } from '@tanstack/react-query'
import { Camera, Check, Crosshair, Loader2, MapPin, QrCode, Share2, Star, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShellPortal } from '../../components/ShellPortal'
import { useAuth } from '../auth/AuthProvider'
import { PASSPORT_AREAS, areaName } from '../gamification/engine'
import { homeService } from '../../services/homeService'
import { addMoment } from '../../services/moments'
import type { MissionKind } from '../../types/home'
import { CoverImage, useLocalized } from './ui'
import { useProgressActions } from './useHome'

/**
 * DEMO mission mechanism. Nothing here verifies a real location, QR code or photo: each check is a timed simulation so the
 * flow can be shown. The real checks (GPS / QR / photo review) are pending PTB; completion still goes through the same
 * service rules (one reward per mission, order, availability), so XP and stamps are real prototype data.
 */
type Mech = 'scan' | 'photo' | 'quiz'
const MECH: Record<MissionKind, Mech> = { checkin: 'scan', explore: 'scan', multi: 'scan', activity: 'scan', collection: 'scan', event: 'scan', photo: 'photo', culinary: 'photo', social: 'photo', quiz: 'quiz' }
type Phase = 'idle' | 'working' | 'ok'

export function MissionPlay({ missionId, onClose }: { missionId: string | null; onClose: () => void }) {
  const { t } = useTranslation(); const { tr, n } = useLocalized(); const { user } = useAuth(); const actions = useProgressActions()
  const q = useQuery({ queryKey: ['play-mission', user?.id, missionId], enabled: !!missionId && !!user, queryFn: () => homeService.missionById(user!.id, missionId!) })
  const m = q.data
  const [step, setStep] = useState(0) // 0 briefing, 1 arrive, 2 task, 3 done
  const [arrive, setArrive] = useState<Phase>('idle'); const [task, setTask] = useState<Phase>('idle')
  const [file, setFile] = useState<File | null>(null); const [pct, setPct] = useState(0); const [saveMoment, setSaveMoment] = useState(true)
  const [pick, setPick] = useState<string | null>(null); const [wrong, setWrong] = useState(false)
  const [result, setResult] = useState<{ xp: number } | null>(null); const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => { // reset for each mission
    if (!missionId) return
    setStep(0); setArrive('idle'); setTask('idle'); setFile(null); setPct(0); setPick(null); setWrong(false); setResult(null); setBusy(false)
    return () => { timers.current.forEach(clearTimeout); timers.current = [] }
  }, [missionId])
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)) }
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => { if (!missionId) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [missionId, onClose])
  if (!missionId) return null

  const areaId = m?.areaId ?? null
  const mech: Mech = !m ? 'scan' : MECH[m.kind] === 'quiz' && !areaId ? 'scan' : MECH[m.kind]
  const dot = (i: number) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-all ${step > i ? 'bg-gold' : step === i ? 'bg-white' : 'bg-white/30'}`} />

  const begin = async () => { if (m!.status === 'available') await actions.startMission(m!.id); setStep(1) }
  const simArrive = () => { setArrive('working'); later(() => setArrive('ok'), 2200) }
  const simScan = () => { setTask('working'); later(() => setTask('ok'), 1900) }
  const simPhoto = () => { setTask('working'); setPct(0); let p = 0; const tick = () => { p += 14 + Math.random() * 10; if (p >= 100) { setPct(100); setTask('ok') } else { setPct(Math.round(p)); later(tick, 280) } }; tick() }
  const answer = (id: string) => { setPick(id); if (id === areaId) { setWrong(false); setTask('ok') } else { setWrong(true); later(() => { setPick(null); setWrong(false) }, 900) } }
  const finish = async () => {
    setBusy(true)
    try {
      const r = await actions.completeMission(m!.id)
      if (file && saveMoment) { await addMoment(user!.id, { file, title: tr(m!.name), destId: m!.destinationId, caption: '', questId: m!.questId, missionId: m!.id, missionName: tr(m!.name), xp: r.awardedXp, source: 'mission' }); window.dispatchEvent(new Event('pik:momentschanged')) }
      setResult({ xp: r.awardedXp }); setStep(3)
    } finally { setBusy(false) }
  }
  const primary = 'btn3d flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-extrabold text-white disabled:opacity-50'

  return (
    <ShellPortal>
      <div role="dialog" aria-modal="true" aria-label={m ? tr(m.name) : t('play.title')} className="fixed inset-0 z-[90] flex flex-col bg-gradient-to-b from-[#04738D] to-[#05A2AA] text-white">
        <div className="flex items-center gap-2 px-4 pb-2 pt-6">
          <div className="flex min-w-0 flex-1 gap-1.5" aria-label={t('play.steps')}>{[0, 1, 2].map(dot)}</div>
          <button type="button" onClick={onClose} aria-label={t('play.close')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <p className="mx-4 rounded-full bg-sand px-3 py-1 text-center text-[11px] font-extrabold text-ink">{t('play.demoBanner')}</p>

        {!m ? <div className="flex flex-1 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" /></div> : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-4">
            {step === 0 && (
              <div className="anim-rise flex flex-1 flex-col">
                <CoverImage cover={m.cover} className="h-44 w-full rounded-3xl" />
                <p className="mt-3 text-xs font-bold text-sand">{m.destinationName}{m.areaLabel ? ` · ${m.areaLabel}` : ''}</p>
                <h2 className="text-2xl font-extrabold leading-tight">{tr(m.name)}</h2>
                <p className="mt-2 text-sm text-white/90">{tr(m.instructions)}</p>
                <p className="mt-2 rounded-2xl bg-white/15 p-3 text-xs"><b>{t('pages.requirements')}:</b> {tr(m.requirements)}</p>
                <p className="mt-3 inline-flex items-center gap-1 self-start rounded-full bg-gold px-3 py-1 text-sm font-extrabold text-ink"><Star className="h-4 w-4 fill-white" aria-hidden="true" />+{n(m.xp)} XP</p>
                <ol className="mt-3 space-y-1 text-xs text-white/90">{[t('play.s1'), t(`play.task.${mech}`), t('play.s3')].map((x, i) => <li key={i} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-extrabold">{i + 1}</span>{x}</li>)}</ol>
                <div className="mt-auto pt-5"><button type="button" onClick={begin} className={primary}>{t('play.begin')}</button></div>
              </div>
            )}

            {step === 1 && (
              <div className="anim-rise flex flex-1 flex-col items-center text-center">
                <h2 className="text-xl font-extrabold">{t('play.s1')}</h2>
                <p className="mt-1 text-sm text-white/90">{t('play.arriveSub', { place: m.destinationName })}</p>
                <div className="relative my-8 flex h-52 w-52 items-center justify-center">
                  {arrive === 'working' && <><span className="absolute inset-0 rounded-full bg-white/20 motion-safe:animate-ping" /><span className="absolute inset-6 rounded-full bg-white/20 motion-safe:animate-ping [animation-delay:400ms]" /></>}
                  <span className={`relative flex h-28 w-28 items-center justify-center rounded-full ${arrive === 'ok' ? 'anim-pop bg-emerald-400 text-white' : 'bg-white text-primary'} shadow-2xl`}>
                    {arrive === 'ok' ? <Check className="h-14 w-14" strokeWidth={3} aria-hidden="true" /> : arrive === 'working' ? <Crosshair className="h-14 w-14 motion-safe:animate-pulse" aria-hidden="true" /> : <MapPin className="h-14 w-14" aria-hidden="true" />}
                  </span>
                </div>
                <p role="status" className="min-h-6 text-sm font-extrabold">{arrive === 'working' ? t('play.locating') : arrive === 'ok' ? t('play.arrived', { place: m.destinationName }) : ''}</p>
                <p className="mt-1 text-[11px] text-white/80">{t('play.arriveNote')}</p>
                <div className="mt-auto w-full pt-5">
                  {arrive === 'ok' ? <button type="button" onClick={() => setStep(2)} className={primary}>{t('play.next')}</button>
                    : <button type="button" onClick={simArrive} disabled={arrive === 'working'} className={primary}>{arrive === 'working' ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t('play.locating')}</> : t('play.simArrive')}</button>}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="anim-rise flex flex-1 flex-col items-center text-center">
                <h2 className="text-xl font-extrabold">{t(`play.task.${mech}`)}</h2>
                {mech === 'scan' && <>
                  <p className="mt-1 text-sm text-white/90">{t('play.scanSub')}</p>
                  <div className="relative my-6 flex h-60 w-60 items-center justify-center overflow-hidden rounded-3xl border-4 border-white/70 bg-black/30">
                    <QrCode className={`h-28 w-28 ${task === 'ok' ? 'text-emerald-300' : 'text-white/60'}`} aria-hidden="true" />
                    {task === 'working' && <span className="scan-line" aria-hidden="true" />}
                    {task === 'ok' && <span className="anim-pop absolute inset-0 flex items-center justify-center bg-emerald-500/70"><Check className="h-20 w-20" strokeWidth={3} aria-hidden="true" /></span>}
                  </div>
                  <p role="status" className="min-h-6 text-sm font-extrabold">{task === 'working' ? t('play.scanning') : task === 'ok' ? t('play.scanned') : ''}</p>
                </>}
                {mech === 'photo' && <>
                  <p className="mt-1 text-sm text-white/90">{t('play.photoSub')}</p>
                  <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={t('moments.photo')} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setTask('idle'); setPct(0) }} />
                  <button type="button" onClick={() => input.current?.click()} disabled={task === 'working'} className="my-5 flex h-56 w-56 items-center justify-center overflow-hidden rounded-3xl border-4 border-dashed border-white/70 bg-black/20">
                    {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-sm font-bold"><Camera className="h-10 w-10" aria-hidden="true" />{t('moments.choose')}</span>}
                  </button>
                  {file && task !== 'idle' && <div className="w-full max-w-xs"><div className="h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} /></div><p role="status" className="mt-1 text-sm font-extrabold">{task === 'ok' ? t('play.photoOk') : t('play.photoChecking', { pct })}</p></div>}
                  {file && <label className="mt-3 flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={saveMoment} onChange={(e) => setSaveMoment(e.target.checked)} className="h-4 w-4" />{t('play.saveMoment')}</label>}
                </>}
                {mech === 'quiz' && <>
                  <p className="mt-1 text-sm text-white/90">{t('play.quizQ', { place: m.destinationName })}</p>
                  <ul className="my-5 grid w-full gap-2">
                    {PASSPORT_AREAS.map((a) => { const on = pick === a; const good = task === 'ok' && a === areaId; return (
                      <li key={a}><button type="button" onClick={() => task !== 'ok' && answer(a)} className={`min-h-12 w-full rounded-2xl text-sm font-extrabold transition ${good ? 'anim-pop bg-emerald-400 text-white' : on && wrong ? 'bg-red-400 text-white motion-safe:animate-pulse' : 'bg-white text-primary'}`}>{areaName(a)}</button></li>) })}
                  </ul>
                  <p role="status" className="min-h-6 text-sm font-extrabold">{wrong ? t('play.quizWrong') : task === 'ok' ? t('play.quizOk') : ''}</p>
                </>}
                <p className="mt-1 text-[11px] text-white/80">{t('play.taskNote')}</p>
                <div className="mt-auto w-full pt-5">
                  {task === 'ok' ? <button type="button" onClick={finish} disabled={busy} className={primary}>{busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}{t('play.finish')}</button>
                    : mech === 'scan' ? <button type="button" onClick={simScan} disabled={task === 'working'} className={primary}>{task === 'working' ? t('play.scanning') : t('play.simScan')}</button>
                    : mech === 'photo' ? <button type="button" onClick={simPhoto} disabled={!file || task === 'working'} className={primary}>{t('play.verify')}</button>
                    : null}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="anim-rise flex flex-1 flex-col items-center text-center">
                <span className="anim-pop mt-6 flex h-28 w-28 items-center justify-center rounded-full bg-gold text-ink shadow-2xl"><Star className="h-14 w-14 fill-white" aria-hidden="true" /></span>
                <h2 className="mt-4 text-2xl font-extrabold">{t('play.doneTitle')}</h2>
                <p className="text-sm text-white/90">{tr(m.name)}</p>
                <p className="mt-3 rounded-full bg-gold px-4 py-1.5 text-lg font-extrabold text-ink">{result && result.xp > 0 ? `+${n(result.xp)} XP` : t('pages.noReward')}</p>
                {m.destinationId && <p className="mt-2 text-xs text-white/90">{t('play.stampNote')}</p>}
                <div className="mt-auto w-full space-y-2 pt-6">
                  <button type="button" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('pik:story', { detail: m.id })) }} className="btn3d flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold text-sm font-extrabold text-ink"><Share2 className="h-4 w-4" aria-hidden="true" />{t('story.promptCta')}</button>
                  <button type="button" onClick={onClose} className={primary}>{t('play.back')}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ShellPortal>
  )
}
