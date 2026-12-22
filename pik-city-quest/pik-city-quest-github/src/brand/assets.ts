/**
 * Central brand asset registry. Every component imports from here; nothing else
 * should hard-code an image path. Replacing a file in /public/brand (same name)
 * updates the whole app.
 */
const u = (f: string) => `${import.meta.env.BASE_URL}${f}`

export const BRAND = {
  /** Official TauPIK mascot (unmodified, transparent PNG). */
  taupik: u('brand/taupik.png'),
  /** Secondary brand logo (sun). Default profile picture when a user has no photo. */
  /** PIKo mascot (Home nav icon). */
  piko: u('brand/piko.webp'),
  sunLogo: u('brand/sun-logo.webp'),
} as const

/** Reusable background / photo library (relative to /public, used by CoverImage). */
export const BG = {
  alohaStatue: 'brand/bg/aloha-statue.webp',
  lighthouseSunset: 'brand/bg/lighthouse-sunset.webp',
  sunsetPier: 'brand/bg/sunset-pier.webp',
  pantjoranGate: 'brand/bg/pantjoran-gate.webp',
  jettySunset: 'brand/bg/jetty-sunset.webp',
  fountainNight: 'brand/bg/fountain-night.webp',
} as const
export const bgUrl = (k: keyof typeof BG) => u(BG[k])

export type NavKey = 'home' | 'quests' | 'map' | 'profile'
/**
 * Main-navigation PNG icons. NONE were supplied yet, so every entry is empty and the
 * nav shows a neutral placeholder glyph. To finish: drop a transparent PNG per item
 * into /public/brand/nav/ and set the path here, e.g. home: u('brand/nav/home.png').
 */
export const NAV_ICONS: Record<NavKey, string | null> = { home: null, quests: null, map: null, profile: null }
