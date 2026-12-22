import { Camera, Check, Share2, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/BottomSheet'
import { useAuth } from '../auth/AuthProvider'
import { renderStory, STORY_TEMPLATES, type StoryTemplate } from '../gamification/storyCard'
import { shareOrDownload } from '../gamification/shareCard'
import { useRefreshPersonal } from '../gamification/usePersonal'
import { useLocalized } from '../home/ui'
import { ACCEPT, MAX_VIDEO_SEC, addMoment, type MomentError } from '../../services/moments'
import { gamiCfg } from '../../services/personal'
import { wibParts } from '../../lib/wib'

export interface StoryMission { id: string; questId?: string; name: string; destId: string | null; place: string; xp: number }

/** "Share your achievement": choose a photo/video, pick a (placeholder) Story template, share, and the moment lands in My PIK Moments. */
export function StoryShareSheet({ mission, onClose }: { mission: StoryMission | null; onClose: () => void }) {
  const { t } = useTranslation(); const { lang } = useLocalized(); const { user } = useAuth(); const refresh = useRefreshPersonal()
  const [file, setFile] = useState<File | null>(null)
  const [tpl, setTpl] = useState<StoryTemplate>('ocean')
  const [story, setStory] = useState<Blob | null>(null); const [url, setUrl] = useState<string | null>(null)
  const [saved, setSaved] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<MomentError | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const isVideo = !!file && file.type.startsWith('video/')
  const date = new Date(`${wibParts().date}T00:00:00`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const first = (user?.name ?? '').split(/\s+/)[0]

  useEffect(() => { if (mission) { setFile(null); setSaved(false); setMsg(null); setErr(null); setTpl('ocean') } }, [mission])
  // live preview of the template (photos and no-photo cards)
  useEffect(() => {
    if (!mission || isVideo) { setStory(null); return }
    let off = false
    renderStory({ template: tpl, photo: file, title: mission.name, place: mission.place, xp: mission.xp, date, name: first, labels: { complete: t('story.complete'), brand: 'PIK City Quest', footer: t('story.footer') } })
      .then((b) => { if (!off) setStory(b) }).catch(() => { if (!off) setStory(null) })
    return () => { off = true }
  }, [mission, tpl, file, isVideo, date, first, t])
  useEffect(() => {
    const src = isVideo && file ? file : story
    if (!src) { setUrl(null); return }
    const u = URL.createObjectURL(src); setUrl(u); return () => URL.revokeObjectURL(u)
  }, [story, file, isVideo])

  if (!mission) return null
  const save = async (): Promise<boolean> => {
    if (saved) return true
    const media = file ?? story; if (!media) return false
    const r = await addMoment(user!.id, { file: media, story: isVideo ? undefined : story ?? undefined, destId: mission.destId, caption: '', questId: mission.questId, missionId: mission.id, missionName: mission.name, xp: mission.xp, source: 'mission' })
    if (!r.ok) { setErr(r.error); return false }
    setSaved(true); refresh(); return true
  }
  const share = async () => {
    setBusy(true); setMsg(null); setErr(null)
    try {
      if (!(await save())) return
      const blob = isVideo ? file! : story!
      const r = await shareOrDownload(blob, isVideo ? `pik-story.${file!.type.includes('webm') ? 'webm' : 'mp4'}` : 'pik-story.jpg')
      setMsg(r === 'downloaded' ? t('story.downloaded') : r === 'shared' ? t('story.shared') : t('story.savedOnly'))
    } finally { setBusy(false) }
  }
  const only = async () => { setBusy(true); setMsg(null); setErr(null); try { if (await save()) setMsg(t('story.savedOnly')) } finally { setBusy(false) } }
  return (
    <BottomSheet open onClose={onClose} title={t('story.title')}
      footer={
        <div className="space-y-2">
          <button type="button" onClick={share} disabled={busy || (!isVideo && !story)} className="btn3d flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F2DC97] to-[#FCBD1E] text-sm font-extrabold text-ink disabled:opacity-60"><Share2 className="h-5 w-5" aria-hidden="true" />{t('story.share')}</button>
          <div className="flex gap-2">
            <button type="button" onClick={only} disabled={busy || saved} className="min-h-11 flex-1 rounded-full bg-white text-sm font-extrabold text-primary ring-1 ring-line disabled:opacity-60">{saved ? <><Check className="mr-1 inline h-4 w-4" aria-hidden="true" />{t('story.inMoments')}</> : t('story.saveOnly')}</button>
            <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-sm font-bold text-ink-muted">{t('story.later')}</button>
          </div>
        </div>
      }>
      <div className="space-y-3">
        <p className="text-sm text-ink-muted">{t('story.sub')}</p>
        <input ref={ref} type="file" accept={ACCEPT} className="sr-only" aria-label={t('story.pick')} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSaved(false); setErr(null) }} />
        <div className="flex gap-2">
          <button type="button" onClick={() => ref.current?.click()} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-sm font-extrabold text-white"><Camera className="h-4 w-4" aria-hidden="true" /><Video className="h-4 w-4" aria-hidden="true" />{file ? t('story.change') : t('story.pick')}</button>
        </div>
        {!isVideo && (
          <div className="flex gap-2" role="group" aria-label={t('story.templates')}>
            {STORY_TEMPLATES.map((k) => <button key={k} type="button" aria-pressed={tpl === k} onClick={() => { setTpl(k); setSaved(false) }} className={`min-h-10 flex-1 rounded-full px-3 text-xs font-extrabold ${tpl === k ? 'bg-primary text-white shadow' : 'bg-white text-primary ring-1 ring-line'}`}>{t(`story.tpl.${k}`)}</button>)}
          </div>
        )}
        <div className="mx-auto flex aspect-[9/16] max-h-[46vh] items-center justify-center overflow-hidden rounded-2xl bg-ink/90 shadow-lg">
          {url ? (isVideo ? <video src={url} controls playsInline className="h-full w-full object-contain" /> : <img src={url} alt={t('story.previewAlt')} className="h-full w-full object-contain" />) : <span className="text-xs font-bold text-white/70">{t('common.loading')}</span>}
        </div>
        <p className="text-[11px] text-ink-muted">{isVideo ? t('story.videoNote', { sec: MAX_VIDEO_SEC }) : t('story.placeholderNote')}</p>
        <p className="text-[11px] text-ink-muted">{t('story.howItWorks')}</p>
        <a href="instagram://story-camera" className="inline-block text-xs font-bold text-primary underline-offset-4 hover:underline">{t('story.openIg')}</a>
        {msg && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900"><Share2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />{msg}</p>}
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-800">{t(`moments.err.${err}`, { mb: file?.type.startsWith('video/') ? gamiCfg.get().videoMaxMb : gamiCfg.get().momentMaxMb, max: 120, sec: MAX_VIDEO_SEC })}</p>}
      </div>
    </BottomSheet>
  )
}
