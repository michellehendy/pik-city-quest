import { Camera, Check, FerrisWheel, MapPin, Trophy } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BRAND } from '../../brand/assets'
import { INTEREST_IDS, INTEREST_STYLE } from './interests'

const asset = (f: string) => `${import.meta.env.BASE_URL}${f}`

/** Screen 1: PIK landmark photo with the four zones as chips. */
export function ZonesVisual() {
  const { t } = useTranslation()
  return (
    <div className="relative h-full max-h-80 w-full max-w-sm overflow-hidden rounded-3xl shadow-xl ring-4 ring-white/80">
      <img src={asset('bg-sunset.webp')} alt={t('onboarding.s1.imageAlt')} width={800} height={1422}
        decoding="async" className="h-full w-full object-cover [object-position:50%_88%]" />
      <ul className="absolute inset-x-3 top-3 grid grid-cols-2 gap-2">
        {INTEREST_IDS.map((id) => {
          const { Icon, tile } = INTEREST_STYLE[id]
          return (
            <li key={id} className="flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1.5 text-[11px] font-bold leading-tight text-ink shadow-sm backdrop-blur">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tile}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
              {t(`onboarding.interests.${id}.title`)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Screen 2: example missions as floating cards (illustration, not real quest data). */
export function MissionsVisual() {
  const { t } = useTranslation()
  const tiles = [
    { key: 'm1', Icon: Camera, tone: 'bg-rose-100 text-rose-800', tilt: '-rotate-3', done: true },
    { key: 'm2', Icon: MapPin, tone: 'bg-emerald-100 text-emerald-800', tilt: 'rotate-2' },
    { key: 'm3', Icon: FerrisWheel, tone: 'bg-sand/60 text-ink', tilt: 'rotate-2' },
    { key: 'm4', Icon: Trophy, tone: 'bg-aqua/30 text-primary', tilt: '-rotate-2' },
  ]
  return (
    <ul className="grid w-full max-w-xs grid-cols-2 gap-x-4 gap-y-3">
      {tiles.map(({ key, Icon, tone, tilt, done }) => (
        <li key={key} className={`relative flex flex-col items-center gap-1.5 rounded-2xl bg-white/90 p-3 text-center shadow-lg ring-1 ring-white/70 backdrop-blur ${tilt}`}>
          <span className={`flex h-11 w-11 items-center justify-center rounded-full ${tone}`}><Icon className="h-6 w-6" aria-hidden="true" /></span>
          <span className="text-sm font-bold leading-tight text-ink">{t(`onboarding.s2.${key}`)}</span>
          {done && <span aria-hidden="true" className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow"><Check className="h-4 w-4" /></span>}
        </li>
      ))}
    </ul>
  )
}

/** Screen 3: the official TauPIK mascot, unmodified (resized only). */
export function TaupikVisual() {
  const { t } = useTranslation()
  return (
    <div className="flex h-full w-full items-end justify-center">
      <div className="anim-float aspect-square w-full max-w-[18rem]" style={{ aspectRatio: '385 / 382' }}>
        <img src={BRAND.taupik} alt={t('onboarding.s3.mascotAlt')} width={385} height={382} decoding="async"
          className="h-full w-full object-contain drop-shadow-xl" />
      </div>
    </div>
  )
}
