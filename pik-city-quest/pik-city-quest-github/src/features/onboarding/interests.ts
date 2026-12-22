import { Landmark, Trees, Utensils, Waves, type LucideIcon } from 'lucide-react'

export const INTEREST_IDS = ['green_lifestyle', 'culture_spiritual', 'culinary_photo', 'entertainment_beaches'] as const
export type InterestId = (typeof INTEREST_IDS)[number]

/** Decorative tiles built from the brand palette. */
export const INTEREST_STYLE: Record<InterestId, { Icon: LucideIcon; tile: string }> = {
  green_lifestyle: { Icon: Trees, tile: 'bg-aqua/30 text-primary' },
  culture_spiritual: { Icon: Landmark, tile: 'bg-sand/70 text-ink' },
  culinary_photo: { Icon: Utensils, tile: 'bg-gold/30 text-ink' },
  entertainment_beaches: { Icon: Waves, tile: 'bg-secondary/20 text-primary' },
}
export const isInterest = (v: unknown): v is InterestId => INTEREST_IDS.includes(v as InterestId)
