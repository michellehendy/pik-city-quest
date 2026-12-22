# PIK City Quest – Prototype Overview

Gamified tourism web-app (PWA) for **PIK Tourism Board (PTB)**, Pantai Indah Kapuk, Jakarta.
Status: **clickable prototype** (demo mode, browser-stored data). Not production.

Prototype link (private): https://claude.ai/artifact/CGQ2gFDWEUEV52Nd7FXJb3

---

## 1. Tech stack

- React 19 + Vite + TypeScript, Tailwind v4 (design tokens in `src/index.css`)
- react-router-dom (MemoryRouter in the hosted build), i18next (EN default, ID), TanStack Query, lucide-react
- Demo auth (`VITE_AUTH_MODE=demo`): simulated Google sign-in, data in localStorage / IndexedDB
- Hosted build: `./scripts/build-artifact.sh` → `dist-artifact` (mobile-only 430px column)
- Supabase adapter and migrations are **drafted, not connected** (`supabase/migrations/0005_personal_gamification.sql` unapplied)

## 2. Screens

| Area | What it does |
|---|---|
| **Welcome / Login** | Start Your Adventure → interest pages; Log In → Home (fake Google sign-in) |
| **Onboarding** | Interest selection (4 categories), skip option, replayable from Home demo tools |
| **Home** | Hero, Daily Check-In, current quest, today's missions, quests, destinations/areas, leaderboard preview, sample-data note at bottom |
| **Quests** | "My Current Quest" dropdown (route, N/M missions, TauPIK tip, Continue), Today's Special Quest, compact quest list, filters, quest detail, admin quest editor (demo) |
| **Missions / Destinations / Areas** | Mission detail (start, complete demo, Share to Story, Add Moment), destination detail (visit + stamp status, Add Moment, website link), area pages |
| **Map – EXPLORE PIK** | Illustrated PTB map with pan/zoom, search, category + area filters, marker states (visited / mission available / unexplored), destination preview card, Your Next Discovery, Quest Trails, Choose Your Zone, Hidden Gems, Around You note |
| **Profile** | Header (photo/Sun logo, name, @username, level, XP, join date, Edit) and three groups: **My Collections** (Passport, Achievements, Moments), **My Account** (Edit Profile, Language, Notifications, Privacy, Security + Delete Account), **Support** (Help/FAQ, Contact, Terms, Privacy Policy, Logout) |
| **TauPIK** | Assistant entry point. Not a chatbot: it never fakes replies |
| **Admin (demo only)** | `/admin/quests`, `/admin/gamification` (stamps on/off, destination→area assignment, achievements editor, moment limits, map placement review) |

Bottom navigation: Home (PIKo mascot when active), Quests, Map, Profile (CSS 3D-style tiles as placeholders).

## 3. Gamification

- **One XP balance** (`Progress.xp`) with an audit ledger (quest, mission, daily check-in, admin, group rewards). Level curve in `levels.ts`.
- **Daily Check-In:** +5 XP once per WIB calendar day, atomic in the service, streak chips (1/3/7/14). After "Replay onboarding" a *demo preview* of the animation shows without touching real XP, streak or ledger.
- **Passport:** four area accordions (PIK1, Golf Island, Riverwalk Island, PIK2); stamps unlock **only** from verified mission completion; collected = colour + date, locked = grey; area-complete banner.
- **Achievements:** data-driven, one level-style grid (Bronze→Platinum tiers), "Recently unlocked" limited to Explorer achievements (not First Adventure); includes per-area "Explorer" achievements. Share card + unlock toast.
- **My PIK Moments:** private photo/video archive (IndexedDB), titles, captions, edit/delete, filters, sort. Five labelled **DEMO** moments show only when empty and are never stored or counted. "Share to Instagram Story" uses the phone share sheet with a placeholder Story template.

## 4. Key code locations

```
src/pages/            MapPage, ProfilePage, HomePage, QuestsPage, ContentPages, Admin*
src/features/gamification/  engine.ts (stamps, metrics, tiers), usePersonal.ts, share cards
src/features/profile/ Passport, Achievements, Moments, Account, Support, StoryShare
src/services/         homeService.ts (data contract + mock adapter), personal.ts, profile.ts, moments.ts, questStore.ts
src/mocks/            destinations/areas seed, mapPins.ts
src/i18n/             en.json, id.json
```

## 5. Data rules followed

- No fabricated live progress, rankings, rewards or chatbot replies
- No invented coordinates, routes, destination details or brand assets
- Destination photos are the supplied ones only (Dreamville Beach Club and Little Siam PIK2 have none)
- Website links go to https://piktourism.com; Terms/Privacy/Contact show "link pending from PTB"

## 6. Known limitations / pending

- **No real backend:** accounts, XP, moments and settings live in the browser; no cross-device sync, server-side validation or real account deletion
- **Map:** illustration only, no real GPS. Only 3 destinations are pinned (Land's End PIK2, Pantjoran PIK, Sunset Pier PIK) because the illustration's numbered markers have no legend. No "near me", distances or route lines until verified coordinates and routing data exist
- **Instagram:** share-sheet only; account linking needs a Meta app set up by PTB
- Stamp/badge artwork upload needs file storage (not connected)
- Story templates and 3D nav icons are placeholders pending official art
- Not started: Friends & Social Ranking, Group Challenges, Build-Your-Route, Curated Trails, Photo Hunt, Seasonal Map, Explorer Mode
- "Sunset Chaser" achievement needs a sunset tag on destinations
- Font/colour: kept Apple system font + brighter gradients; the briefs also mention Roboto and six brand colours (one-line switch if wanted)
- Quest/mission text is English-only; some mission places are not in the destination list; Batavia area differs between the zone list and the mission table; points are treated as XP; durations/difficulty/season months are assumptions pending PTB
- Desktop/tablet layout and real-phone sharing are untested

## 7. Next steps

1. Send the map number legend (or verified lat/lng) → place all 28 destinations
2. Connect Supabase (accounts, progress, moments storage) and apply migration 0005
3. Provide official Terms, Privacy and Support links, Story template and 3D nav icons
4. Phase 3: Friends/Social Ranking once real accounts exist
