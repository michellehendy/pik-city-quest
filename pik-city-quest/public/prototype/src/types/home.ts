import type { InterestId } from '../features/onboarding/interests'

export type Lang = 'id' | 'en'
/** Bilingual CMS text. Missing translations fall back to Indonesian (default language). */
export interface Bilingual { id: string; en: string }
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'
export type MissionStatus = 'available' | 'in_progress' | 'completed' | 'expired' | 'locked'
export type QuestType = 'special' | 'regular'
/** Per-user status. Never global: the same quest can be available for one user, ongoing for another and completed for a third. */
export type QuestStatus = 'available' | 'ongoing' | 'completed' | 'upcoming'
/** Global availability (schedule + publishing), independent of any user. */
export interface QuestAvailability { state: 'open' | 'upcoming' | 'ended'; startsOn: string | null; endsOn: string | null }
export interface QuestProgress { completed: number; total: number; xpEarned: number; pointsEarned: number; doneIds: string[]; currentMissionId: string | null; startedAt: number | null; completedAt: number | null; rewardPaid: boolean; runs: number }

/** Photo framing. src is relative to /public. */
export interface Cover { src: string; x: number; y: number; zoom: number }

/** Mission mechanics are proposals; each must be verified for its destination before launch. */
export type MissionKind = 'checkin' | 'photo' | 'quiz' | 'explore' | 'culinary' | 'multi' | 'activity' | 'collection' | 'event' | 'social'
export type QuestCategory = 'explore' | 'hidden_gems' | 'culinary' | 'lifestyle' | 'family' | 'pet_friendly' | 'culture' | 'adventure' | 'weekend_seasonal' | 'island_escape' | 'events'

export interface Area {
  id: string; name: string; description: Bilingual | null; cover: Cover | null
  destinationCount: number; questCount: number; missionCount: number
  /** Pseudo-area that holds destinations whose area is not yet verified. */
  unverified?: boolean
}
export interface Destination {
  id: string; name: string
  /** null = area not verified from supplied materials (see docs/destination-asset-map.md) */
  areaId: string | null; areaName: string | null
  description: Bilingual | null
  /** null = no verified photo supplied yet (UI shows a labelled placeholder, never an unrelated image) */
  cover: Cover | null
  category: InterestId | null; missionCount: number; questCount: number
  /** Exact page on piktourism.com (https://piktourism.com/destination/<custom_url>). null until verified. */
  websiteUrl: string | null
}
export interface Mission {
  id: string; number: string; questId: string; name: Bilingual; description: Bilingual
  /** matched PTB destination, or null when the location is not (yet) in the destination list */
  destinationId: string | null
  /** location text exactly as supplied in the mission table */
  destinationName: string; areaId: string | null; areaLabel: string; paid: boolean
  cover: Cover | null; kind: MissionKind; instructions: Bilingual; requirements: Bilingual; minutes: number
  xp: number; points: number; difficulty: Difficulty; interests: InterestId[]
  status: MissionStatus; lockedHint?: 'weekends' | 'season'
}
export interface Checkpoint {
  destinationId: string | null; destinationName: string; name: Bilingual; minutes: number; xp: number; missionId?: string
  number?: string; kind?: MissionKind; description?: Bilingual; requirements?: Bilingual; paid?: boolean
}
export interface Quest {
  id: string; slug: string; name: Bilingual; description: Bilingual; cover: Cover | null; difficulty: Difficulty
  category: QuestCategory; minutes: number; checkpoints: Checkpoint[]; xp: number; type: QuestType; interests: InterestId[]
  requirements: Bilingual; replayable: boolean; popularity: number
  /** verified areas only */
  areaIds: string[]; areaUnverified: boolean; destinationIds: string[]
  /** seasonal quests: label as supplied, and whether today (WIB) is inside the season (sample months, pending PTB) */
  seasonLabel: string | null; inSeason: boolean
  status?: 'available' | 'in_progress' | 'completed'
  /** Per-user status (see QuestStatus) and global availability. */
  userStatus: QuestStatus; availability: QuestAvailability; progress: QuestProgress | null
  startPoint: string; endPoint: string; sequential: boolean; requires: Record<string, string>
  featured: boolean; bonusXp: number; rewards: Bilingual | null; unlock: Bilingual; completion: Bilingual
  /** true when the user's onboarding interests match (never used to hide other quests) */
  recommended?: boolean
}
export interface ActiveQuest {
  quest: Quest; completed: number; nextCheckpoint: Checkpoint | null; xpEarned: number; remainingMinutes: number
}
export type CurrentQuestState =
  | { kind: 'active'; active: ActiveQuest }
  | { kind: 'none' }
  | { kind: 'all_done' }
export interface UserStats { xp: number; points: number }
export interface LeaderboardEntry { rank: number; userId: string; name: string; level: number; xp: number; avatarUrl: string | null; isMe: boolean }
export interface LeaderboardPreview { top: LeaderboardEntry[]; me: LeaderboardEntry }
export type Scenario = 'new' | 'progress' | 'complete'
