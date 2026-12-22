import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Renders the official mascot from /mascot.png, unmodified.
 * The box is square and the image is object-contain, so the layout never
 * shifts whatever the file's proportions. If the file is absent, a neutral
 * hand-off placeholder is shown (it is not a mascot design).
 */
export function Mascot() {
  const { t } = useTranslation()
  const [missing, setMissing] = useState(false)
  return (
    <div className="anim-enter">
      <div className="anim-float aspect-square w-[var(--mascot-size)]">
        {missing ? (
          <div role="img" aria-label={t('welcome.mascotAlt')}
            className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-line bg-surface-raised p-6 text-center text-sm text-ink-muted">
            {t('welcome.mascotMissing')}
          </div>
        ) : (
          <picture>
            <source srcSet={`${import.meta.env.BASE_URL}mascot.webp`} type="image/webp" />
            <img src={`${import.meta.env.BASE_URL}mascot.png`} alt={t('welcome.mascotAlt')} width={672} height={702}
              fetchPriority="high" decoding="async" onError={() => setMissing(true)}
              className="h-full w-full object-contain drop-shadow-xl" />
          </picture>
        )}
      </div>
    </div>
  )
}
