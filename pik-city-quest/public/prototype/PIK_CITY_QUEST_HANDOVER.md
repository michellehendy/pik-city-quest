# PIK City Quest – Technical Handover & Prompt Archive

Gamified tourism web app for **PIK Tourism Board (PTB)**, Pantai Indah Kapuk, Jakarta.
Document date: 19 Dec 2026 · Status: **working prototype (demo mode)** · Audience: IT / engineering team taking the project forward.

> **Read this first.** Everything in the prototype runs in the browser. There is **no live backend**: accounts, XP, stamps, achievements, moments and settings are stored in the visitor's browser (localStorage / IndexedDB). Google sign-in is **simulated**. A draft Supabase schema exists but is **not applied**. Sections 9 and 10 list exactly what is real and what is not.

---

## 1. What the product is

PIK City Quest turns exploring PIK into a game: users pick interests, follow **quests** made of **missions** at real destinations, earn **XP**, collect **Passport stamps**, unlock **achievements**, keep private **Moments**, and discover places on an illustrated **map**. Languages: English (default) and Indonesian. Mascots: **PIKo** (seagull, brand) and **TauPIK** (assistant).

| Item | Value |
|---|---|
| Prototype (private, owner-only) | https://claude.ai/artifact/CGQ2gFDWEUEV52Nd7FXJb3 |
| Website links in the app | all go to https://piktourism.com (instruction from the product owner) |
| Source folder | `pik-city-quest/` (React + Vite + TypeScript). Not a git repository at the time of writing – **initialise git before the team starts work.** |
| Existing docs in repo | `docs/home-data-requirements.md`, `docs/destination-asset-map.md`, `PIK_CITY_QUEST_OVERVIEW.md` (older summary), `supabase/migrations/0001…0005` |

---

## 2. Quick start

```bash
cd pik-city-quest
npm install
npm run dev            # local dev server
npm run typecheck      # tsc --noEmit (must stay clean)
npm run build          # typecheck + production build
```

Environment variables (Vite):

| Variable | Meaning |
|---|---|
| `VITE_AUTH_MODE=demo` | Simulated Google sign-in + browser-stored data. **Never enable in production.** Without it the app expects Supabase (`src/lib/supabase.ts`). |
| `VITE_ROUTER=memory` | Use an in-memory router (needed for the sandboxed preview host). Default is the browser router. |
| `VITE_MOBILE_ONLY=1` | Render a 430 px phone-width column on every screen size. |
| `ARTIFACT=1` | Hosted-preview build flag (set by the script below). |

**Hosted preview build** (what the shared prototype link serves):

```bash
./scripts/build-artifact.sh      # outputs dist-artifact/
```
The script sets `ARTIFACT=1 VITE_AUTH_MODE=demo VITE_ROUTER=memory VITE_MOBILE_ONLY=1`, and appends a temporary Tailwind `@theme { --breakpoint-*: 99999px }` so `md:`/`lg:` classes never apply (keeps the phone layout on desktop). Because of the memory router, a browser reload returns to the start page; demo data persists in localStorage.

---

## 3. Tech stack

React 19 · Vite 8 · TypeScript · Tailwind CSS v4 (`@theme` tokens in `src/index.css`) · react-router-dom 7 · @tanstack/react-query 5 · i18next / react-i18next · lucide-react (icons) · @supabase/supabase-js (real mode, not connected). Testing so far: `tsc --noEmit` plus manual/Playwright smoke tests (no automated test suite in the repo yet).

---

## 4. Project structure

```
src/
  App.tsx                      routes (lazy-loaded pages)
  index.css                    Tailwind v4 theme tokens, animations (anim-*, btn3d), font weights
  brand/assets.ts              BRAND image paths, NAV_ICONS (all null = lucide fallbacks)
  components/                  AppShell (430px column), BottomSheet, ShellPortal, LanguageSwitcher
  features/
    auth/AuthProvider.tsx      demo + Supabase auth, profile overlay, delete account
    onboarding/                interests list + onboarding flow
    home/                      Home sections, shared UI (CoverImage, ProgressBar, QueryBoundary, useLocalized), DailyCheckIn
    quests/                    QuestRow, FilterPanel, RouteMap, quest components
    gamification/              engine.ts (stamps, achievements, tiers), levels.ts, usePersonal.ts, shareCard.ts, storyCard.ts
    profile/                   Passport, Achievements, Moments, StoryShare, Account (settings), Support, demoMoments
    shell/                     AppLayout (header, toasts, global sheets), BottomNav
    taupik/                    TauPIK sheet (no fake replies – see §11)
  mocks/                       home.ts (destinations/areas seed), mapPins.ts, quest seed data
  pages/                       Welcome, Onboarding, Home, Quests, QuestDetail, Map, Profile, AdminQuests, AdminGamification, ContentPages (mission/destination/area)
  services/                    homeService.ts (data contract + MockAdapter), questStore.ts, personal.ts, moments.ts, profile.ts, chatService.ts
  i18n/                        en.json, id.json
supabase/migrations/           0001_profiles … 0005_personal_gamification (draft, not applied)
public/                        brand/, destinations/ (28 photos), maps/pik-map.webp, mascot files
scripts/build-artifact.sh
```

---

## 5. Architecture

### 5.1 Service layer
Screens never read storage directly. They call **`homeService`** (`src/services/homeService.ts`), which has two adapters behind one interface (`HomeService`):
- **MockAdapter** – sample content + per-account progress in localStorage (`pikx_progress_v1_<userId>`).
- **NotConnectedAdapter** – throws `NotConnectedError`; UIs show a "not connected" state. A **SupabaseAdapter must implement the same interface** (see `docs/home-data-requirements.md`).

Business rules (quest order, dependencies, availability windows, one-time rewards, daily check-in) are enforced **inside the service**, not in UI button states.

### 5.2 Single XP balance + audit ledger
`Progress.xp` is the only XP balance. Every change is also written to `Progress.ledger` as `LedgerTx { id, type, sourceId, xp, ts, relatedId }`, with types `quest_completion | mission_completion | daily_checkin | admin_reward | group_challenge_reward`. Do not add a second XP/points system.

### 5.3 Verified visits drive stamps and achievements
`Progress.visits` maps `destinationId → first verified visit`, created **only** when a mission located at that destination is completed (existing accounts are back-filled silently in `migrate()`). The Passport, achievements, map markers and area progress all derive from this one record via `homeService.snapshot(userId)`. Nothing unlocks from clicking a pin or a button.

### 5.4 Achievements engine
Data-driven (`DEFAULT_ACHIEVEMENTS`, 26 definitions, admin-editable): fields `id, category, title/desc (EN+ID), icon, metric, threshold, param?, active, shareable`. Metrics: `destinations, areas, areas_complete, area_complete (param = area id; threshold = all stamps in that area), passport_pct, quests, special_quests, weekend_quests, missions, checkins, streak, category_visits (param = interest id)`. Achievements with the same metric+param form a **track** with tiers (Bronze → Platinum). `evaluate()` records first-unlock dates and runs **silently on the first pass** for existing accounts. Unlock events fire a `pik:unlock` window event (toast).

### 5.5 Passport stamps
Only the four PIK areas carry stamps: `pik1`, `golf-island`, `riverwalk-island`, `pik2` (`PASSPORT_AREAS`). Admin can override a destination's area (`areaOverride`) and enable/disable stamps. Destinations with no verified area cannot be stamped until assigned.

### 5.6 Cross-component events (window CustomEvents)
`pik:xp` (number or `{xp, demo}` → XP toast), `pik:unlock`, `pik:missiondone`, `pik:story` (open Story share for a mission id), `pik:addmoment` (`{dest?}` → global add-moment sheet), `pik:momentschanged`.

### 5.7 Auth & profile
`AuthProvider` exposes `user, status ('new'|'existing'), interests, signInWithGoogle(intent 'start'|'login'), completeOnboarding, signOut, resetDemo, replayOnboarding, profile, updateProfile, deleteAccount`.
- **Start Your Adventure** → interest/onboarding pages. **Log In** → Home (demo mode applies the intent; real mode follows the saved profile).
- The saved profile (`src/services/profile.ts`, key `pikx_profile_v1_<uid>`) overrides display name / photo everywhere (greeting, header badge, profile).
- Demo account keys: `pikx_demo_account_v2`, `pikx_demo_session_v2`.

### 5.8 i18n
`i18next`, default `en`, persisted at `pikx_lang`. Every user-facing string lives in `src/i18n/en.json` + `id.json` (namespaces: app, nav, home, q, pages, checkin, profile, passport, trophy, moments, gadmin, story, acct, support, map, …). Bilingual content records use `{ en, id }` and `useLocalized().tr()`. Mission/quest body text is currently **English only** (from the supplied table).

### 5.9 Layout shell
`AppShell` renders a 430 px column (`container-type:size`, `overflow-clip`) so fixed children position relative to the shell. Overlays (`BottomSheet`, viewers) render through `ShellPortal` into `[data-shell]`. Header: round initial/photo badge → /profile, title → /home, language dropdown, logout icon. Bottom nav: Home, Quests, Map, (TauPIK floating button), Profile; the active tab shows PIKo (Home) or a CSS 3D-style tile (others – placeholder for real 3D art).

---

## 6. Pages and features

Routes are in `src/App.tsx`. Each entry lists the requirement prompt in **Appendix A** that defined it.

| Route | Page | Prompt (App. A) |
|---|---|---|
| `/` | Welcome / Login | A2 |
| `/onboarding` | Interest selection | A3 |
| `/home` | Home dashboard | A4 (+ A5 branding, A6 content, B follow-ups) |
| `/quests`, `/quests/:slug` | Quest discovery + detail | A8 |
| `/missions`, `/missions/:id` | Missions list/detail | A6, A7 |
| `/destinations`, `/destinations/:id`, `/areas/:id` | Destination & area pages | A6, A7, A10 |
| `/map` | PIK Adventure Map | A7, A10 |
| `/profile?tab=…` | Profile: My Collections / My Account / Support | A9 |
| `/admin/quests`, `/admin/quests/:id` | Quest admin | A8 |
| `/admin/gamification` | Passport/achievement/moment admin (demo-only) | A9 |
| `/leaderboard` | Placeholder | A4 |

### 6.1 Welcome / Login (`WelcomePage`)
Branded landing with PIKo, background photo, language switcher, two entry points (Start Your Adventure / Log In) and the **simulated Google sign-in** (900 ms loading state; first sign-in creates the demo account, later ones find it). Errors are typed (`cancelled | failed | network | profile | notConfigured`).

### 6.2 Onboarding (`OnboardingPage`)
Interest selection (4 interests: `green_lifestyle`, `culture_spiritual`, `culinary_photo`, `entertainment_beaches`), language choice, skip option, draft saved to `pikx_onb_draft`. Saved interests personalise Home, Quests, Map recommendations. Demo tools on Home can replay onboarding.

### 6.3 Home (`HomePage`)
Greeting, hero/current-quest card, **Daily Check-In** (+5 XP, once per WIB calendar day, streak chips 1/3/7/14, enforced in `homeService.checkIn` as an atomic read-modify-write), stats (XP/points/level), today's missions rail, "Destinations for you" and "Popular quests" rails (compact swipeable rails with `DragRail`), Explore PIK area cards, leaderboard preview (sample), "View All …" CTAs (Title Case), demo tools and a "Sample data" banner at the very bottom. After **Replay onboarding**, the Check-In shows a *Demo preview* state to re-demonstrate the +5 XP animation **without** touching real XP, streak or ledger (`pikx_checkin_demo_<uid>`).

### 6.4 Quests (`QuestsPage`, `QuestDetailPage`)
Slim header; **My Current Quest** dropdown (route map of the ongoing quest, "N/M Missions Finished", TauPIK tip derived from the next mission's destination, Continue); **Today's Special Quest** strip (daily-rotated open special quest); filterable compact `QuestRow` list (status ≠ availability, one quest → many missions); upcoming quests are not listed. Quest records come from `questStore.ts` (20 quests / 124 missions). Admin: `/admin/quests` (create/edit, preview drafts).

### 6.5 Map (`MapPage`) – "EXPLORE PIK"
Illustrated map (`public/maps/pik-map.webp`, 2000×1415, supplied by PTB) with pan/zoom/pinch. Marker states: **Visited** (gold check), **Mission available** (pulsing target), **Unexplored**. Search + category + area filters (combinable, Reset, active-filter line, auto-frame). Preview card (photo, area, category, description, visit/stamp status, missions, CTA). Sections: **Your Next Discovery**, **Quest Trails** (active quest checkpoints, "show checkpoints on map", Continue), **Choose Your Zone** (progress from Passport data), **Hidden Gems** (themes from existing categories), **Around You** (explains that distances need verified GPS). **Only three destinations are pinned** (Land's End PIK2, Pantjoran PIK, Sunset Pier PIK – landmark-matched). The illustration's own numbered markers have no legend, so no other pin is placed. Pins live in `src/mocks/mapPins.ts` (image pixel coordinates). The Admin page lists destinations lacking a verified map position.

### 6.6 Profile (`ProfilePage`)
Header: photo (or Sun logo), name, @username, email, level, XP, join date, Edit. Three groups (segmented control) – **My Collections** (Passport · Achievements · Moments), **My Account**, **Support**. `?tab=passport|achievements|moments|account|support` (`trophies` still accepted).

- **Passport** – overview (visited, stamps, progress %, areas) + four accordions (PIK1, Golf Island, Riverwalk Island, PIK2): "N/M Stamps Collected", %, grid of round "ink stamps" (collected = colour + date + detail sheet; locked = faded grey), "<Area> Explorer – Area Completed!" banner.
- **Achievements** – compact two-column level cards (hexagon medal, Lv badge, progress to next tier, tier pips), overview (unlocked / available / %), "Recently unlocked" limited to Explorer achievements (excluding First Adventure), detail sheet with all tiers, share card (canvas PNG; Web Share or download).
- **Moments** – "MY PIK MOMENTS": private photo/video archive (IndexedDB, 9:16 grid by month, viewer, edit title/caption/destination, delete, filter by area/destination, sort). Mission-completion prompt → **Share to Instagram Story** (1080×1920 canvas template via `storyCard.ts`, two *placeholder* templates; Web Share API or download; auto-saved to Moments). Five clearly-labelled **DEMO** moments appear only when the user has none (not stored, not counted). Add from Moments, a destination page or a completed mission (`pik:addmoment`). *Instagram account linking is not connected* (needs a Meta app).
- **My Account** – Edit Profile (photo, display name, username with local uniqueness, bio, read-only email), Language, Notifications (only "achievement unlocks" is wired; others "Coming soon"), Privacy (saved preferences; effective once friends/leaderboards exist), Security (provider, Google account link in real mode, **Delete Account** with type-DELETE confirmation; demo deletes local data only).
- **Support** – FAQ (factual app rules), Contact, Terms, Privacy Policy (**"link pending from PTB"** – no URLs were supplied), Logout.

### 6.7 TauPIK
Assistant sheet. **No simulated replies**: with no chat backend it shows an honest state (`chatService.ts` is the integration point).

### 6.8 Admin
- `/admin/quests` – quest CRUD/preview (demo-only).
- `/admin/gamification` – stamp enable/disable + destination→area assignment, achievement CRUD (metrics, thresholds, category, icon, active, shareable), moment size limits, map-placement review. **Artwork upload is not available (no file storage).** Both admin pages are blocked unless `VITE_AUTH_MODE=demo`; real role-based admin is not built.

---

## 7. Data model & storage keys (prototype)

| Key / store | Content |
|---|---|
| `pikx_progress_v1_<uid>` | Progress: xp, points, active quest, completedQuests, history, missions, visits, ledger, checkins |
| `pikx_personal_v1_<uid>` | Unlock bookkeeping (`init`, `unlocked{id→ts}`, `stampsSeen`) |
| `pikx_gami_cfg_v1` | Admin config: `stampsOff`, `areaOverride`, `achievements|null`, `momentMaxMb` (5), `videoMaxMb` (30) |
| `pikx_profile_v1_<uid>` | displayName, username, bio, photo (256 px data URL), joinedAt, notif prefs, privacy prefs |
| `pikx_usernames_v1` | local username → uid index |
| `pikx_checkin_demo_<uid>` | `'fresh'|'done'` – demo preview flag |
| `pikx_demo_account_v2` / `pikx_demo_session_v2` | demo account / session |
| `pikx_lang` | language |
| IndexedDB `pikx_moments` (store `moments`) | `Moment {id,userId,kind,media(Blob),story?,poster?,durationSec?,title?,destId,caption,visitDate,createdAt,questId?,missionId?,missionName?,xp?,source,shared:false}`; max 120 moments; photos ≤5 MB (JPG/PNG/WebP, re-encoded ≤1280 px, EXIF dropped); video ≤30 MB / 30 s (MP4/MOV/WebM); memory fallback when IndexedDB is unavailable |

Seed data: 28 destinations and 4 areas (`src/mocks/home.ts`, photos in `public/destinations/`), 20 quests / 124 missions (`questStore.ts`). Destination → area/category assignments, durations, difficulty and season months are **assumptions pending PTB**.

---

## 8. Design system

- **Font:** Apple system stack (San Francisco) – requested by the product owner. Later briefs mention *Roboto*; the existing font was kept and the conflict flagged (switching = add `@fontsource/roboto` 400/500/700 and update the font token).
- **Weights** lightened via `@theme`: medium 500, semibold 500, bold 600, extrabold 600, black 700; `strong,b` 600.
- **Colours:** bright tokens + gradients (`primary`, `secondary`, `aqua`, `gold`, `lemon`, `sand`, `surface`, `ink`, `ink-muted`, `line`). Brief palette: #04738D, #05A2AA, #4CC3CA, #F2DC97, #F7EF76, #FCBD1E. Do not invent other official brand colours.
- **Motion:** Duolingo/Pokémon-GO-style animations (`anim-pop`, `anim-rise`, `anim-float`, `anim-ring`, `btn3d`, confetti on XP toast), disabled for reduced-motion users.
- **Layout:** phone-width column; swipeable rails (`DragRail`); compact cards; light shadows on boxes; bottom sheets for secondary flows.
- Accessibility basics: labelled controls, `aria-pressed/expanded`, 44 px touch targets, live regions for status.

---

## 9. What is real vs simulated

| Area | State |
|---|---|
| Google sign-in | **Simulated** (demo mode) |
| Accounts / XP / stamps / achievements / moments / settings | **Browser-only**; no cross-device sync; clearing site data erases them |
| Username uniqueness | local only |
| Delete account | local data only; real deletion not connected |
| Instagram | Story sharing via Web Share / download only; **no account link, no auto-post** |
| Notifications | in-app achievement toast only; push/email not built |
| Friends, leaderboard, group challenges | **not built** (leaderboard on Home is sample data) |
| Map | illustrated, **not GPS**; 3 pins; no routes, no "near me" |
| Admin | demo-only, browser-stored; no roles, no artwork upload |
| TauPIK chat | no backend; no fake replies |
| Legal / support links | pending from PTB |

---

## 10. Backend readiness

`supabase/migrations/0001–0004` cover profiles, onboarding, content, quest admin. `0005_personal_gamification.sql` is a **draft, not applied**: visits, ledger, check-ins, achievements, moments, profile settings. To go live:
1. Apply migrations; add RLS (owner-only for moments/profile; server-side rules for XP/visit writes).
2. Implement `SupabaseAdapter` for `HomeService` (same interface) and move the **daily check-in, mission completion, XP, stamp and achievement evaluation to server-side functions** – the client must never be the authority.
3. Private storage bucket for moments (signed URLs) and a public bucket for stamp/badge/destination artwork + admin upload UI.
4. Real route/role-based admin (replace the `DEMO_AUTH` gate).
5. Server-side username uniqueness; account-deletion job per PTB retention policy.
6. Instagram: register a Meta app (Stories sharing / Graph API as applicable), then add account linking.
7. Verified destination **latitude/longitude** (per destination), a real map source and a routing source → enables real map, "near me", distances and quest routes. Add a destination "sunset" (or similar) tag to enable the Sunset Chaser achievement.

---

## 11. Rules the product owner set (carry these forward)

- Do **not** fabricate live user progress, rankings, mission availability or rewards; demo content must be labelled and kept apart from real data.
- No fake/simulated chatbot replies.
- Do not invent official PTB brand colours/fonts beyond those supplied; flag unknowns as *Pending PTB Confirmation* / *AI Recommendation*.
- Do not invent geographic positions, routes or distances; no arbitrary lines between destinations; flag destinations without verified coordinates.
- Do not hard-code sample quests/routes/rewards in logic – the app reads dynamic records.
- One image per destination; never reuse an image for a different destination; flag items with no photo (Dreamville Beach Club, Little Siam PIK2) instead of substituting.
- Website links → https://piktourism.com only; do not invent Terms/Privacy/Support URLs.
- Reuse the existing auth, XP, quest and Passport systems; do not duplicate them.
- Keep the shared prototype link updated automatically after each requested page (single link).

## 12. Open items / backlog

1. **Map legend** – PTB to supply number→destination for the illustration (or verified coordinates) so all 28 destinations can be pinned. Phase-2 map ideas not built: Build Your Own Route, Curated Trails, Photo Hunt, Seasonal Map, Explorer Mode.
2. **Phase 3** – Friends & Social Ranking, Group Challenges (need real accounts + backend).
3. Font decision: Apple system vs Roboto.
4. Real 3D nav icons (Quests/Map/Profile are CSS stand-ins; default icons are lucide placeholders: `NAV_ICONS` all null).
5. Official Instagram Story template designs (two placeholder templates now; video is shared raw – no burn-in without server rendering).
6. Content gaps: Batavia area inconsistency (zone list vs mission table); places in missions not in the destination list (Euroasia, Miami Beach, Timezone, Sea-Doo Can-Am, TWA Mangrove, Tzu Chi Center, Taman Doa, Kepulauan Seribu islands); mission/quest text English-only; points treated as XP; assumed durations/difficulty/season months.
7. Legal/support links; retention policy; admin roles.
8. Not tested: desktop/tablet layouts, real phone share sheets, Instagram, IndexedDB persistence across real long-term sessions, Quest Trails with an active quest on the new map, the app against a real backend. There is no automated test suite.
9. Initialise git, add CI (`npm run typecheck`, build) and an automated test suite.

---

## 13. How the prototype was built (process)

Staged approach: master playbook → one page per prompt (Welcome → Onboarding → Home → Branding → Quests/Missions/Map content → Language & Quest Discovery → Gamification → Revised Profile → Map redesign), each followed by targeted QA fixes from the product owner (Appendix B). Each stage was type-checked, built with `build-artifact.sh`, smoke-tested in Chromium (Playwright) and pushed to the same preview link.

---

# Appendix A – Page prompts (verbatim)

The prompts below are exactly as written by the product owner, in the order used. Attached images are not included in this file (marked `[image attached]`); they were the mascot, background photos, destination photos, the PTB map illustrations and design references.


## A1. Master product & development playbook (initial brief; the original brief was supplied together with an uploaded playbook file)

````text
Act as a Senior Product Manager, Product Designer, UX/UI Architect, Gamification Strategist, Technical Lead, and Full-Stack Development Consultant.

Your task is to develop a comprehensive, professional, and implementation-ready **Product & Development Playbook for PIK Explorer**, a gamified tourism web-based application developed for PIK Tourism Board (PTB).

The playbook must serve as the main reference document for:
- Product owners and stakeholders.
- UI/UX designers.
- Frontend and backend developers.
- AI-assisted development tools.
- Content and marketing teams.
- CMS administrators and operational teams.

The document should be detailed enough that different teams can understand the product vision, design requirements, features, technical specifications, dependencies, and implementation process without needing to interpret incomplete instructions.

## 2. REFERENCE MATERIAL

I have attached an existing document titled:

**PIK Explorer – Feature-by-Feature MCP Execution Playbook.**

Use this document as your primary reference and foundation.

Your responsibilities:
1. Carefully review the entire reference document.
2. Preserve its existing feature scope, technical requirements, terminology, development logic, and important specifications.
3. Retain the existing feature sequence and development waves unless there is a clear reason to recommend improvements.
4. Expand the existing content into a more comprehensive and professionally structured playbook.
5. Identify missing information, unclear requirements, dependencies, and potential implementation risks.
6. Do not arbitrarily remove or replace existing features.
7. Clearly distinguish confirmed requirements, recommendations, assumptions, and items awaiting PTB confirmation.

Do not simply summarize the reference. Transform it into a complete product and development handbook.

## 3. PROJECT OVERVIEW

**Project Name:** PIK Explorer  
**Product Type:** Gamified Tourism Web-Based Application / Progressive Web App (PWA)  
**Organization:** PIK Tourism Board (PTB)  
**Destination:** Pantai Indah Kapuk (PIK), Jakarta, Indonesia.

### Product Vision

Create an interactive digital platform that encourages visitors to discover, explore, and experience PIK through gamification.

The application should make exploring PIK more engaging by turning real-world tourism activities into interactive quests, missions, challenges, achievements, and rewards.

### Main Objectives
- Encourage visitors to explore more destinations in PIK.
- Increase engagement and interaction with participating tenants and destinations.
- Create a more interactive visitor experience.
- Encourage repeat visits through gamification and rewards.
- Provide a centralized tourism discovery platform.
- Strengthen PIK's positioning as a lifestyle, tourism, culinary, and entertainment destination.

The product should be easy to understand, visually engaging, mobile-first, intuitive, and accessible to both domestic and international visitors.

## 4. PLAYBOOK STRUCTURE

Organize the playbook into the following major sections.

### SECTION A – Product Foundation
Include:
- Project overview.
- Product vision and mission.
- Business objectives.
- Target audiences and user personas.
- User needs and pain points.
- Core value proposition.
- Product positioning.
- User journey overview.
- Product scope and boundaries.
- MVP versus future development phases.

### SECTION B – Product Architecture & Navigation
Define the complete application structure.

Include:
- Sitemap.
- Information architecture.
- Navigation hierarchy.
- Main navigation and sub-navigation.
- Guest versus registered-user experience.
- User flow diagrams.
- Screen-to-screen navigation.
- Entry points and exit points.
- User journey from discovery to quest completion and reward redemption.

Ensure the navigation is consistent throughout the application.

### SECTION C – Design System & Brand Guidelines

Create a dedicated section for the visual identity and UI/UX requirements.

IMPORTANT: I will provide additional design references and requirements separately, including:
- Official PIK color palette and HEX codes.
- Primary and secondary colors.
- Typography and font guidelines.
- Font hierarchy and sizing.
- Logo usage.
- Iconography.
- Button styles.
- Card styles.
- Illustration and graphic styles.
- Photography direction.
- Spacing and grid system.
- Border radius and shadows.
- UI component guidelines.
- Mobile and desktop design references.

For now, create a structured placeholder for these requirements.

Do not invent official brand colors, fonts, or visual identity guidelines.

The design system must cover:
- Primary and secondary UI components.
- Buttons and CTAs.
- Navigation components.
- Quest and mission cards.
- XP and PIK Points indicators.
- Progress bars and progress rings.
- Badges and achievement indicators.
- Reward cards.
- Modals and bottom sheets.
- Forms and input fields.
- Loading, empty, success, and error states.
- Admin CMS components.

Include component behavior, variants, and states wherever relevant.

### SECTION D – Complete Feature-by-Feature Specifications

This is one of the most important sections.

Use the attached reference as the foundation and document every feature in detail.

For each feature, use a standardized execution card with the following fields:

1. Feature ID / Sequence.
2. Feature Name.
3. Product Layer.
4. Development Phase.
5. Priority (Must Have / Should Have / Nice to Have).
6. Feature Objective.
7. Description.
8. User Story.
9. Target User.
10. User Flow.
11. UI/UX Requirements.
12. Functional Requirements.
13. Business Rules.
14. Data Requirements.
15. Backend Requirements.
16. API / Integration Requirements.
17. CMS Requirements (if applicable).
18. Dependencies.
19. Content Required from PTB.
20. Edge Cases and Error Handling.
21. Security Considerations.
22. Acceptance Criteria.
23. Testing Scenarios.
24. AI Development Prompt.
25. Implementation Notes.

Make sure each feature is actionable and specific enough for developers to implement.

Avoid generic descriptions such as "build a quest page." Explain exactly what the page contains, how it behaves, what information it displays, and how it connects to other features.

### SECTION E – Gamification System & Business Rules

Develop a dedicated explanation of the gamification ecosystem.

Cover:
- Quest and mission structure.
- Mission categories and types.
- Quest activation and completion.
- XP system.
- PIK Points system.
- Level progression.
- Badge and achievement system.
- PIK Passport.
- Daily and weekly challenges.
- Visit streaks.
- Leaderboards.
- Rewards store.
- Voucher wallet.
- Reward redemption.
- Referral programme.
- Anti-cheat and verification system.

For each mechanic, explain:
- How it works.
- How users interact with it.
- How rewards are calculated.
- How progression is tracked.
- What conditions must be met.
- What happens in exceptional scenarios.

Clearly identify values and rules that still require PTB confirmation. Do not fabricate confirmed XP values, point multipliers, reward limits, or level thresholds.

### SECTION F – CMS & Admin Management Playbook

Document the backend content management system.

Include:
- Admin dashboard.
- User management.
- Role-based access control.
- Location management.
- Destination and category management.
- Quest builder.
- Mission builder.
- Reward management.
- Voucher management.
- Merchant management.
- Event management.
- Campaign and banner management.
- Badge and level settings.
- TauPIK content management.
- Moderation queue.
- Analytics dashboard.
- Content approval workflow.
- Scheduling and publishing.
- Audit logs.
- Import/export functionality.

For every CMS module, specify:
- Admin purpose.
- Page structure.
- Available actions.
- Form fields.
- Validation rules.
- User permissions.
- Data dependencies.
- Workflow and approval logic.

### SECTION G – Technical Architecture

Use the technical direction established in the reference document as the starting point.

Cover:
- Frontend architecture.
- Backend architecture.
- Database schema.
- Authentication.
- API structure.
- Data access layer.
- Mock and production environments.
- Supabase integration.
- Storage and media management.
- Edge Functions.
- Security and Row Level Security (RLS).
- PWA configuration.
- Performance optimization.
- Localization (Indonesian and English).
- Analytics tracking.
- Third-party integrations.
- Deployment and version control.

Include architecture diagrams and data flow diagrams where useful.

Clearly distinguish features that can be implemented through AI-assisted development from those requiring manual deployment, backend configuration, or human security review.

### SECTION H – Development Roadmap & Execution Plan

Preserve the wave-based execution approach in the reference.

For each development wave, include:
- Wave number and name.
- Estimated timeline.
- Features included.
- Priority.
- Dependencies.
- Expected deliverables.
- Required PTB materials.
- Testing requirements.
- Completion milestones.

Include:
- MVP development roadmap.
- Phase 2 enhancements.
- Future integration opportunities.
- Critical development path.
- Technical blockers.
- Content blockers.
- Risk mitigation.
- Recommended development order.

Do not assume the original timeline is guaranteed. Identify it as an estimate requiring developer validation.

### SECTION I – AI-Assisted Development Instructions

Create a practical AI development prompt library.

For every feature, provide:
- A standalone AI prompt.
- Required project context.
- Existing components or modules to reuse.
- Expected files or outputs.
- Integration instructions.
- Implementation sequence.
- Testing instructions.
- Expected final behavior.

Ensure prompts are specific, structured, and ready to copy into AI coding tools.

Avoid prompts that instruct the AI to rebuild existing components unnecessarily.

Include instructions to review generated code, protect existing functionality, and avoid modifying unrelated features.

### SECTION J – Quality Assurance & Launch Readiness

Include:
- Functional testing.
- UI/UX testing.
- Responsive testing.
- Cross-browser testing.
- Performance testing.
- Security testing.
- Accessibility testing.
- Gamification logic testing.
- CMS testing.
- User acceptance testing.
- Pre-launch checklist.
- Production deployment checklist.
- Post-launch monitoring.

Provide clear pass/fail acceptance criteria.

## 5. REQUIRED OUTPUT FORMAT

The final playbook must be structured as a professional product and development handbook.

Use:
- Clear chapter hierarchy.
- Numbered sections.
- Tables for feature specifications.
- Flowcharts for user journeys.
- Architecture diagrams where useful.
- Checklists for implementation and testing.
- Consistent terminology.
- Clear labels for confirmed, proposed, and pending requirements.

Each feature should have its own detailed specification.

The document should be comprehensive, but avoid unnecessary repetition.

Make it easy to navigate and update as the project evolves.

## 6. IMPORTANT WORKING RULES

1. Use the attached playbook as the primary source of truth.
2. Preserve all existing feature requirements unless explicitly marked for review.
3. Do not silently remove features or technical specifications.
4. Do not invent official PTB branding guidelines.
5. Do not fabricate business rules or operational decisions.
6. Mark missing information as "Pending PTB Confirmation."
7. Mark suggested improvements as "AI Recommendation."
8. Keep MVP requirements separate from future enhancements.
9. Ensure all features are interconnected and consistent.
10. Use practical, implementation-ready instructions rather than conceptual explanations alone.
11. Maintain consistency across UI, backend, CMS, database, and user journeys.
12. Where information is insufficient, identify the questions that need stakeholder decisions instead of guessing.

## 7. FINAL DELIVERABLE

Create a complete document titled:

**PIK EXPLORER – MASTER PRODUCT, DESIGN & DEVELOPMENT PLAYBOOK**

The final result should function as the central source of truth for planning, designing, developing, testing, and managing the PIK Explorer gamification web application.

Before finalizing:
- Review the entire attached reference.
- Check that all original features are accounted for.
- Identify missing specifications.
- Check dependencies and development sequencing.
- Check consistency across all sections.
- Highlight all pending PTB inputs.

The final document must be professional enough to present to management and detailed enough to hand over to the product, design, and development teams.

Do not immediately generate a massive playbook in one go. For each section/sequence, ask first to analyze the reference, create the complete table of contents and feature inventory, then develop each chapter. This reduces the risk of missing features, inconsistent requirements, or overly summarized technical specifications.

The end goal should be a playbook that someone can use to understand the product, design it, build it, test it, and operate it without relying on undocumented decisions.
````

## A2. Welcome / Login page

````text
Your task is to design and develop a polished, modern, engaging, and responsive welcome/login page for PIK City Quest, a gamified tourism web application by PIK Tourism Board (PTB).

The page should create a welcoming first impression and encourage visitors to start exploring PIK through interactive quests, missions, and rewards.

Use the attached mascot image as the primary visual reference. The mascot must be incorporated into the welcome page as the main welcoming character.

1. PAGE OBJECTIVE

Create a welcoming entry point for new and returning users.

The experience should:

Introduce PIK City Quest through its mascot and branding.

Encourage new users to start their adventure.

Allow existing users to log in.

Support Google authentication.

Provide Indonesian and English language options.

Offer a simple and frictionless onboarding experience.

Prioritize a mobile-first design while maintaining an excellent desktop experience.

2. PAGE CONTENT & HIERARCHY

The welcome page must contain the following elements in this exact hierarchy:

A. Mascot Welcome Illustration

Use the attached mascot image.

Position the mascot as the main visual focal point.

Make the mascot appear friendly, welcoming, and approachable.

Preserve the original mascot appearance, proportions, and identity.

Do not redesign or replace the mascot.

Use subtle entrance animations or floating effects if appropriate.

B. Application Title

PIK City Quest

Display the title prominently with strong visual hierarchy.

C. Subtitle

Explore more. Play more. Earn more.

The subtitle should communicate the core gamification experience in a short and memorable way.

D. Primary CTA

Button label:

Start Your Adventure

Behavior:

Clicking the button should initiate the Google sign-in / sign-up flow.

Use Google OAuth authentication.

New users should automatically proceed through the registration/onboarding process after successful authentication.

Existing users should be directed to their Home Dashboard.

Do not require users to manually choose between sign-up and login before proceeding.

E. Existing Account Login

Display the following text below the primary CTA:

Already have an account? Log In

Behavior:

"Log In" should be a clickable text link.

Clicking it should initiate Google authentication for returning users.

After successful authentication, direct the user to their existing account and Home Dashboard.

Users without an account should be able to register through the same Google authentication flow.

Avoid creating unnecessary separate registration and login experiences.

3. AUTHENTICATION REQUIREMENTS

Implement Google OAuth authentication.

Requirements:

Google sign-in integration.

Secure authentication session management.

New user detection.

Existing user detection.

Automatic account creation for first-time users.

Redirect users based on their account status.

Handle authentication cancellation.

Handle failed authentication.

Handle network errors.

Prevent duplicate account creation.

Maintain authenticated sessions when users revisit the application.

Include a logout mechanism in the authenticated application.

Important:
Do not simulate a successful login. Connect the interface to the actual authentication service configured for the project. If credentials or OAuth configuration are unavailable, create the UI and clearly identify the required setup.

4. MULTILINGUAL REQUIREMENTS

The application supports two languages:

ID – Bahasa Indonesia (default language).

EN – English.

Add a language switcher in the welcome page, preferably in the top-right corner.

The language switcher should:

Display ID and EN.

Allow users to switch languages instantly without reloading the page.

Update all visible text, CTA labels, login prompts, and authentication-related messages.

Maintain the selected language when navigating to other pages.

Use a centralized translation structure rather than hardcoding text throughout components.

Translation Reference

Element

Indonesian (ID)

English (EN)

Application Title

PIK City Quest

PIK City Quest

Subtitle

Jelajahi lebih banyak. Main lebih seru. Raih lebih banyak hadiah.

Explore more. Play more. Earn more.

Primary CTA

Mulai Petualanganmu

Start Your Adventure

Login Prompt

Sudah punya akun? Masuk

Already have an account? Log In

Keep the application name unchanged across languages.

5. UI/UX DESIGN DIRECTION

Create a visually appealing experience that feels like a modern tourism discovery and adventure application.

Design characteristics:

Friendly and welcoming.

Modern and playful.

Clean and uncluttered.

Premium yet approachable.

Gamification-inspired.

Visually engaging without overwhelming users.

Design priorities:

Mascot should be the visual highlight.

Application title should be immediately recognizable.

Subtitle should be easy to read.

Primary CTA should be the most prominent interactive element.

Login option should remain clearly accessible.

Language switcher should be easy to find.

Use the existing project design system if available.

IMPORTANT:

Do not invent official PTB brand colors or fonts.

Use existing design tokens if already configured.

If official brand guidelines have not been provided, use temporary placeholders that can easily be replaced later.

Keep all visual elements reusable and consistent with the future application interface.

6. RESPONSIVE DESIGN

The page must work across:

Mobile: 360px–430px.

Tablet: 768px.

Desktop: 1024px–1440px.

Mobile:

Center the mascot and content vertically.

Ensure the CTA is easily accessible.

Avoid unnecessary scrolling.

Keep the language switcher visible.

Desktop:

Use a balanced layout with sufficient whitespace.

Consider a two-column layout with the mascot on one side and the welcome content on the other, provided it enhances the experience.

Maintain the same content hierarchy.

7. INTERACTION & ANIMATION

Include subtle interactions:

Mascot entrance animation.

Gentle floating animation if appropriate.

CTA hover and pressed states.

Smooth language switching.

Loading indicator during Google authentication.

Clear feedback for authentication errors.

Avoid excessive animations that could affect performance.

Respect reduced-motion accessibility preferences.

8. ACCESSIBILITY & PERFORMANCE

Ensure:

Readable text contrast.

Minimum 44px touch targets.

Accessible button labels.

Keyboard navigation.

Proper focus states.

Responsive image optimization.

Fast initial loading.

No layout shifts while the mascot loads.

9. ACCEPTANCE CRITERIA

The feature is considered complete when:

The mascot image displays correctly and retains its original identity.

PIK City Quest title and subtitle appear correctly.

Start Your Adventure CTA works.

Google OAuth authentication is properly integrated.

New users can register using Google.

Existing users can log in using Google.

Users are redirected to the correct destination after authentication.

ID and EN language switching works without refreshing the page.

Language selection persists across navigation.

Authentication loading and error states work correctly.

Layout is responsive across mobile, tablet, and desktop.

No existing application functionality is broken.

10. DEVELOPMENT INSTRUCTIONS

Before implementation:

Review the existing application structure.

Identify the current frontend framework and authentication setup.

Reuse existing components and design tokens.

Check whether Google OAuth is already configured.

Avoid rebuilding existing infrastructure unnecessarily.

Implement the welcome page as a reusable and maintainable component.

Do not modify unrelated features or existing application functionality.

After implementation:

Provide a summary of files created or modified.

Explain the Google OAuth configuration required.

Identify any remaining backend setup.

Provide a testing checklist.

Verify the complete welcome-to-authentication user journey.

FINAL EXPECTATION:

Deliver a production-quality, responsive PIK City Quest welcome/login experience that feels like the official entry point to an engaging PIK tourism adventure platform.
````

## A3. Onboarding & interest selection

````text
Thanks. Let's continue to the next page.

PIK CITY QUEST – ONBOARDING & INTEREST SELECTION FLOW

Objective
Develop the onboarding experience that appears immediately after users successfully sign in or sign up through Google Authentication.
This flow introduces users to the PIK City Quest experience, explains its key features, and allows them to select their preferred interests so the app can recommend relevant missions and quests.
The onboarding must feel engaging, playful, modern, and adventure-driven, rather than like a traditional registration form.

1. Overall User Flow
Create four sequential onboarding screens:

1. Explore 4 Zones in PIK
2. Every Mission Brings a New Experience
3. Meet TauPIK
4. Choose Your Interests


Each screen must include:

* A visually engaging illustration, image, or mascot visual.
* A clear headline and short supporting description.
* A Continue button.
* A visible onboarding progress indicator (e.g. 1 of 4, 2 of 4).
* A Back button on screens 2–4.
* A Skip option that allows users to bypass the onboarding and proceed to the Home Dashboard.


The final screen must also allow users to skip interest selection without selecting anything.

2. Screen Content

SCREEN 1 – EXPLORE PIK (attached image 1)

Headline:
"Explore 4 Zones in PIK"
Description:
"From green escapes and sports culture to culinary delights, spiritual journeys, stunning sunsets, entertainment, photo spots, and beachside experiences. There's always something new to discover in PIK."

CTA: Continue
Visual direction:
Showcase PIK's four zones through an attractive visual composition. Use destination imagery, illustrations, or map-inspired elements to communicate the diversity of experiences available in PIK.

SCREEN 2 – QUESTS & MISSIONS (please provide a proper suitable image from you)

Headline:
"Every Mission Brings a New Experience"
Description:
"Capture iconic landmarks, try exciting activities, complete fun challenges, and explore everything PIK has to offer. Every quest brings you closer to your next adventure!"
CTA: Continue
Visual direction:
Show examples of possible missions, such as taking landmark photos, visiting destinations, trying activities, and completing exploration challenges.

SCREEN 3 – TAUPIK (attached image 2)
Headline:
"Your Personal Guide to PIK"
Description:
"Meet TauPIK, your go-to guide who knows everything about PIK! Need recommendations, directions, or inspiration for your next adventure? Just ask TauPIK, anytime, anywhere."
CTA: Continue
Visual direction:
Use the official TauPIK mascot asset. Make TauPIK the main visual focus, preferably in a welcoming pose. Do not redesign or significantly alter the mascot's original identity.

SCREEN 4 – INTEREST SELECTION (please provide a proper suitable image from you)
Headline:
"What Are You Into?"
Description:
"Pick what you love, and we'll recommend missions and experiences that match your interests. You can always change your preferences later."
Display four selectable interest cards:

1. Green & Lifestyle
   * Nature
   * Outdoor activities
   * Wellness
   * Lifestyle experiences
2. Culture & Spiritual
   * Cultural discoveries
   * Heritage
   * Architecture
   * Spiritual destinations
3. Culinary & Photo Spots
   * Food adventures
   * Restaurants and cafés
   * Hidden gems
   * Photography locations
4. Entertainment & Beaches
   * Events
   * Attractions
   * Beachside experiences
   * Entertainment and activities

Users can select one or multiple interests.
CTA: "Start My PIK Adventure!"
Secondary action: "Skip for Now"

3. Interest Selection Behavior

* Interest cards must have clear default, selected, and unselected states.
* Allow multiple selections.
* Selected cards should have a visually distinct active state, such as a border, background treatment, or checkmark.
* Users must be able to deselect an interest.
* Do not require users to select an interest before proceeding.
* If users select interests, save their preferences to their user profile.
* If users skip, save the onboarding status but leave their interest preferences empty.
* Do not automatically assign interests when users skip.


4. Skip & Navigation Logic

* Users can skip the onboarding from any screen.
* Skipping must immediately take users to the Home Dashboard.
* The Back and Continue buttons must navigate correctly between screens.
* On the final screen, "Start My PIK Adventure!" saves the selected interests and takes users to the Home Dashboard.
* If no interests are selected, the primary CTA should still work and proceed to the Home Dashboard.
* Prevent accidental loss of selected interests when navigating between onboarding screens.


5. Bilingual Experience
Support two languages throughout the entire onboarding flow:

* ID – Indonesian
* EN – English

Use a visible language switcher (ID / EN) on every onboarding screen.
English content must use the exact approved copy above.
Suggested Indonesian translations:
Screen 1:
Headline: "Jelajahi 4 Zona di PIK"
Description: "Mulai dari wisata alam dan budaya olahraga hingga kuliner, destinasi spiritual, sunset yang memukau, hiburan, spot foto, dan pengalaman seru di tepi pantai. Selalu ada hal baru untuk dijelajahi di PIK."
Screen 2:
Headline: "Selesaikan Quest, Nikmati Setiap Misi"
Description: "Abadikan landmark ikonik, coba berbagai aktivitas seru, selesaikan tantangan, dan jelajahi semua pengalaman menarik di PIK. Setiap quest membawamu lebih dekat ke petualangan berikutnya!"
Screen 3:
Headline: "Pemandu Pribadimu di PIK"
Description: "Kenalan dengan TauPIK, teman perjalanan yang tahu banyak tentang PIK! Butuh rekomendasi, petunjuk arah, atau inspirasi untuk petualangan berikutnya? Tanya TauPIK kapan saja, di mana saja."
Screen 4:
Headline: "Kamu Suka Aktivitas Apa?"
Description: "Pilih hal-hal yang kamu sukai, dan kami akan merekomendasikan misi serta pengalaman yang sesuai dengan minatmu. Kamu bisa mengubah preferensimu kapan saja."

CTA translations:

* Continue: "Lanjut"
* Start My PIK Adventure!: "Mulai Petualanganku di PIK!"
* Skip for Now: "Lewati Dulu"

Persist the selected language throughout the user session and subsequent visits.

6. Backend & User Profile Integration
Connect onboarding to the authenticated user's profile.
Store:

* onboarding_completed (boolean)
* onboarding_skipped (boolean)
* selected_interests (array)
* preferred_language (ID or EN)
* onboarding_completed_at (timestamp)

Ensure that:

* User preferences are linked to the correct authenticated account.
* Existing user preferences are not overwritten unintentionally.
* Users who skip are still recognized as having completed or bypassed onboarding.
* Users can update their interests later through their Profile or Settings page.


7. UI/UX Requirements

* Maintain the same visual identity as the PIK City Quest login page.
* Use the official PIK City Quest mascot and visual assets where applicable.
* Keep the design responsive across mobile, tablet, and desktop.
* Prioritize a mobile-first layout.
* Use engaging but subtle transitions between onboarding screens.
* Keep the text concise and readable.
* Make interest cards visually engaging and easy to tap.
* Ensure buttons have clear hover, active, disabled, and loading states.
* Maintain accessibility with sufficient color contrast and readable font sizes.
* Avoid unnecessary pop-ups or extra registration steps.


8. Acceptance Criteria
The onboarding flow is complete when:

* All four screens display correctly.
* Users can navigate forward and backward.
* Users can skip from any screen.
* Users can select multiple interests or none.
* Interest selections are saved correctly.
* Language switching works on all screens.
* Skipped onboarding does not block access to the app.
* Users are redirected to the Home Dashboard after completion or skipping.
* Existing authentication and profile data remain intact.


Important: Build this as a functional onboarding flow integrated with the existing PIK City Quest application, not as a static mockup. Reuse the existing authentication, database, routing, design system, and user profile architecture wherever possible. Do not create duplicate authentication or user-profile systems.
````

## A4. Home dashboard

````text
Let's continue to the next page.

PIK CITY QUEST – HOMEPAGE / HOME DASHBOARD DEVELOPMENT PROMPT
PROJECT OBJECTIVE
Develop a fully functional, engaging, and visually attractive Home Dashboard for PIK City Quest.
The homepage is the main destination users see after completing or skipping onboarding. Its purpose is to encourage users to:

* Continue their ongoing quests.
* Discover and complete daily missions.
* Explore destinations across PIK.
* Discover popular quests.
* Track their XP, points, and level progression.
* Compete with other players through the leaderboard.
* Interact with TauPIK, the AI-powered PIK guide.

The experience should combine the excitement of a gamified exploration platform with the usability of a modern travel discovery application.
Target Audience
Design for three main audience groups:

1. Families – users looking for enjoyable activities and destinations to explore together.
2. Teens and young adults – users attracted to gamification, challenges, rewards, and social competition.
3. Adults – users interested in discovering destinations, culinary experiences, lifestyle activities, and leisure experiences.

The design must appeal to all three groups without looking too childish or overly corporate.
IMPORTANT:
Build this as a functional homepage integrated with the existing PIK City Quest application. Reuse the current authentication, database, user profile, gamification engine, CMS, routing, and design system. Do not create duplicate systems or hardcode sample user information.
1. HOMEPAGE STRUCTURE & NAVIGATION
Create the homepage with the following main sections:
A. User Greeting & Gamification Overview
B. Current Quest
C. Today's Missions
D. Explore PIK
E. Popular Quests
F. Leaderboard Preview
G. Floating TauPIK AI Assistant
Navigation
Mobile:

* Home
* Quests
* Map
* Profile

Desktop:

* Use a clean top navigation bar or sidebar.
* Include Home, Quests, Map, TauPIK, and Profile.
* Keep the user profile and gamification summary easily accessible.

The floating TauPIK assistant must remain accessible throughout the visitor-facing experience.
Include a language switcher for ID and EN. All homepage content, buttons, labels, and relevant system messages must support both languages.
2. SECTION A – USER GREETING & GAMIFICATION OVERVIEW
Create a personalized welcome section at the top of the homepage.
Information to Display

* User profile photo from their Google account or uploaded profile image.
* Welcome message.
* User's display name.
* Current level.
* Total XP.
* Available points, if supported by the existing rewards system.
* Progress toward the next level.

Suggested Copy
Greeting:
"Hey, [User Name]!"
Supporting message:
"Ready for another adventure?"
Example:
"Hey, Michelle! Ready for another adventure?"
Gamification Progress
Display:

* Level badge.
* Current XP.
* XP required for the next level.
* Progress bar.
* Remaining XP needed to reach the next level.

Example:
LEVEL 05
2,450 / 3,000 XP
550 XP to Level 6
Functional Requirements

* Retrieve the actual authenticated user's profile.
* Display their latest XP and level.
* Calculate progress based on the existing level progression rules.
* Update the progress indicator immediately after successful mission or quest completion.
* If the user has not earned any XP, display Level 1 and 0 XP using the existing gamification defaults.

IMPORTANT:
If XP and redeemable points are separate systems, display them separately. Do not combine or mislabel them.
3. SECTION B – CURRENT QUEST
This is one of the most important sections of the homepage.
Give the current quest prominent visual placement so users are encouraged to continue their progress.
Conditional Display
CASE 1: USER HAS AN ACTIVE QUEST
Display a featured quest card containing:

* Quest cover image.
* Quest name.
* Short description.
* Quest difficulty.
* Progress bar.
* Completed checkpoints / total checkpoints.
* Current mission or next checkpoint.
* Total points or XP earned from the quest.
* Estimated remaining duration.
* Continue Quest CTA.

Example:
QUEST IN PROGRESS
The PIK Discovery Trail
Explore iconic destinations and complete exciting challenges around PIK.
Progress: 3 / 6 Checkpoints
50% Completed
Next Mission:
Discover Pantjoran PIK
XP Earned: 300 XP
Estimated Remaining Time: 45 Minutes
CTA: CONTINUE QUEST
The Continue Quest button must take users directly to the current active quest and its next incomplete checkpoint.
CASE 2: USER HAS NO ACTIVE QUEST
Replace the active quest card with an attractive discovery banner.
Headline:
"READY FOR AN ADVENTURE?"
Description:
"Explore available quests and start your journey around PIK."
CTA:
"EXPLORE QUESTS"
The CTA must direct users to the main Quests page.
CASE 3: USER HAS COMPLETED ALL AVAILABLE QUESTS
Display a positive completion message and encourage users to discover new quests or replay eligible quests.
Example:
"You're on a roll! Ready for your next challenge?"
CTA:
"DISCOVER MORE QUESTS"
Design Direction

* Use a large destination or quest cover image.
* Include a clear progress indicator.
* Make the next mission visually prominent.
* Use a distinctive card design that stands out from other homepage sections.

4. SECTION C – TODAY'S MISSIONS
Create a daily mission section that encourages users to complete smaller activities around PIK.
Section Heading
"Today's Missions"
Supporting text:
"Discover new places and complete exciting challenges today."
Example Missions

1. Discover Pantjoran PIK
Destination: Pantjoran PIK
Mission: Visit and explore the destination.
Reward: +100 XP
Difficulty: Easy
2. Discover Golf Island
Destination: Golf Island
Mission: Explore a new destination and discover its highlights.
Reward: +150 XP
Difficulty: Easy
3. Scan & Explore
Destination: Aloha
Mission: Scan the designated QR code at the destination.
Reward: +200 XP
Difficulty: Medium
4. Weekend Explorer Challenge
Destination: Selected PIK destination
Mission: Participate in a special weekend challenge.
Reward: Configurable
Difficulty: Configurable

These are illustrative examples. Actual missions, rewards, schedules, and destinations must be managed through the existing CMS or mission management system.
Mission Card Information
Each mission card must display:

* Mission thumbnail or destination image.
* Mission name.
* Short description.
* Destination.
* Available XP or points.
* Difficulty level.
* Mission status.
* Start Mission CTA.

Mission Status
Support the following statuses:

* Available
* In Progress
* Completed
* Expired
* Locked (if applicable)

Use clear visual distinctions for each status.
Functional Requirements

* Retrieve missions based on their active schedule and availability.
* Display missions that are relevant to the current date.
* Use Asia/Jakarta (WIB) as the timezone for date-based mission scheduling.
* Check user eligibility and mission requirements.
* Allow users to start an available mission.
* Direct users to the correct mission detail or execution page.
* Update mission status after completion.
* Prevent duplicate rewards for missions that cannot be repeated.
* If no missions are available today, display a friendly empty state with a link to explore all quests.

Add a "VIEW ALL MISSIONS" link to the main mission listing page.
5. SECTION D – EXPLORE PIK
Create a visually attractive destination discovery section.
Section Heading
"Explore PIK"
Supporting text:
"Find your next favorite destination across PIK."
Display four main PIK areas:

1. PIK1
2. Golf Island
3. Riverwalk Island
4. PIK2

Area Cards
Each area card should include:

* Attractive destination or area cover image.
* Area name.
* Short description.
* Number of destinations, if available.
* Number of available quests or missions, if available.
* Explore Area CTA.

Clicking an area card should open its dedicated destination listing or area exploration page.
Destination Discovery
Where appropriate, display destination cards within the selected area.
Each destination card should include:

* Destination image.
* Destination name.
* Short description.
* Area.
* Destination category.
* Available quests or missions.
* Visit Website CTA.

The Visit Website CTA must link to the corresponding destination page on the official PIK Tourism website:
https://piktourism.com/
IMPORTANT:
Do not send every destination to the homepage of piktourism.com. Use the actual corresponding destination page URL from the destination CMS or available destination data.
Open external destination pages appropriately without losing the user's app session.
Design Direction

* Use high-quality destination photography.
* Use large image cards with readable text overlays where appropriate.
* Provide horizontal scrolling or a carousel for mobile.
* Provide a grid or editorial card layout for desktop.
* Make each PIK area visually distinct while maintaining a consistent design system.

6. SECTION E – POPULAR QUESTS
Create a horizontal carousel featuring popular, recommended, and available quests.
Section Heading
"Popular Quests"
Supporting text:
"Find your next adventure and earn rewards along the way."
Quest Card Information
Each card must include:

* Quest cover image.
* Quest name.
* Short description.
* Difficulty level.
* Estimated completion time.
* Number of checkpoints.
* Total XP or points available.
* Quest type label.

Quest type labels:

* SPECIAL QUEST
* REGULAR QUEST

Additional labels can be introduced through the CMS when necessary.
Example Quests

1. The Coastal Explorer
Explore coastal destinations and enjoy seaside experiences.
2. Taste of PIK
Discover culinary destinations and local food experiences.
3. PIK Landmark Hunt
Visit iconic landmarks and complete photo challenges.
4. Green Escape
Discover green spaces and outdoor lifestyle destinations.

These are sample concepts only. Display actual quests configured in the quest management system.
Functional Requirements

* Display only published and available quests.
* Prioritize featured or popular quests based on CMS configuration and actual engagement data.
* Provide personalized recommendations using selected onboarding interests when available.
* If users skipped interest selection, display general popular quests.
* Avoid showing quests that the user has already completed if they are not replayable.
* Allow eligible quests to be started directly from the card.

CTA on each card:
"VIEW QUEST"
Section CTA:
"VIEW ALL QUESTS"
7. SECTION F – LEADERBOARD PREVIEW
Create a leaderboard preview to encourage friendly competition.
Section Heading
"Top Explorers"
Supporting text:
"Who's leading the adventure?"
Display the Top 3 players.
Player Information

* Rank.
* Profile photo.
* Username or display name.
* Current level.
* Total XP.

Visual Direction

* Highlight the Top 3 positions with distinctive rank treatments.
* Use a trophy or podium-inspired design without making the interface overly complicated.
* Make the current user's position easy to identify.

Current User Ranking
Even if the user is not in the Top 3, show their own current ranking separately.
Example:
YOUR RANKING
#24
Michelle
Level 5
2,450 XP
Functional Requirements

* Retrieve leaderboard data from the actual gamification system.
* Rank players according to the established leaderboard rules.
* Display the Top 3 players.
* Retrieve the authenticated user's current ranking independently.
* If the user is in the Top 3, avoid displaying them twice unnecessarily.
* Use a consistent ranking calculation and tie-breaking rule.
* Respect the platform's privacy settings for usernames and profile photos.

CTA:
"VIEW ALL LEADERBOARD"
Direct users to the complete leaderboard page.
8. SECTION G – FLOATING TAUPIK AI ASSISTANT
Create a floating TauPIK assistant button fixed at the bottom-right corner.
TauPIK is the official AI-powered guide for PIK City Quest.
Visual Requirements

* Use the official TauPIK mascot image.
* Display a circular or rounded mascot button.
* Include a subtle animation or visual indicator to attract attention.
* Keep it visible without obstructing important content or navigation.
* Maintain accessibility across mobile, tablet, and desktop.

Optional supporting label:
"Ask TauPIK"
Interaction
When users click the floating TauPIK button:

* Open the TauPIK chat interface.
* Allow users to ask questions about PIK.
* Provide destination recommendations.
* Help users discover culinary spots, attractions, events, and activities.
* Answer questions about quests and missions where supported.
* Provide relevant links to destination pages and other app sections.

Example suggested opening message:
"Hi! I'm TauPIK, your personal guide to PIK. Where would you like to explore today?"
Support both Indonesian and English.
IMPORTANT:
Connect to the existing TauPIK AI service or its configured backend. Do not create a fake chatbot or simulated AI responses.
9. PERSONALIZATION & RECOMMENDATION LOGIC
Use information collected during onboarding to improve the homepage experience.
User Interests
Available interest categories:

* Green & Lifestyle
* Culture & Spiritual
* Culinary & Photo Spots
* Entertainment & Beaches

If users selected interests:

* Prioritize relevant missions.
* Recommend quests related to their interests.
* Highlight relevant destinations.
* Adjust recommendations as new content becomes available.

If users skipped interest selection:

* Show general popular quests and missions.
* Do not block any homepage functionality.
* Allow users to set their interests later through their Profile or Settings.

Personalization must never hide the full range of available destinations or quests.
10. BILINGUAL SUPPORT
The entire homepage must support:

* ID – Indonesian
* EN – English

Implement centralized translation files or the existing localization architecture.
All of the following must be translated:

* Navigation labels.
* Welcome messages.
* Quest descriptions where translations exist.
* Mission information where translations exist.
* Buttons and CTAs.
* Progress labels.
* Difficulty labels.
* Status indicators.
* Empty states.
* Notifications.
* TauPIK interface.

Do not hardcode English text directly into individual components.
Persist the user's selected language across sessions using the existing user preference system.
11. UI/UX & VISUAL DESIGN DIRECTION
Create a premium, modern, playful, and immersive gamified travel dashboard.
Design Inspiration
Combine the usability of:

* Modern travel discovery applications.
* Gamified exploration platforms.
* Lifestyle and destination discovery websites.
* Mobile-first gaming dashboards.

Visual Style

* Adventure-inspired.
* Contemporary.
* Colorful but not overwhelming.
* Friendly and accessible.
* Image-led destination discovery.
* Clear gamification elements.

Target Audience Considerations
Families:

* Easy-to-understand navigation.
* Clear destination information.
* Friendly visual language.
* Accessible mission instructions.

Teens and young adults:

* Engaging progress indicators.
* XP and rewards visibility.
* Quest challenges.
* Leaderboard competition.
* Dynamic visual interactions.

Adults:

* Clean information hierarchy.
* High-quality destination photography.
* Clear descriptions and useful information.
* Easy access to destination details.

Responsive Design
Mobile:

* Prioritize a vertical scrolling layout.
* Use horizontal carousels for quests and destinations.
* Keep the primary actions easy to reach.
* Use a persistent bottom navigation.
* Avoid overcrowding the first screen.

Tablet:

* Use balanced two-column sections where appropriate.
* Maintain readable cards and images.

Desktop:

* Use a wider dashboard layout.
* Display more content in grids.
* Use clear spacing and hierarchy.
* Keep the TauPIK assistant accessible.

Important Design Rules

* Maintain consistency with the existing PIK City Quest login and onboarding screens.
* Reuse the established typography, color tokens, mascot assets, icons, and component styles.
* Do not invent a new brand identity.
* Avoid generic AI-generated dashboard aesthetics.
* Avoid excessive gradients, glassmorphism, and unnecessary decorative elements.
* Use authentic PIK destination photography wherever available.
* Ensure that text remains readable over images.
* Use subtle transitions and interactions instead of excessive animations.

12. DATA & BACKEND INTEGRATION
Connect the homepage to the existing application backend.
Use the existing database and data structures wherever possible.
The homepage may need to retrieve the following information:
User Profile

* User ID
* Display name
* Profile photo
* Preferred language
* Selected interests
* Current level
* Total XP
* Available points

Quest Data

* Quest ID
* Quest name
* Description
* Cover image
* Difficulty
* Estimated duration
* Checkpoint count
* Total available XP or points
* Quest type
* Publication status
* Availability dates

User Quest Progress

* User ID
* Quest ID
* Quest status
* Completed checkpoints
* Current checkpoint
* XP earned
* Start date
* Completion date

Mission Data

* Mission ID
* Mission name
* Description
* Destination
* Image
* Reward
* Difficulty
* Status
* Availability schedule
* Completion requirements

Destination Data

* Destination ID
* Destination name
* Description
* Image
* PIK area
* Category
* Official website URL
* Related quests and missions

Leaderboard Data

* User ID
* Username
* Profile image
* Level
* Total XP
* Current rank

Use the existing database schema if these fields already exist. Do not create duplicate tables or conflicting data structures.
If any required data or backend functionality is not yet available:

1. Identify the missing integration.
2. Create a clear placeholder state for the UI.
3. Document the required backend fields or API.
4. Do not fabricate live user progress, rankings, mission availability, or rewards.

13. PERFORMANCE & FUNCTIONAL REQUIREMENTS

* Optimize destination images and quest cover images.
* Lazy-load content below the initial viewport.
* Avoid unnecessary API requests.
* Use loading skeletons for dashboard sections.
* Provide meaningful empty states.
* Handle API failures gracefully.
* Prevent layout shifts while images load.
* Make the dashboard usable on slower mobile connections.
* Ensure that all buttons and links work.
* Maintain secure access to authenticated user information.
* Ensure that user-specific data is only accessible to the correct account.

14. ACCEPTANCE CRITERIA
The homepage is considered complete when:

1. The authenticated user's actual profile information is displayed.
2. XP, level, and progress toward the next level are accurate.
3. The current quest section changes according to the user's quest status.
4. Users can continue an active quest directly from the homepage.
5. Today's Missions display actual available missions.
6. Mission status and rewards reflect the backend data.
7. The four PIK areas are displayed with relevant destinations.
8. Destination links lead to their correct piktourism.com pages.
9. Popular Quests display actual published quests.
10. Quest cards direct users to the correct quest details.
11. The Top 3 leaderboard and current user's rank are displayed correctly.
12. TauPIK can be opened from the floating assistant button.
13. The homepage supports Indonesian and English.
14. The dashboard adapts to mobile, tablet, and desktop.
15. Users who skipped onboarding can use the homepage without restrictions.
16. All components are integrated with the existing application architecture.

FINAL DEVELOPMENT INSTRUCTION:
Before development, inspect the current PIK City Quest project structure, database schema, authentication, routing, design system, existing quest and mission functionality, and TauPIK integration.
Build on the existing architecture. Do not unnecessarily replace existing components or rebuild functionality that is already available.
Prioritize a polished, fully functional, production-ready homepage rather than a static visual mockup.
All sample names, XP values, quest information, missions, rankings, and destinations in this prompt are examples for layout purposes only. Use actual application data wherever available.

Please also add an attractive logo for each item on the navigation bar.
````

## A5. Global branding, visual assets & UI/UX refinement

````text
# PIK CITY QUEST – GLOBAL BRANDING, VISUAL ASSETS & UI/UX REFINEMENT

Please update the existing PIK City Quest web-app based on the attached visual references and the new brand guidelines below.

These changes must be applied consistently across the entire web-app, including:
- Login / Welcome Page
- Interest Selection & Onboarding Pages
- Home Dashboard
- Quests & Missions
- Destination Exploration
- Map
- Leaderboard
- User Profile
- TauPIK Chat Interface
- All future pages and features

IMPORTANT: Treat these instructions as the new global design standards for PIK City Quest. Do not limit the changes to the homepage only.

## 1. UPDATE TAUPIK MASCOT

Replace the current TauPIK PNG asset with **Attached Image 1**.

Requirements:
- Use the newly attached image as the official TauPIK mascot throughout the web-app.
- Replace all previous TauPIK PNG references with this new asset.
- Preserve the original image, proportions, colors, and visual details.
- Do not recreate, redesign, or apply unnecessary filters to the mascot.
- Use the new TauPIK asset in the floating AI assistant button, chat interface, onboarding screen, and other relevant areas.
- Maintain appropriate image sizing and positioning across desktop and mobile.

Make sure all TauPIK references use one centralized asset so future updates can be managed easily.

## 2. USE THE SUN LOGO AS THE DEFAULT USER PROFILE IMAGE

Our secondary brand logo is the sun symbol provided in **Attached Image 7**.

Use this asset as the default generic profile picture for users who:
- Sign up using Google but do not have an available profile photo.
- Have no uploaded profile picture.
- Have a missing or unavailable profile image.

Requirements:
- Use the exact sun logo from Attached Image 7.
- Do not replace it with a generic person icon or emoji.
- Display it consistently in the user greeting section, leaderboard, profile page, and other user-related components.
- Preserve its original appearance and proportions.
- Ensure it looks clean inside circular profile image containers.

Users who have their own Google profile photo or uploaded profile picture should continue to see their personal photo. The sun logo is only the default fallback image.

## 3. UPDATE THE BACKGROUND DESIGN OF THE HOMEPAGE SECTIONS

Please redesign the background of these two homepage sections:

### A. User Greeting / "Hey Demo" Section
Replace the current plain background with one of the provided background references from **Attached Images 2–6**.

### B. "Ready for an Adventure?" Section
Replace the current plain background with one of the provided background references from **Attached Images 2–6**.

Requirements:
- You may choose any of the five background references.
- You can use different backgrounds for these two sections if they complement each other.
- Select backgrounds that work well with the PIK City Quest color palette.
- Ensure text, profile images, buttons, and other elements remain clearly visible.
- Maintain sufficient contrast and readability.
- Apply appropriate image cropping, positioning, and scaling for desktop and mobile.
- Avoid stretching or distorting the background images.
- Use subtle overlays where necessary to maintain text legibility.

### Global Background Asset Library

The background images provided in Attached Images 2–6 may also be reused for other suitable sections and future pages of the web-app.

Please treat them as part of the PIK City Quest visual asset library.

Use these backgrounds selectively. Do not apply them everywhere or make the entire application visually overwhelming.

## 4. UPDATE NAVIGATION BAR ICONS

Replace the current navigation bar icons with the provided or designated PNG icon assets.

Requirements:
- Use PNG images instead of generic text symbols, emojis, or default icon-library icons for the main navigation.
- Apply the correct icon to each navigation item.
- Maintain consistent icon dimensions, alignment, and spacing.
- Ensure transparent PNG backgrounds are displayed correctly.
- Preserve the original icon proportions without stretching.
- Provide clear active and inactive states.
- Use subtle visual feedback when users select a navigation item.

Apply this consistently to mobile bottom navigation and desktop navigation.

If any required PNG icon has not been supplied, identify the missing asset rather than inventing a replacement logo.

## 5. GLOBAL TYPOGRAPHY UPDATE – ROBOTO

Change the typography across the entire PIK City Quest application to **Roboto**.

This applies to:
- Login page
- Interest selection page
- Onboarding screens
- Home dashboard
- Quest and mission pages
- Destination pages
- Leaderboard
- Profile
- TauPIK chat interface
- Buttons, navigation, labels, notifications, and all future pages

Requirements:
- Use Roboto as the primary and consistent typeface.
- Apply appropriate font weights for headings, subheadings, body text, buttons, and metadata.
- Maintain a clear typography hierarchy.
- Ensure readability across desktop, tablet, and mobile.
- Remove or replace existing font styles that conflict with the new typography guideline.

Recommended font usage:
- Headings: Roboto Bold / Roboto ExtraBold
- Section headings: Roboto Bold
- Body text: Roboto Regular
- Buttons and navigation: Roboto Medium / Roboto Bold
- Supporting labels: Roboto Regular / Roboto Medium

Load Roboto consistently through the application's global font configuration instead of assigning it separately to each page.

## 6. GLOBAL COLOR GUIDELINE

Update the PIK City Quest application's primary color system using the following official colors.

### Main Brand Colors

| Color | HEX | Suggested Usage |
|---|---|---|
| Deep Teal | #04738D | Primary brand color, navigation, major headings, primary buttons |
| Turquoise | #05A2AA | Secondary brand color, interactive elements, highlights |
| Light Aqua | #4CC3CA | Accent elements, progress indicators, secondary highlights |
| Soft Sand | #F2DC97 | Background accents, warm decorative elements |
| Light Yellow | #F7EF76 | Highlights, badges, playful details |
| Golden Yellow | #FCBD1E | Primary visual accents, rewards, XP, achievements |

### Color Application Guidelines

Use these colors as the foundation of the application's visual identity.

Suggested applications:

- Primary buttons: #04738D or #05A2AA
- Secondary buttons: #4CC3CA
- XP and reward highlights: #FCBD1E
- Achievement and special badges: #F7EF76
- Warm card backgrounds: #F2DC97
- Interactive highlights: #4CC3CA
- Navigation active states: #04738D

You may combine the main colors with suitable neutral colors such as white, off-white, charcoal, and light grey for readability and visual balance.

Important:
- Do not force all six colors into every component.
- Avoid excessive use of bright colors.
- Maintain sufficient text and background contrast.
- Use consistent color tokens across all pages.
- Keep the overall experience modern, friendly, clean, and visually cohesive.
- Ensure colors work well in both Indonesian and English interfaces.

## 7. ADD MORE ICONS & INTERACTIVE VISUAL ELEMENTS

The current web-app needs more visual engagement.

Please introduce more relevant icons and interactive visual elements throughout the application to make the experience feel more dynamic, intuitive, and enjoyable.

### Suggested Icon Applications

**User Dashboard**
- Level and XP icons.
- Reward and points icons.
- Achievement badges.
- Daily streak indicators.
- Notification icons.
- Progress and completion indicators.

**Quests & Missions**
- Location pins.
- Camera icons for photo missions.
- QR scan icons.
- Walking and activity icons.
- Timer and duration icons.
- Difficulty indicators.
- Reward icons.
- Checkpoint markers.

**Explore PIK**
- Destination category icons.
- Nature and lifestyle icons.
- Culinary icons.
- Culture and spiritual icons.
- Entertainment icons.
- Beach and sunset icons.
- Transportation and location icons.

**Leaderboard**
- Trophy icons.
- Medal icons.
- Ranking indicators.
- Level badges.

**Navigation**
- Clear PNG navigation icons for each main section.
- Active and inactive visual states.

**TauPIK**
- Chat icon.
- Suggested question icons.
- Quick-action shortcuts.
- Typing and loading indicators.

### Interactive UI Recommendations

Introduce appropriate micro-interactions such as:
- Hover effects on clickable cards.
- Subtle button animations.
- Animated XP progress bars.
- Interactive quest checkpoint indicators.
- Achievement unlock animations.
- Smooth carousel interactions.
- Visual feedback when users complete missions.
- Animated selection states for interest cards.
- Subtle notifications when users earn XP or rewards.

These interactions should improve usability and engagement, not distract users from the content.

### Icon Design Consistency

- Use a consistent icon style and visual weight.
- Prioritize the supplied PNG brand icons where required.
- For additional functional icons, use a consistent icon library or custom assets.
- Avoid mixing too many unrelated icon styles.
- Keep icons recognizable and easy to understand.
- Use the brand color palette for icon treatments where appropriate.
- Ensure all icons render correctly on mobile and desktop.

## 8. CENTRALIZED DESIGN SYSTEM & ASSET MANAGEMENT

Implement these updates through a centralized design system.

Create or update the following:

**Typography Tokens**
- Primary font: Roboto
- Heading weights
- Body weights
- Button weights
- Label weights

**Color Tokens**
- Primary: #04738D
- Secondary: #05A2AA
- Accent: #4CC3CA
- Warm Accent: #F2DC97
- Highlight: #F7EF76
- Reward Accent: #FCBD1E

**Brand Assets**
- Official TauPIK mascot: Attached Image 1
- Default user profile image: Attached Image 7
- Reusable background collection: Attached Images 2–6
- Navigation PNG icon collection: supplied PNG assets

Organize assets in a centralized location and reference them consistently across the application.

Future pages and features must automatically follow these design standards without requiring the same styling instructions to be repeated.

## 9. IMPLEMENTATION & QUALITY CHECK

Before making changes:
1. Inspect the existing project structure.
2. Identify all current logo, mascot, background, navigation icon, and font references.
3. Review the current global styling and design tokens.
4. Identify reusable components that should be updated centrally.

After implementation, verify:

- All pages use Roboto.
- All pages follow the updated color guidelines.
- The new TauPIK image is used consistently.
- The sun logo is used as the default user profile image.
- The two homepage sections use the selected background images.
- Navigation uses the supplied PNG icons.
- Additional icons are consistent throughout the app.
- Interactive elements work correctly.
- Images maintain their original proportions.
- The application remains responsive.
- Existing authentication, quest, mission, leaderboard, and TauPIK functionality is not broken.

FINAL INSTRUCTION:

This is a visual identity and UI/UX refinement of the existing PIK City Quest application.

Do not rebuild the application from scratch. Preserve all existing features, database connections, user progress, authentication, and functionality.

Prioritize consistency, usability, visual quality, and a cohesive brand identity across the entire application.
````

## A6. Quest & mission content update + mobile responsive design

````text
Let's continue to revise the home page.

PIK CITY QUEST – QUEST & MISSION CONTENT UPDATE + MOBILE RESPONSIVE DESIGN
Please update the existing PIK City Quest web-app by revising the destination, quest, and mission content based on the attached reference images and the destination list below.
This update should cover all relevant sections, including:

* Home Dashboard
* Explore PIK
* Quest Listing
* Mission Listing
* Quest Details
* Mission Details
* Destination Details
* Map and destination-related features

The objective is to make the quest and mission experience more relevant to the actual destinations in PIK, with accurate destination names, corresponding images, and engaging exploration activities.
1. UPDATE DESTINATION CONTENT & IMAGES
Use the attached images as the primary visual references for the destinations listed below.
There are four main areas in PIK:

1. PIK1
2. Golf Island
3. Riverwalk Island
4. PIK2

Under these areas, include the following destinations:
DESTINATION MASTER LIST

1. Aloha PIK2
2. Batavia PIK
3. By The Sea PIK
4. CBD Beachwalk Pier PIK2
5. Central Market PIK
6. Community Park PIK2
7. Cove at Batavia PIK
8. Dragon Point PIK2
9. Dreamville Beach Club PIK
10. East Coast PIK
11. Entertainment District PIK2
12. Fresh Market PIK
13. Greenbelt PIK2
14. Indonesia Design District (IDD) PIK2
15. Kota Belanda (La Riviera) PIK2
16. Land's End PIK2
17. Monumen Soekarno-Hatta
18. NICE PIK2
19. Orange Groves PIK2
20. PIK Avenue
21. Sedayu Indo Golf
22. Si Mian Fo (Riverwalk Island)
23. Sunset Pier PIK
24. Urban Farm PIK
25. Little Siam PIK2


Image Assignment Requirements

* Match each destination with its corresponding image in the attached reference.
* Use the correct destination image in all relevant cards and pages.
* Do not randomly assign images to destinations.
* Do not use the same image for different destinations unless the reference images explicitly indicate that they share the same visual.
* Preserve the original destination appearance and image proportions.
* Use high-quality, properly cropped images for both desktop and mobile.
* If a destination image is missing or cannot be identified, flag it as an asset requiring clarification instead of inventing or using an unrelated image.

The destination names must be written consistently throughout the application.
2. ORGANIZE DESTINATIONS UNDER THE FOUR MAIN PIK AREAS
Organize the destination master list into the four main areas:

* PIK1
* Golf Island
* Riverwalk Island
* PIK2

Use the attached reference images and existing project destination data to determine the correct area for each destination.
Do not assign a destination to an area based solely on assumptions from its name.
If the correct area is not clear from the supplied materials, flag it for verification before publishing.
Area Navigation
Users should be able to:

* Select one of the four PIK areas.
* Browse destinations within that area.
* View destination images and descriptions.
* Discover available quests and missions at each destination.
* Open the destination detail page.
* Access the official destination website where a verified URL is available.

3. REVISE ALL QUESTS & MISSIONS
Review the existing quest and mission content throughout the application.
Replace outdated, generic, duplicated, or unrelated content with destination-based quests and missions that are relevant to the updated destination master list.
Quest Structure
Create engaging quests that encourage users to explore multiple destinations or discover a particular theme across PIK.
Each quest should include:

* Quest name.
* Cover image.
* Short description.
* Related PIK area.
* Related destinations.
* Quest category.
* Difficulty level.
* Estimated completion time.
* Total checkpoints.
* Available XP or points.
* Quest type (Regular Quest or Special Quest).
* Completion requirements.

Mission Structure
Each quest may contain one or multiple missions, depending on its design.
Each mission should include:

* Mission name.
* Short description.
* Destination name.
* Destination image.
* Mission category.
* Instructions.
* Completion requirements.
* Available XP or points.
* Difficulty level.
* Estimated completion time.
* Mission status.

Mission Activity Ideas
Develop suitable activities based on the actual characteristics of each destination and the attached reference images.
Possible mission mechanics include:

* Destination Discovery: Visit a destination and discover its highlights.
* Landmark Hunt: Find and explore a recognizable landmark.
* Photo Challenge: Take a photo at a designated location.
* QR Code Scan: Scan a designated QR code at a participating destination.
* Culinary Explorer: Discover food and culinary experiences.
* Lifestyle Explorer: Explore lifestyle, shopping, and leisure destinations.
* Nature Explorer: Discover green spaces and outdoor destinations.
* Beach Explorer: Experience beachside destinations and activities.
* Culture & Heritage: Discover cultural and architectural highlights.

These are possible mission mechanics, not confirmed activities at every destination.
Only assign a mission mechanic when it is appropriate for the destination and supported by available destination information.
Do not invent operational facilities, QR codes, activities, access permissions, or visitor experiences that have not been verified.
4. QUEST & MISSION CONTENT DISTRIBUTION
Create a balanced selection of quests and missions across all four PIK areas.
Avoid making the entire experience focus on only one area or a small group of destinations.
Ensure that:

* All 24 destinations are represented in the destination discovery system.
* Destinations can be connected to relevant quests and missions.
* Some quests can cover multiple destinations.
* Some missions can focus on a single destination.
* Users can discover different types of experiences across PIK.
* Quest and mission recommendations remain relevant to the user's selected interests.
* Users who skipped interest selection can still access all available quests and missions.

Do not create unnecessary duplicate quests just to include every destination.
Prioritize a meaningful exploration experience over simply increasing the number of quests.
5. UPDATE HOMEPAGE CONTENT
Make sure the revised destination and quest data is reflected on the Home Dashboard.
Update the following sections:
Today's Missions

* Display actual available missions from the updated mission database.
* Show the correct destination name and corresponding image.
* Display mission rewards, difficulty, and status.
* Prioritize relevant missions based on availability and user interests.

Explore PIK

* Display the four main PIK areas.
* Include the correct destinations under each area.
* Use the corresponding destination images.
* Allow users to browse destinations and discover related missions.

Popular Quests

* Display relevant quests using the updated quest data.
* Use the correct cover images.
* Show quest difficulty, duration, checkpoints, and available rewards.
* Prioritize featured or popular quests based on actual data.

Current Quest

* Ensure active quests display the correct destination and mission information.
* Update checkpoint names and progress based on the revised quest structure.

6. CONTENT MANAGEMENT & BACKEND INTEGRATION
Make the destination, quest, and mission content manageable through the existing CMS or administrative system.
Where supported, allow administrators to:

* Add or edit destinations.
* Assign destinations to PIK areas.
* Upload and replace destination images.
* Create and edit quests.
* Add missions and checkpoints.
* Assign destinations to missions.
* Configure rewards and difficulty.
* Set quest and mission availability.
* Publish, unpublish, or archive content.

Use the existing database architecture wherever possible.
Do not create duplicate destination, quest, or mission records unnecessarily.
Preserve existing user progress where possible. If an existing quest or mission is replaced, do not silently erase users' completed records or XP history. Identify any required migration or mapping of old records to the revised content.
7. MOBILE RESPONSIVE DESIGN – REMOVE THE PHONE TEMPLATE
Please revise how the mobile version of PIK City Quest is displayed in the development preview and actual application.
Remove the phone device frame or phone mockup template entirely.
Instead, display the mobile version as the actual responsive web-app interface.
Requirements

* Do not place the mobile web-app inside a decorative smartphone frame.
* Do not show a phone outline, device bezel, or simulated phone container.
* Display the mobile page directly, using the available viewport.
* Make the web-app feel like a naturally designed mobile website or PWA.
* Ensure all content fills the available screen width appropriately.
* Maintain proper spacing and responsive image sizing.
* Keep buttons and interactive elements easy to tap.
* Use mobile-appropriate typography and layouts.
* Keep the bottom navigation properly positioned.
* Ensure the floating TauPIK button does not overlap important content or navigation.

Responsive Behavior
Mobile:

* Full-width mobile web-app layout.
* Single-column content where appropriate.
* Horizontal scrolling for destination and quest cards.
* Compact mission cards.
* Touch-friendly buttons and navigation.
* No phone mockup or decorative device frame.

Tablet:

* Adapt layouts to the available viewport.
* Use balanced grids where appropriate.

Desktop:

* Maintain the full desktop dashboard layout.
* Use wider content sections and appropriate multi-column layouts.

IMPORTANT:
This is a responsive web-app. The mobile version should look like the actual mobile interface, not a screenshot displayed inside a phone mockup.
8. GLOBAL DESIGN CONSISTENCY
Continue following the established PIK City Quest design guidelines:

* Primary font: Roboto.
* Main colors: #04738D, #05A2AA, #4CC3CA, #F2DC97, #F7EF76, and #FCBD1E.
* Use the official TauPIK mascot.
* Use the sun logo as the default generic user profile image.
* Use the approved background image library.
* Use the supplied PNG navigation icons.
* Maintain consistent icons, cards, badges, buttons, and interactive states.

All updated destination, quest, and mission pages must follow the existing global design system.
9. FINAL QUALITY CHECK
Before completing the update, verify:

1. All 24 destinations are included.
2. Each destination has the correct corresponding reference image.
3. All destinations are assigned to the correct PIK area based on verified information.
4. Quest and mission content reflects actual destination experiences.
5. No unrelated or duplicated content remains.
6. Quest and mission cards display accurate information.
7. All homepage sections use the revised content.
8. Destination pages and external links work correctly.
9. Existing user progress and XP records are preserved.
10. The mobile version displays without a phone template.
11. Mobile, tablet, and desktop layouts work correctly.
12. All updated pages follow the established PIK City Quest design guidelines.

FINAL INSTRUCTION:
Please prioritize content accuracy, destination relevance, and a cohesive exploration experience.
Use the attached images as the visual reference for destination imagery. Use verified existing project data for destination descriptions, locations, and area assignments.
Do not invent destination facts or claim that activities are available at a destination without supporting information.
Implement these updates within the existing PIK City Quest application without rebuilding its existing architecture or breaking current functionality.
````

## A7. Map page (fake interactive map) + quest/mission table (20 quests / 124 missions)

````text
For the map, please use an fake interactive map using this image.

As for the quest and missions, here is the list:

PIK CITY QUEST | QUEST & MISSION OPTIONS							
No.	Mission Option	Location	PIK Area	Mission Type	How It Works	Free / Paid	Points
QUEST 01 - PIK FIRST TIMER: THE ICON RUN [Explore] – Hit PIK's most iconic spots on your first visit.							
1.1	Gate of Pantjoran Check-in	Pantjoran PIK	Golf Island	Check-in	Go to the red gate / pagoda plaza and tap 'Check In' (GPS) or scan the QR standee.	Free	50
1.2	Batavia Canal Frame	Batavia PIK	Golf Island	Photo	Take a photo of the colonial-style buildings with the canal in frame and upload it in-app.	Free	100
1.3	White Sand Footprints	White Sand Beach (Pantai Pasir Putih)	PIK 2	Photo	Snap your footprints on the white sand and upload; GPS confirms you're on the beach.	Free	50
1.4	Land's End Horizon	Land's End	PIK 2	Photo	Upload a wide photo of the sea horizon taken at Land's End.	Free	100
1.5	Aloha Vibes Selfie	Aloha PIK	PIK 2	Photo	Take a selfie with the Hawaiian-themed beach decor and upload it.	Free	50
1.6	PIK Starter Trivia	Anywhere in PIK	Multi-Area	Quiz	Answer 10 quick questions about PIK in the app; score 7/10 or more to complete.	Free	50
QUEST 02 - GOLF ISLAND GRAND TOUR [Explore] – Walk Golf Island end to end and collect every stamp.							
2.1	Pantjoran Check-in	Pantjoran PIK	Golf Island	Check-in	Check in at the gate via GPS or QR.	Free	50
2.2	Central Market Eco Hunt	Central Market PIK	Golf Island	Explore & Discover	Find and photograph 3 green design features (greenery walls, open-air ventilation, recycling station, etc.).	Free	100
2.3	Seaside Stroll	By The Sea PIK	Golf Island	Photo	Walk the seaside fashion district and upload one photo with the sea in view.	Free	50
2.4	COVE Promenade Check-in	COVE at Batavia PIK	Golf Island	Check-in	Check in on the seaside promenade via GPS.	Free	50
2.5	Urban Farm Plant Bingo	Urban Farm PIK	Golf Island	Explore & Discover	Photograph 5 plants/vegetables from the in-app bingo card.	Free	100
2.6	Golf Island Stamp Rally	Pantjoran, Central Market, By The Sea, COVE, Urban Farm	Golf Island	Collection	Collect all 5 Golf Island stamps (GPS/QR) on the same day.	Free	250
QUEST 03 - RIVERWALK ISLAND RISING [Hidden Gems] – Discover PIK's newest island before the crowds do.							
3.1	Sunset Pier Golden Hour	Sunset Pier	Riverwalk Island	Photo	Upload a sunset photo taken at the pier between 17:00–18:45 WIB.	Free	150
3.2	Batavia Bridge Crossing	Batavia PIK (Golf Island ➜ Riverwalk side)	Riverwalk Island	Multi-Location	Check in on the Golf Island side, walk the bridge, then check in on the Riverwalk side within 60 minutes.	Free	150
3.3	Batavia Phase 2 Detail Hunt	Batavia PIK Phase 2	Riverwalk Island	Explore & Discover	Find and photograph 3 colonial-style details (shutters, lamps, arches) from the in-app list.	Free	100
3.4	Tian Fu Gong Temple Discovery	Kelenteng Tian Fu Gong	Riverwalk Island	Explore & Discover	Visit respectfully and answer 3 questions from the on-site info boards.	Free	100
3.5	Timezone High Score	Timezone Riverwalk Island	Riverwalk Island	Activity	Play any game and win 100+ e-tickets; upload a photo of your ticket balance.	Paid	100
3.6	Ride the Waves	Sea-Doo Can-Am PIK	Riverwalk Island	Activity	Complete a guided jet-ski session; staff scan your in-app QR.	Paid	250
QUEST 04 - PIK 2 COASTLINE EXPLORER [Explore] – Follow PIK 2's coastline from beach to canal to CBD.							
4.1	White Sand Beach Check-in	White Sand Beach	PIK 2	Check-in	Check in on the beach via GPS (entry free, parking only).	Free	50
4.2	Aloha Check-in	Aloha PIK	PIK 2	Check-in	Check in via GPS or QR standee.	Free	50
4.3	Land's End Horizon	Land's End	PIK 2	Photo	Upload a sea-horizon photo.	Free	100
4.4	La Riviera Canal Stroll	La Riviera PIK 2	PIK 2	Photo	Recreate a 'European getaway' shot by the canal using one of 3 in-app pose prompts.	Free	100
4.5	Proklamator Salute	Soekarno-Hatta Monument, CBD PIK 2	PIK 2	Photo	Take a respectful photo with the monument.	Free	100
4.6	Where River Meets Sea	Community Park PIK 2	PIK 2	Check-in	Check in where White Sand Beach meets the Tahang River.	Free	50
4.7	Miami Beach Walk	Miami Beach PIK 2	PIK 2	Photo	Walk the beachfront and upload one photo of the shoreline.	Free	50
QUEST 05 - TASTE OF PANTJORAN [Culinary] – Eat, discover and share at PIK's Chinese-Indonesian food hub.							
5.1	Legendary Bite	Pantjoran PIK F&B tenants	Golf Island	Culinary	Order any dish; enter the cashier's partner code or upload your receipt + food photo.	Paid	100
5.2	Traditional Drink or Snack	Pantjoran PIK F&B tenants	Golf Island	Culinary	Try a traditional drink or snack and upload a photo + receipt.	Paid	100
5.3	3-Stall Hop	Pantjoran PIK	Golf Island	Multi-Location	Buy something small from 3 different stalls in one visit; upload 3 receipts.	Paid	250
5.4	Guan Yin & Pagoda Discovery	Pantjoran PIK	Golf Island	Explore & Discover	Read the plaques at the pagoda and Guan Yin statue; answer 3 questions on-site.	Free	100
5.5	Pantjoran Food Flat-lay	Pantjoran PIK	Golf Island	Photo	Upload a flat-lay photo of your table spread.	Free	50
5.6	Share Your Pantjoran Feast	Pantjoran PIK	Golf Island	Social Sharing	Post on IG/TikTok with #PIKCityQuest #diPIKaja, tag @piktourism, submit the link.	Free	100
QUEST 06 - CROSS-ISLAND FOOD TRAIL [Culinary] – Eat your way across PIK's different areas.							
6.1	PIK 1 Food Row	Ruko Cordoba / Crown Golf, Jl. Marina Indah	PIK 1	Culinary	Eat at any outlet in the row; upload receipt + food photo.	Paid	100
6.2	Pantjoran Dish	Pantjoran PIK	Golf Island	Culinary	Order any dish; submit partner code or receipt.	Paid	100
6.3	East Coast Alfresco	East Coast By The Sea	Golf Island	Culinary	Dine al fresco by the sea; upload receipt + food photo.	Paid	100
6.4	Canal-side Dining	Batavia PIK	Riverwalk Island	Culinary	Eat at a Batavia PIK tenant; upload receipt.	Paid	100
6.5	Euroasia Eats	Euroasia PIK 2	PIK 2	Culinary	Eat at a Euroasia culinary spot; upload receipt.	Paid	100
6.6	Beachfront Bite	Aloha PIK / Land's End	PIK 2	Culinary	Grab a beachfront snack or drink; upload receipt + photo.	Paid	100
6.7	4-Area Food Master	Any 4 areas	Multi-Area	Multi-Location	Collect food stamps from 4 different PIK areas within 7 days.	Paid	400
QUEST 07 - HIDDEN GEMS OF PIK [Hidden Gems] – Go beyond the hotspots to PIK's lesser-known spots.							
7.1	Mangrove Trail Discovery	TWA Mangrove Angke Kapuk	PIK 1	Explore & Discover	Walk the boardwalk and answer 3 questions from the info boards.	Paid	150
7.2	Greenbelt Birdspotter	Greenbelt PIK 2	PIK 2	Explore & Discover	Photograph 3 different birds and identify one from the in-app bird guide.	Free	150
7.3	Greenbelt Boat Ride	Greenbelt PIK 2	PIK 2	Activity	Take a boat ride on the Greenbelt river; upload a photo from the boat.	Paid	100
7.4	Urban Farm Plant Bingo	Urban Farm PIK	Golf Island	Explore & Discover	Photograph 5 plants from the bingo card.	Free	100
7.5	Tian Fu Gong Temple Discovery	Kelenteng Tian Fu Gong	Riverwalk Island	Explore & Discover	Visit respectfully and answer 3 on-site questions.	Free	100
7.6	IDD Design Hunt	Indonesia Design District	PIK 2	Explore & Discover	Photograph 4 items from the design list (e.g., rattan furniture by a local brand).	Free	150
QUEST 08 - SUNSET CHASER [Lifestyle] – Chase golden hour at PIK's best waterfronts.							
8.1	Sunset Pier Sunset	Sunset Pier	Riverwalk Island	Photo	Upload a sunset photo between 17:00–18:45 WIB.	Free	150
8.2	Land's End Sunset	Land's End	PIK 2	Photo	Upload a sunset photo between 17:00–18:45 WIB.	Free	150
8.3	Aloha Sunset	Aloha PIK	PIK 2	Photo	Upload a sunset photo between 17:00–18:45 WIB.	Free	150
8.4	White Sand Silhouette	White Sand Beach	PIK 2	Photo	Upload a silhouette photo against the sunset.	Free	100
8.5	COVE Seaside Dusk	COVE at Batavia PIK	Golf Island	Photo	Upload a dusk photo from the COVE promenade.	Free	100
8.6	Sunset Triple Crown	Sunset Pier + Land's End + Aloha	Multi-Area	Multi-Location	Complete sunset photos at all 3 locations within 30 days.	Free	400
QUEST 09 - PIK AFTER DARK [Lifestyle] – PIK's evening entertainment and night views.							
9.1	COVE Fountain Show	COVE at Batavia PIK	Golf Island	Event	Attend the Sat/Sun 19:00 WIB fountain show; scan the event QR between 18:45–19:30.	Free	150
9.2	Batavia Night Lights	Batavia PIK	Golf Island	Photo	Upload a night photo of the canal and lit-up buildings.	Free	100
9.3	Night Bridge Crossing	Batavia PIK bridge	Riverwalk Island	Multi-Location	Check in on both sides of the bridge after 19:00 within 60 minutes.	Free	150
9.4	Timezone Game Night	Timezone Riverwalk Island	Riverwalk Island	Activity	Play and win 100+ e-tickets; upload proof.	Paid	100
9.5	Late-Night Eats	Any PIK F&B open after 22:00	Multi-Area	Culinary	Eat after 22:00 and upload a receipt showing the time.	Paid	100
9.6	Share Your PIK Night	Any	Multi-Area	Social Sharing	Post a night-time PIK photo/reel with the campaign tags and submit the link.	Free	100
QUEST 10 - LITTLE EXPLORERS FAMILY DAY [Family] – Kid-friendly missions for a family day out.							
10.1	Urban Farm Plant Bingo	Urban Farm PIK	Golf Island	Explore & Discover	Kids find and photograph 5 plants from the bingo card.	Free	100
10.2	Sandcastle Builder	White Sand Beach	PIK 2	Activity	Build a sandcastle together; upload a family photo with it.	Free	100
10.3	Family Footprints	White Sand Beach	PIK 2	Photo	Upload a photo of everyone's footprints in the sand.	Free	50
10.4	Timezone Family Challenge	Timezone Riverwalk Island	Riverwalk Island	Activity	Play together and win 100+ e-tickets; upload proof.	Paid	100
10.5	Greenbelt Family Ride	Greenbelt PIK 2	PIK 2	Activity	Cycle or walk together between the start and finish checkpoints (scan QR A and QR B).	Free	150
10.6	Mangrove Junior Ranger	TWA Mangrove Angke Kapuk	PIK 1	Explore & Discover	Walk the boardwalk and answer 3 kid-friendly questions.	Paid	150
10.7	Family Trivia	Anywhere in PIK	Multi-Area	Quiz	Answer 10 family-friendly PIK questions; score 7+.	Free	50
QUEST 11 - PAWS AROUND PIK [Pet-Friendly] – Missions you can do with your pet.							
11.1	Pawsome Beach Day	Aloha PIK (pet-friendly)	PIK 2	Photo	Upload a photo of your leashed pet at Aloha PIK.	Free	100
11.2	Greenbelt Pet Walk	Greenbelt PIK 2	PIK 2	Activity	Walk your pet between the start and finish checkpoints (scan QR A and QR B).	Free	150
11.3	Café with My Anabul	Pet-friendly café (e.g., Via Social Bistro, IDD)	PIK 2	Culinary	Order at a listed pet-friendly venue; upload a pet photo + receipt.	Paid	100
11.4	Paw Pals Meet-up	Any pet-friendly spot	Multi-Area	Photo	Upload a photo of your pet with a new pet friend (with the other owner's OK).	Free	50
11.5	Share Your Pet's PIK Day	Any	Multi-Area	Social Sharing	Post your pet's PIK moment with the campaign tags and submit the link.	Free	100
QUEST 12 - HERITAGE & HARMONY TRAIL [Culture] – Explore PIK's cultural and faith landmarks respectfully.							
12.1	Guan Yin & Pagoda Discovery	Pantjoran PIK	Golf Island	Explore & Discover	Answer 3 questions from the plaques at the pagoda and Guan Yin statue.	Free	100
12.2	Colonial Batavia Details	Batavia PIK	Golf Island	Explore & Discover	Photograph 3 colonial-style architectural details from the in-app list.	Free	100
12.3	Tian Fu Gong Temple	Kelenteng Tian Fu Gong	Riverwalk Island	Explore & Discover	Visit respectfully and answer 3 questions.	Free	100
12.4	Taman Doa Our Lady of Akita	Next to Euroasia, PIK 2	PIK 2	Explore & Discover	Visit quietly and answer 2 questions (e.g., how many Stations of the Cross).	Free	100
12.5	Taman Doa Hati Tersuci Maria	La Riviera PIK 2	PIK 2	Check-in	Check in quietly at the prayer garden (no photos during worship).	Free	50
12.6	Tzu Chi Center Visit	Tzu Chi Center	PIK 1	Explore & Discover	Visit the public areas and answer 2 questions.	Free	100
12.7	Proklamator Salute	Soekarno-Hatta Monument	PIK 2	Photo	Take a respectful photo with the monument.	Free	100
12.8	Heritage Master Quiz	Anywhere in PIK	Multi-Area	Quiz	Score 8/10+ on the advanced heritage quiz.	Free	150
QUEST 13 - GREEN PIK ECO EXPLORER [Adventure] – Nature, wildlife and sustainability missions.							
13.1	Mangrove Trail Discovery	TWA Mangrove Angke Kapuk	PIK 1	Explore & Discover	Walk the boardwalk and answer 3 questions.	Paid	150
13.2	Plant a Mangrove	TWA Mangrove Angke Kapuk	PIK 1	Activity	Join a planting package; upload a photo of your seedling + receipt.	Paid	250
13.3	Greenbelt Active Loop	Greenbelt PIK 2	PIK 2	Activity	Jog/cycle/walk ~2 km between QR A and QR B (15–60 min).	Free	150
13.4	Greenbelt Birdspotter	Greenbelt PIK 2	PIK 2	Explore & Discover	Photograph 3 different birds.	Free	150
13.5	Central Market Eco Hunt	Central Market PIK	Golf Island	Explore & Discover	Photograph 3 green design features.	Free	100
13.6	Mini Beach Clean-up	White Sand Beach	PIK 2	Activity	Pick up 10 pieces of litter; upload before/after photos.	Free	150
13.7	Bring Your Own Bottle	Any PIK destination	Multi-Area	Photo	Upload a photo of your reusable bottle or bag at any PIK destination.	Free	50
QUEST 14 - LIFESTYLE & DESIGN ROUTE [Lifestyle] – Shop, dine and get inspired.							
14.1	IDD Design Hunt	Indonesia Design District	PIK 2	Explore & Discover	Photograph 4 items from the design list.	Free	150
14.2	Seaside Fashion Stroll	By The Sea PIK	Golf Island	Photo	Upload your best OOTD photo in the fashion district.	Free	50
14.3	Central Market Find	Central Market PIK	Golf Island	Explore & Discover	Photograph 3 eco-friendly or local products you discover.	Free	100
14.4	PIK Avenue Check-in	PIK Avenue Mall	PIK 1	Check-in	Scan the rotating QR at the concierge.	Free	50
14.5	Canal Café Break	La Riviera PIK 2	PIK 2	Culinary	Have a drink at a canal-side café; upload receipt + photo.	Paid	100
14.6	Orange Groves Chill	Orange Groves PIK 2	PIK 2	Check-in	Check in at the open-air venue.	Free	50
QUEST 15 - WEEKEND WARRIOR [Weekend & Seasonal] – Make PIK your weekend habit.							
15.1	Weekend Streak	Any PIK destination	Multi-Area	Collection	Complete at least one mission on 3 consecutive weekends.	Free	250
15.2	COVE Fountain Show	COVE at Batavia PIK	Golf Island	Event	Attend the Sat/Sun 19:00 show; scan the event QR.	Free	150
15.3	Saturday Greenbelt Loop	Greenbelt PIK 2	PIK 2	Activity	Do the ~2 km loop between QR A and QR B on a weekend.	Free	150
15.4	Weekend Wave Ride	Sea-Doo Can-Am PIK	Riverwalk Island	Activity	Complete a guided jet-ski session on a weekend.	Paid	250
15.5	Weekend Brunch	Any PIK café	Multi-Area	Culinary	Have brunch on Sat/Sun before 13:00; upload receipt.	Paid	100
15.6	Weekly Share	Any	Multi-Area	Social Sharing	Post your weekend in PIK with the campaign tags and submit the link.	Free	100
QUEST 16 - ISLAND ESCAPE: THOUSAND ISLANDS [Island Escape] – Extend your PIK trip to Kepulauan Seribu (boat partner needed).							
16.1	Island Boarding Pass	Partner boat departure pier	Kepulauan Seribu	Check-in	Scan the operator's boarding QR before departure.	Paid	150
16.2	Onrust Heritage Ruins	Pulau Onrust	Kepulauan Seribu	Explore & Discover	Explore the Dutch colonial ruins; answer 3 questions.	Paid	250
16.3	Reef Snorkel	Pulau Pari / Pulau Pramuka	Kepulauan Seribu	Activity	Complete a guided snorkel; the guide scans your QR.	Paid	250
16.4	Bidadari Beach Day	Pulau Bidadari	Kepulauan Seribu	Photo	Upload a beach photo from Pulau Bidadari.	Paid	150
16.5	Turtle Conservation Visit	Pulau Pramuka	Kepulauan Seribu	Explore & Discover	Visit the turtle conservation area; answer 2 questions.	Paid	150
16.6	Love Bridge Crossing	Pulau Tidung	Kepulauan Seribu	Photo	Upload a photo on the bridge linking Tidung Besar and Tidung Kecil.	Paid	150
QUEST 17 - MERDEKA IN PIK (AUGUST) [Events] – Seasonal Independence Day missions.							
17.1	Proklamator Salute	Soekarno-Hatta Monument	PIK 2	Photo	Take a respectful photo with the monument in red & white.	Free	100
17.2	PIK Merdeka Fest	Community Park PIK 2 / event venue	PIK 2	Event	Attend the event and scan the booth QR.	Free	250
17.3	Lomba 17-an	Merdeka Fest venue	PIK 2	Activity	Join one traditional game (sack race, krupuk eating); booth staff confirm.	Free	100
17.4	Merdeka Trivia	Anywhere in PIK	Multi-Area	Quiz	Answer 10 Independence Day questions; score 7+.	Free	50
17.5	Red & White OOTD	Any PIK destination	Multi-Area	Photo	Upload a red-and-white outfit photo at any PIK landmark.	Free	50
17.6	Share Your Merdeka	Any	Multi-Area	Social Sharing	Post your Merdeka moment with the campaign tags.	Free	100
QUEST 18 - IMLEK & CAP GO MEH AT PANTJORAN [Events] – Seasonal Chinese New Year missions.							
18.1	Lantern Hunt	Pantjoran PIK	Golf Island	Multi-Location	Find 5 marked lantern installations; scan the QR at each.	Free	150
18.2	Barongsai Show	Pantjoran PIK	Golf Island	Event	Watch a lion dance and scan the event QR during the show.	Free	250
18.3	Festive Treat	Pantjoran PIK F&B tenants	Golf Island	Culinary	Try a Chinese New Year treat (e.g., kue keranjang); upload receipt.	Paid	100
18.4	Red Outfit Photo	Pantjoran PIK	Golf Island	Photo	Upload a photo in red with the festive decorations.	Free	50
18.5	Angpao Hunt	Participating Pantjoran tenants	Golf Island	Collection	Scan angpao QR codes at 3 participating tenants to enter a raffle.	Free	150
QUEST 19 - FESTIVE PIK YEAR-END [Weekend & Seasonal] – Holiday-season missions (Dec – early Jan).							
19.1	Festive Lights Hunt	3 installations across PIK	Multi-Area	Multi-Location	Photograph 3 festive installations in at least 2 areas.	Free	150
19.2	Christmas Tree Photo	Any PIK destination	Multi-Area	Photo	Upload a photo with a holiday tree at any PIK destination.	Free	50
19.3	Holiday Fountain Show	COVE at Batavia PIK	Golf Island	Event	Attend a weekend fountain show during the holidays; scan the QR.	Free	150
19.4	Year-End Beach Day	White Sand Beach	PIK 2	Check-in	Check in at the beach during the holiday season.	Free	50
19.5	Countdown Night	Announced countdown venue	Multi-Area	Event	Attend the New Year's Eve event and scan the event QR.	Free	250
19.6	Share Your Holiday	Any	Multi-Area	Social Sharing	Post your holiday moment in PIK with the campaign tags.	Free	100
QUEST 20 - PIK LEGEND: ULTIMATE EXPLORER [Explore] – The endgame quest for super-fans.							
20.1	Five-Area Passport	PIK 1, Golf Island, Riverwalk Island, PIK 2	Multi-Area	Collection	Earn one stamp in each area within 60 days (Kepulauan Seribu = bonus).	Free	400
20.2	Sunset Triple Crown	Sunset Pier + Land's End + Aloha	Multi-Area	Multi-Location	Sunset photos at all 3 spots within 30 days.	Free	400
20.3	4-Area Food Master	Any 4 areas	Multi-Area	Multi-Location	Food stamps from 4 areas within 7 days.	Paid	400
20.4	Golf Island Stamp Rally	5 Golf Island destinations	Golf Island	Collection	All 5 Golf Island stamps in one day.	Free	250
20.5	Heritage Master Quiz	Anywhere in PIK	Multi-Area	Quiz	Score 8/10+ on the advanced heritage quiz.	Free	150
20.6	Quest Collector	Any	Multi-Area	Collection	Complete any 5 other quests.	Free	400
````

## A8. Language settings + Quest Discovery page

````text
# PIK CITY QUEST – LANGUAGE SETTINGS UPDATE & QUEST DISCOVERY PAGE

Please implement the following updates to the existing PIK City Quest web-app.

# PART 1. GLOBAL LANGUAGE SETTINGS UPDATE

## 1. Minimize the Language Switcher

Please redesign the current ID | EN language switcher located at the top-right corner.

Requirements:
- Make the language switcher smaller and more compact.
- Keep it positioned at the top-right corner.
- Use a simple, clean design that does not compete with the main page content.
- Consider a compact dropdown or minimal segmented selector.
- Maintain clear visual feedback for the currently selected language.
- Ensure it remains accessible on desktop and mobile.

## 2. Set English as the Default Language

Change the default language of the entire PIK City Quest web-app to English (EN).

Requirements:
- English must be displayed by default for new users and first-time visitors.
- Indonesian (ID) remains available through the language switcher.
- Users can manually change their preferred language at any time.
- Save the user's language preference and maintain it across pages and sessions.
- If an existing user has already selected Indonesian, preserve that preference rather than automatically resetting it to English.
- Apply the language setting consistently to all existing and future pages, including:
  - Login page.
  - Onboarding pages.
  - Home Dashboard.
  - Quest page.
  - Mission pages.
  - Destination pages.
  - Map.
  - Leaderboard.
  - Profile.
  - TauPIK interface.
  - Notifications and system messages.

Use the existing centralized localization system. Do not hardcode translations separately into individual components.

---

# PART 2. QUEST DISCOVERY PAGE

## PROJECT OBJECTIVE

Create a dedicated Quest page where users can discover, browse, filter, select, and manage their quests.

The page should encourage users to explore different destinations and experiences across PIK through structured exploration routes and gamified challenges.

The experience should feel like a combination of a travel discovery platform and an adventure quest application.

Design it to appeal to families, teenagers, young adults, and adults.

The Quest page must be fully connected to the existing quest, mission, destination, user progress, and admin management systems.

---

# A. PIK CITY QUEST LANDING PAGE

Create a dedicated landing section at the top of the Quest page.

### Main Heading

"Your Quests"

### Supporting Description

"Choose your adventure across PIK today."

### Primary CTA

"START YOUR QUEST"

When clicked, direct users to the available quest discovery section or the quest selection interface.

### Visual Direction – PIK Adventure Route

Include a prominent visual representation of PIK with quest destinations connected through an exploration route.

The visual should communicate:
- Exploration.
- Adventure.
- Destination discovery.
- Multiple stops and checkpoints.
- Journey progression across PIK.

Possible visual treatments:
- Illustrated map of PIK with destination markers.
- A route connecting multiple landmarks.
- Quest checkpoints represented by pins or badges.
- Different destination icons representing activities and experiences.
- A visual journey from the starting point to the final destination.

Use the existing PIK destination images and verified location data wherever available.

The map or route visual should be interactive where supported. Users should be able to discover destinations or preview quest routes by interacting with the markers.

IMPORTANT:
Do not invent geographical positions, routes, or distances. Use verified destination coordinates and actual route data where available.

---

# B. QUEST CATEGORIES & FILTERS

Create an organized quest browsing section.

### Section Heading

"Explore All Quests"

Supporting description:

"Find an adventure that matches your interests, schedule, and exploration style."

## 1. Quest Types

Organize all quests into two primary types.

### SPECIAL QUEST

Special Quests are limited-time experiences that appear during specific campaigns, seasonal periods, or events.

Examples:
- Seasonal campaigns.
- Holiday-themed quests.
- Event-based quests.
- Limited-time collaborations.
- Promotional quests.

Requirements:
- Display a clear SPECIAL QUEST label.
- Show the availability period or expiration date.
- Highlight limited-time availability where appropriate.
- Automatically update availability according to the administrator's scheduling settings.
- Hide or archive expired quests according to the CMS configuration.

### REGULAR QUEST

Regular Quests are ongoing exploration experiences that users can access throughout their availability period.

Examples:
- Long-term quests.
- Destination discovery quests.
- Area exploration quests.
- General tourism experiences.

Requirements:
- Display a REGULAR QUEST label.
- Make published and active quests discoverable.
- Support different areas, destinations, and difficulty levels.

## 2. Quest Status

Support the following quest statuses:

- AVAILABLE – Published and available for users to start.
- ONGOING – Already started by the user but not yet completed.
- COMPLETED – Successfully completed by the user.
- UPCOMING – Published or scheduled but not yet available.

Important:
Quest status must be calculated based on the user's individual progress and the quest's actual availability schedule.

For example:
- A quest can be AVAILABLE for one user.
- The same quest can be ONGOING for another user.
- The same quest can be COMPLETED for another user.

Do not treat these as mutually exclusive global quest statuses.

## 3. Additional Filters

Allow users to filter quests using the following criteria.

### Difficulty
- Easy
- Medium
- Hard
- Expert

### Duration
- Under 1 hour
- 1–2 hours
- 2–4 hours
- Half-day
- Full-day

### Area
- PIK1
- Golf Island
- Riverwalk Island
- PIK2

Area coverage should be determined by the destinations included in the quest's mission route.

### Quest Type
- All
- Regular
- Special

### Quest Status
- All
- Available
- Ongoing
- Completed
- Upcoming

## 4. Filter Interaction

Requirements:
- Users can combine multiple filters.
- Provide a clear active-filter indicator.
- Include a RESET FILTER option.
- Display the number of matching quests.
- Update quest results immediately when filters change.
- Ensure filtering works on both desktop and mobile.
- On mobile, display filters through a compact filter button that opens a drawer or bottom sheet.
- Keep the most frequently used filters easily accessible.

Include a search bar so users can search by quest name, destination, or keyword.

---

# C. CHOOSE YOUR QUEST

Create a dedicated quest selection section or page titled:

"CHOOSE YOUR QUEST"

This is where users browse available quest formats and select the adventure they want to complete.

### Quest Card Layout

Use a horizontal card layout:

- Quest cover image on the LEFT.
- Quest information on the RIGHT.

This is the preferred layout because it allows users to browse more quests without taking up excessive vertical space.

### Quest Card Information

Each quest card must display:

1. Quest cover image.
2. Quest name.
3. Short description.
4. Quest type label (SPECIAL QUEST / REGULAR QUEST).
5. Quest status.
6. Starting point.
7. Ending point.
8. Number of destinations or checkpoints.
9. Estimated duration.
10. Difficulty level.
11. Total available XP or points.
12. Area coverage.
13. CTA: VIEW QUEST.

Use clear icons for:
- Starting location.
- Final destination.
- Duration.
- Difficulty.
- Checkpoints.
- Rewards.

Make the most important information easy to scan.

### Example Quest Formats

The following are examples of possible quest formats:

**QUEST A – PIK DISCOVERY QUEST**
- Start: Pantjoran PIK
- End: Little Siam PIK2

**QUEST B – PIK2 EXPLORER**
- Start: Dermaga CBD Beachwalk PIK2
- End: Little Siam PIK2

**QUEST C – PIK WEEKEND QUEST**
- Start: Aloha
- End: Land's End

IMPORTANT:
These examples are for reference only. Do not hard-code these quests into the application.

All quests must be dynamically generated from the existing quest management system and database.

The administrator must be able to create unlimited quest formats without requiring developer assistance.

---

# D. QUEST DETAIL PAGE

When users click "VIEW QUEST", open a dedicated Quest Detail page.

Display:

### Quest Overview
- Quest name.
- Cover image.
- Description.
- Quest type.
- Difficulty.
- Estimated duration.
- Total available XP or points.
- Starting point.
- Ending point.
- Area coverage.
- Number of checkpoints.

### Quest Route
Display a visual route showing:
- Starting destination.
- All participating destinations.
- Mission checkpoints in the correct sequence.
- Final destination.

Where actual route information is available, display the route on an interactive map.

### Mission Sequence
Show all missions included in the quest in the correct order.

Each mission preview should include:
- Mission name.
- Destination.
- Short description.
- Mission type.
- Reward.
- Completion requirements.
- Locked or unlocked status, where applicable.

### Primary CTA

"START THIS QUEST"

When clicked:
- Create the user's quest progress record.
- Mark the quest as ONGOING for that user.
- Direct the user to the first mission or checkpoint.
- Prevent duplicate active quest records if the user has already started the same quest.

If the user has already started the quest, replace the CTA with:

"CONTINUE QUEST"

If the quest is completed and replay is allowed, display:

"REPLAY QUEST"

If the quest is upcoming, show its availability date and disable the start action.

---

# E. ADMIN DASHBOARD – UNLIMITED QUEST CREATION

The administrator must be able to create and manage unlimited quest formats through the existing admin dashboard.

Do not limit the system to the three example quests provided above.

Each quest must support the following configurable fields:

### Basic Information
- Quest ID (automatically generated and unique).
- Quest name.
- Description.
- Cover image.
- Quest type.
- Difficulty level.

### Route & Destination Information
- Starting point.
- Ending point.
- Participating destinations.
- Mission sequence.
- Route order.
- Area coverage, calculated from the participating destinations.

### Quest Details
- Estimated duration.
- Total available XP or points.
- Rewards.
- Number of checkpoints.
- Unlock conditions.
- Quest completion rules.

### Availability & Publishing
- Start date.
- End date.
- Active / inactive status.
- Draft / published status.
- Scheduled publishing.
- Featured quest setting.

### Administrative Actions

Administrators must be able to:
- Create new quests.
- Duplicate existing quests.
- Edit quests.
- Add or remove participating destinations.
- Reorder missions and checkpoints.
- Configure rewards.
- Set quest availability.
- Preview quests before publishing.
- Publish or unpublish quests.
- Schedule seasonal and event-based quests.
- Deactivate or archive quests.

All of these actions must be manageable through the admin dashboard without developer assistance.

### Dynamic Mission Assignment

Each quest must support multiple missions.

Administrators should be able to:
- Select existing missions from the mission database.
- Create new missions where authorized.
- Assign missions to a quest.
- Reorder mission sequences.
- Set mission dependencies.
- Configure whether missions must be completed sequentially or can be completed independently.

Do not create duplicate mission or destination records when assigning existing content to a quest.

---

# F. QUEST PROGRESS & USER EXPERIENCE

Connect the Quest page to the existing user gamification system.

Each user must have individual quest progress.

Track:
- User ID.
- Quest ID.
- Quest status.
- Start date.
- Completion date.
- Current mission.
- Completed missions.
- Total missions.
- XP earned.
- Points earned.
- Reward status.

Ensure that:
- Users can continue quests they have already started.
- Completed quests remain visible in the user's history.
- Users cannot receive duplicate rewards unless replay rewards are explicitly allowed.
- Quest progress is saved when users leave the page.
- Quest availability is checked before starting.
- Quest completion rules are validated by the backend.

---

# G. DESIGN & RESPONSIVE LAYOUT

Follow the existing PIK City Quest global design guidelines.

### Typography
- Use Roboto throughout the page.

### Brand Colors
- #04738D
- #05A2AA
- #4CC3CA
- #F2DC97
- #F7EF76
- #FCBD1E

### Visual Direction
- Modern.
- Adventure-inspired.
- Playful but not childish.
- Premium travel discovery experience.
- Image-led design.
- Clear gamification elements.
- Interactive map and destination markers.

### Quest Card Design

Desktop:
- Image on the left.
- Quest information on the right.
- Use a compact horizontal layout.
- Keep cards consistent in height where practical.
- Make the entire card easy to navigate without creating conflicting clickable elements.

Mobile:
- Display the image on the left and information on the right where space permits.
- Use compact typography and simplified metadata.
- If the viewport is too narrow, adapt gracefully to a stacked layout.
- Keep the quest name, status, reward, and CTA visible.
- Do not use a phone mockup or phone device frame.
- Display the actual responsive mobile web-app interface.

### Interactive Elements
Include:
- Hover effects.
- Active filter states.
- Animated quest progress indicators.
- Destination pins.
- Quest type badges.
- Difficulty indicators.
- Reward icons.
- Smooth carousel or card transitions where appropriate.

Avoid excessive animation and unnecessary visual clutter.

---

# H. BILINGUAL SUPPORT

Support both English and Indonesian.

Default language: English (EN).

All page content, quest information, filters, buttons, status labels, notifications, and empty states must support Indonesian and English through the centralized localization system.

The user's saved language preference must be respected.

Suggested UI labels:

| English | Indonesian |
|---|---|
| Your Quests | Quest Kamu |
| Choose your adventure across PIK today. | Pilih petualanganmu di PIK hari ini. |
| Start Your Quest | Mulai Quest |
| Explore All Quests | Jelajahi Semua Quest |
| Choose Your Quest | Pilih Quest Kamu |
| View Quest | Lihat Quest |
| Continue Quest | Lanjutkan Quest |
| Available | Tersedia |
| Ongoing | Sedang Berlangsung |
| Completed | Selesai |
| Upcoming | Segera Hadir |
| Regular Quest | Quest Reguler |
| Special Quest | Quest Spesial |
| Reset Filter | Reset Filter |

Quest names and descriptions should use their actual approved translations where available.

---

# I. TECHNICAL REQUIREMENTS & ACCEPTANCE CRITERIA

Before development, inspect the existing project architecture, database schema, routing, quest engine, mission system, destination database, and admin dashboard.

Reuse existing functionality wherever possible.

The Quest page is complete when:

1. The language switcher is compact.
2. English is the default language for new users.
3. Existing user language preferences are preserved.
4. The Quest landing page displays the correct heading and CTA.
5. The PIK route visual uses verified destination and route information.
6. Regular and Special Quests are clearly categorized.
7. Quest statuses are displayed according to availability and individual user progress.
8. All specified filters work individually and in combination.
9. Search works across quest names and destinations.
10. Quest cards use the horizontal image-left, information-right layout.
11. Users can view quest details.
12. Users can start and continue quests.
13. Quest progress is saved correctly.
14. Administrators can create unlimited quest formats.
15. Administrators can manage missions and destination sequences.
16. Quest availability and scheduling work correctly.
17. Existing user progress and rewards are preserved.
18. The page is responsive on mobile, tablet, and desktop.
19. The mobile version displays without a phone template.
20. All features are integrated with the existing backend.

FINAL DEVELOPMENT INSTRUCTION:

Build this as a fully functional Quest discovery and management experience, not a static mockup.

Do not hard-code sample quests, routes, rewards, or destinations.

Use dynamic database records and the existing admin dashboard to manage all quest content.

Preserve the existing PIK City Quest architecture, design system, authentication, gamification rules, and user progress.

Other additional request:

1. Separate quest status from quest availability. A quest can be globally available but individually ongoing or completed. This is important for a multi-user system.
2. Use one quest with multiple missions. For example, PIK Discovery Quest can have five destination checkpoints. This keeps the system scalable instead of creating a separate quest for every single activity.
3. Keep the quest card compact. The horizontal layout is a good choice because users can scan more quests without excessive scrolling.
````

## A9a. Additional gamification features & app enhancement (Passport, Daily Check-In, Achievements, Moments, Discovery Map, Friends)

````text
PIK CITY QUEST – ADDITIONAL GAMIFICATION FEATURES & APP ENHANCEMENT
PROJECT OBJECTIVE
Enhance the existing PIK City Quest web app by introducing additional gamification, personalization, exploration, and social features to make the overall experience more interactive, rewarding, and engaging.
The goal is to transform PIK City Quest from a conventional quest-completion platform into a more immersive destination exploration experience where users can:

* Explore more destinations in PIK.
* Earn XP through regular engagement.
* Collect personal achievements and travel memories.
* Track their exploration progress.
* Compete and interact with friends.
* Discover new activities and destinations.

IMPORTANT: Implement these features directly into the existing application. Do not create a separate application or rebuild existing functionality from scratch.
Before implementation:

1. Inspect the existing application structure, components, database schema, authentication, user profile, XP system, quest engine, destination database, map integration, and admin dashboard.
2. Reuse existing components, data structures, and backend services wherever possible.
3. Avoid creating duplicate XP, user, destination, quest, or reward systems.
4. Preserve all existing user accounts, XP balances, quest progress, achievements, and preferences.
5. Ensure all new features are fully functional and connected to the backend, not just static UI mockups.
6. Identify any external integrations, database migrations, permissions, or infrastructure requirements before implementing them.

FEATURE 1: MY PIK PASSPORT
Placement: Profile Page
Create a dedicated My PIK Passport section inside the user's Profile page.
A. Concept
My PIK Passport is a digital travel passport that records the destinations users have explored throughout PIK.
Users can collect digital destination stamps as they visit participating destinations and complete eligible missions or quests.
The experience should resemble a modern digital travel passport, with collectible stamps, destination information, and exploration progress.
B. Passport Overview
Display:

* Passport title: MY PIK PASSPORT
* Total destinations visited.
* Total destination stamps collected.
* Overall exploration progress.
* Number of PIK areas explored.
* Recent passport stamps.

Show exploration progress across four main PIK areas:

* PIK1
* Golf Island
* Riverwalk Island
* PIK2

C. Destination Stamp Collection
Each eligible destination should have its own unique digital stamp.
When a user successfully completes a qualifying visit or mission:

1. Validate the user's eligibility using the existing mission-completion or QR verification system.
2. Unlock the corresponding destination stamp.
3. Save the stamp to the user's passport.
4. Display a successful collection animation.
5. Show the destination name, area, and collection date.

Users should not be able to unlock stamps simply by clicking a destination marker.
If the existing app does not yet support verified destination visits, identify the required verification mechanism before enabling stamp collection.
D. Passport Interface
Create a visually engaging passport interface with:

* A passport cover.
* Individual destination stamp cards.
* Collected and uncollected stamp states.
* Destination name and area.
* Collection date.
* Exploration progress indicator.

Uncollected destinations should appear as locked or faded stamps, giving users a reason to explore more.
Allow users to switch between:

* All Destinations
* PIK1
* Golf Island
* Riverwalk Island
* PIK2

E. Completion Milestones
Introduce optional exploration milestones, such as:

* First Destination Visited.
* First PIK Area Completed.
* Explore 5 Destinations.
* Explore All Four PIK Areas.
* Complete the PIK Passport.

Milestones should be configurable by the admin.
Completing a milestone may unlock an achievement badge or an additional reward if configured.
F. Backend & Admin Requirements
Admin should be able to:

* Create and edit destination stamps.
* Assign stamps to existing destinations.
* Upload stamp artwork.
* Configure stamp unlocking requirements.
* Configure area completion milestones.
* Enable or disable individual passport stamps.

All collected stamps must be stored against the authenticated user's account and remain available across sessions and devices.
FEATURE 2: DAILY CHECK-IN – EARN FREE XP
Placement: Homepage, directly underneath the Earned XP section/card.
A. Concept
Introduce a Daily Check-In feature that rewards users with 5 free XP once per calendar day.
The objective is to encourage users to return to PIK City Quest regularly, even when they are not actively completing a quest.
B. Homepage UI
Add a dedicated check-in component immediately underneath the existing Earned XP section.
Suggested layout:
DAILY CHECK-IN
"Come back every day and earn free XP!"
Display:

* A prominent Check In button.
* Reward indicator: +5 XP.
* Daily check-in status.
* Optional consecutive-day streak indicator.

The button should be visually noticeable but consistent with the existing homepage design.
C. Check-In Interaction
When the user clicks CHECK IN:

1. Validate that the user is authenticated.
2. Check whether the user has already claimed the daily reward.
3. If eligible, award exactly 5 XP.
4. Update the user's total XP immediately.
5. Record the check-in date and transaction.
6. Update the button state to CHECKED IN.
7. Display a small success animation and confirmation message.

Suggested confirmation:
"Daily Check-In Complete! +5 XP earned. See you again tomorrow!"
D. Daily Eligibility Rules

* Each user can claim the reward once per calendar day.
* Use Asia/Jakarta (WIB) as the timezone for determining the daily check-in period.
* Prevent multiple rewards from repeated clicks, refreshing the page, or using multiple devices.
* Validate eligibility on the backend, not only through frontend button states.
* Use a secure, atomic transaction to prevent duplicate XP rewards.
* If a user misses a day, the next eligible check-in should still be available.
* Do not deduct XP for missed days.

E. Optional Daily Streak
Display consecutive daily check-ins as a secondary engagement element.
For example:

* 1 day: First Check-In
* 3 days: 3-Day Streak
* 7 days: 7-Day Streak
* 14 days: 14-Day Streak

Streaks can unlock additional achievement badges, but do not introduce additional XP rewards unless configured by the admin.
F. Backend Requirements
Record:

* User ID.
* Check-in date.
* Check-in timestamp.
* XP awarded.
* Reward transaction ID.
* Streak information, if implemented.

Integrate the reward into the existing XP system.
IMPORTANT: Daily Check-In XP must be recorded as a separate transaction type from quest XP, mission XP, and other rewards. Do not create a separate XP balance.
FEATURE 3: TROPHY ROOM / ACHIEVEMENTS
Placement: Profile Page
A. Concept
Create a Trophy Room where users can view all their unlocked achievements, badges, and milestones.
This section should feel like a personal collection of accomplishments.
B. Trophy Room Overview
Display:

* Total badges collected.
* Total achievements completed.
* Locked achievements.
* Achievement completion percentage.
* Recently unlocked badges.

C. Achievement Categories
Organize achievements into meaningful categories.
Suggested categories:
1. Explorer Achievements

* First Adventure.
* PIK Explorer.
* Five Destinations Visited.
* Four Areas Explorer.
* PIK Master Explorer.

2. Quest Achievements

* First Quest Completed.
* Quest Collector.
* Weekend Adventurer.
* Special Quest Champion.

3. Mission Achievements

* First Mission Completed.
* Mission Master.
* Checkpoint Collector.

4. Engagement Achievements

* Daily Check-In.
* Consistent Explorer.
* Seven-Day Streak.

5. Discovery Achievements

* Food Hunter.
* Sunset Chaser.
* Culture Explorer.
* Beach Explorer.
* Nature Explorer.

These are suggested examples, not hardcoded achievements. The system must support unlimited achievements.
D. Badge Design & Interaction
Each achievement should have:

* Unique badge artwork.
* Achievement title.
* Short description.
* Unlocking requirements.
* Achievement category.
* Unlock date.
* Locked and unlocked visual states.

When users unlock a new achievement:

1. Trigger a small celebration animation.
2. Display an achievement notification.
3. Add the badge to their Trophy Room.
4. Allow users to share the achievement.

Users should be able to click a badge to view its details.
E. Achievement Sharing
Provide a Share Achievement option.
Generate a visually appealing share card containing:

* Badge artwork.
* Achievement title.
* User display name.
* Short achievement description.
* PIK City Quest branding.

Allow users to download or share the card using supported device sharing capabilities.
Do not expose private account information.
F. Admin Requirements
Create an achievement management section in the existing admin dashboard.
Admin should be able to:

* Create achievements.
* Edit achievement details.
* Upload badge artwork.
* Configure unlocking conditions.
* Assign achievement categories.
* Activate or deactivate achievements.
* Configure whether achievements are shareable.

Achievement progress and unlocking must be calculated using verified backend activity.
FEATURE 4: MY PIK MOMENTS
Placement: Profile Page
A. Concept
Create a personal travel journal where users can save and revisit their experiences in PIK.
My PIK Moments should make PIK City Quest more personal by allowing users to document the places they have explored.
B. User Interface
Create a visually engaging photo-journal section.
Suggested title:
MY PIK MOMENTS
Subtitle:
"Your adventures, captured in PIK."
Display saved moments in a visual gallery layout.
Each moment should contain:

* Photo.
* Destination name.
* Visit date.
* Optional personal caption.
* Related quest or mission, if applicable.

C. Add a New Moment
Allow users to:

1. Upload a photo from their device.
2. Select a destination from the existing destination database.
3. Add a short caption.
4. Save the moment to their profile.

If available, allow users to create a moment directly from a completed quest or destination page.
D. Gallery Features
Users should be able to:

* View their moments in a grid layout.
* Open a moment for a larger view.
* Edit captions.
* Change destination association.
* Delete their own moments.
* Filter moments by destination or PIK area.
* Sort by newest or oldest.

E. Privacy & Moderation

* Moments should be private by default.
* Users must explicitly choose to share a moment.
* Do not automatically publish user-uploaded photos publicly.
* Provide secure image storage and appropriate file-size/type validation.
* Allow users to delete their uploaded content.
* Do not expose image storage paths or private user information.

F. Admin Requirements
Admin should be able to:

* Configure image upload limits.
* Review publicly shared content if a public sharing feature is introduced.
* Moderate reported content.
* Remove content that violates platform guidelines.

Do not introduce a public social photo feed in this phase.
FEATURE 5: PIK DISCOVERY MAP
Placement: Existing Map Page
A. Concept
Revise the entire existing Map page to create a more engaging and informative destination exploration experience.
The map should become an interactive exploration tool, not simply a static map showing destination locations.
The map should help users understand where destinations are, discover nearby missions, track their quest routes, and see their exploration progress.
B. Main Map Interface
Redesign the existing Map page with:

* A large interactive map as the primary visual element.
* Search destination functionality.
* Destination category filters.
* Nearby missions and checkpoints.
* Quest route visualization.
* Visited and unexplored destination markers.
* Current location indicator, subject to user location permission.

Maintain a clean interface with map controls that do not obstruct the map.
C. Destination Markers
Display all verified destinations from the existing destination database.
Use different marker appearances for:
1. Unexplored Destinations

* Default destination marker.
* Visually indicates that the user has not yet visited the destination.

2. Visited Destinations

* Distinct completed or unlocked marker.
* Indicates that the user has successfully completed an eligible visit.

3. Active Mission Checkpoints

* Highlighted mission marker.
* Indicates an available or active mission.

4. Quest Start and End Points

* Distinct start and end markers.
* Connected through the relevant quest route.

Destination markers should be clickable.
When selected, open a destination information panel containing:

* Destination image.
* Destination name.
* Area.
* Short description.
* Destination category.
* Visit status.
* Available missions, if any.
* Related quests.
* View Destination Details CTA.

D. Nearby Missions & Checkpoints
Display missions and checkpoints around the user's current location when location permission is granted.
Show:

* Mission name.
* Destination.
* Distance from current location, if available.
* XP reward.
* Mission status.
* Difficulty.
* Start Mission CTA.

If location permission is denied, allow users to explore the map manually.
Do not fabricate distances or nearby recommendations.
E. Quest Routes & Progress
When users have an ongoing quest, display the corresponding route on the map.
Show:

* Quest start point.
* Quest end point.
* Participating destinations.
* Mission checkpoints.
* Completed checkpoints.
* Remaining checkpoints.
* Overall quest progress.

The route must use verified geographic coordinates and actual supported routing data.
Do not draw arbitrary lines between destinations and present them as real travel routes.
Users should be able to select an ongoing quest and view its route directly on the map.
F. Destination Category Filters
Introduce interactive filters to help users explore destinations.
Use the existing destination categories wherever available.
Suggested category filters:

* All Destinations.
* Culinary.
* Lifestyle & Shopping.
* Nature & Outdoor.
* Entertainment.
* Beaches & Waterfront.
* Culture & Spiritual.
* Events & Attractions.

Do not create duplicate categories if the existing destination database already contains an established classification system.
Users should be able to combine filters where appropriate and reset them easily.
G. Area Filters
Allow users to filter destinations by:

* PIK1
* Golf Island
* Riverwalk Island
* PIK2

H. Exploration Progress
Introduce an optional exploration progress indicator on the Map page.
Display:

* Total destinations explored.
* Total destinations available.
* Exploration percentage.
* Area-by-area progress.

The progress must be connected to the user's verified destination visits and My PIK Passport.
I. Map Interaction & Mobile Experience

* Make destination markers easy to select.
* Use responsive information panels.
* On mobile, use a bottom sheet for destination details.
* Provide accessible map controls.
* Include loading, empty, error, and location-permission states.
* Keep the map usable on smaller screens.
* Do not display the app inside a phone mockup or device frame.

J. Backend & Admin Requirements
Use the existing destination database and map integration.
Admin should be able to:

* Manage destination coordinates.
* Manage destination categories.
* Configure eligible missions and checkpoints.
* Associate quests with destinations.
* Configure map visibility.
* Update destination information.

Only verified geographic information should be displayed.
FEATURE 6: FRIENDS & SOCIAL RANKING
Placement: Homepage, toward the bottom of the page, below the existing main discovery and engagement sections.
A. Concept
Introduce a social gamification feature that allows users to connect with friends, compare achievements, compete through XP, and participate in group challenges.
The objective is to create friendly competition and encourage users to explore PIK together.
B. Homepage Social Section
Add a dedicated homepage section titled:
EXPLORE TOGETHER
Suggested subtitle:
"Adventure is better with friends. See who's leading the way!"
Display:

* Friends leaderboard preview.
* Current user's ranking among friends.
* Top three friends.
* Friend avatars.
* Display names.
* XP earned.
* Achievement highlights.
* View All Friends CTA.

If the user has not added any friends, display an empty state:
"Your adventure doesn't have to be solo!"
CTA: FIND FRIENDS
C. Friends Management
Create a Friends feature accessible through the social section.
Users should be able to:

* Find friends using a unique username or invite link.
* Send friend requests.
* Accept or decline friend requests.
* Remove friends.
* View their friends list.
* View a friend's public profile.
* Invite friends to join PIK City Quest.

Use the existing authentication system and unique user identifiers.
Do not expose private email addresses, phone numbers, or account information.
D. Friends-Only Leaderboard
Create a dedicated friends leaderboard.
Display:

* Rank.
* User avatar.
* Display name.
* Total XP.
* Current level.
* Selected achievement badges.

Allow users to compare their performance with their friends.
Leaderboard rankings should be based on verified XP from the existing XP system.
Provide suitable ranking periods:

* All Time.
* This Month.
* This Week.

For weekly and monthly rankings, calculate XP earned within the selected period rather than simply using lifetime XP.
The current user's position should remain visible even if they are not among the top-ranked users.
E. Compare Achievements
Allow users to view a friend's public achievements.
Display:

* Unlocked badges.
* Completed quests.
* Destination exploration progress.
* Current level.

Respect user privacy settings and only show information the user has chosen to make visible.
F. Share Quest Completion Cards
After successfully completing a quest, provide an optional Share Your Achievement feature.
Generate a shareable visual card containing:

* Quest name.
* Quest cover image.
* User display name.
* Completion date.
* XP earned.
* Achievement badge, if applicable.
* PIK City Quest branding.

Provide supported options to download or share the card.
Do not automatically publish anything to social media.
G. Group Challenges
Introduce a Group Challenges feature where friends can participate in a shared challenge.
Suggested examples:

* Explore 5 Destinations Together.
* Complete 3 Quests This Weekend.
* Visit All Four PIK Areas.
* Earn 500 XP as a Group.

These are examples only. The system should support admin-created challenges with configurable requirements.
Each group challenge should include:

* Challenge name.
* Description.
* Cover image.
* Start and end dates.
* Participants.
* Individual contribution.
* Overall group progress.
* Completion status.
* Optional reward.

Users should be able to create or join a group challenge, subject to admin-configured rules.
Ensure individual contributions are tracked accurately and rewards cannot be duplicated through repeated submissions.
H. Privacy & Safety

* Allow users to control their profile visibility.
* Allow users to control whether they appear in leaderboards.
* Provide friend request controls.
* Allow users to remove or block other users.
* Do not expose sensitive account details.
* Provide appropriate reporting and moderation mechanisms.

I. Admin Requirements
Admin should be able to:

* Manage group challenge templates.
* Create and schedule official challenges.
* Configure challenge requirements.
* Configure XP and reward allocation.
* Monitor participation.
* Review reported content and accounts.
* Manage leaderboard rules.

GLOBAL DESIGN & EXPERIENCE REQUIREMENTS
All six features must follow the existing PIK City Quest design system.
1. Typography
Use Roboto consistently across all pages, cards, buttons, navigation, labels, and other UI elements.
2. Brand Colors
Use the established PIK City Quest color palette:

* #04738D
* #05A2AA
* #4CC3CA
* #F2DC97
* #F7EF76
* #FCBD1E

Neutral colors such as white, off-white, charcoal, and light grey can be used for balance and readability.
3. Visual Direction
The visual experience should feel:

* Playful but not childish.
* Modern and adventurous.
* Interactive and rewarding.
* Premium and clean.
* Appropriate for families, teenagers, young adults, and adults.

Use meaningful icons, destination imagery, achievement artwork, progress indicators, and subtle animations.
Avoid excessive gradients, unnecessary animations, and visual clutter.
4. Language Support
Maintain full English and Indonesian language support.

* English (EN) is the default language for new users.
* Preserve existing users' saved language preferences.
* All new content, labels, notifications, buttons, empty states, and admin-configurable descriptions must support both languages.
* Do not hardcode English text in a way that prevents localization.

5. Responsive Design
Ensure every new feature works across desktop, tablet, and mobile.
Mobile must use the actual available browser viewport and must not appear inside a phone mockup or device frame.
Use mobile-friendly cards, bottom sheets, touch interactions, and responsive layouts.
6. User Experience
Every feature must include appropriate:

* Loading states.
* Empty states.
* Success confirmations.
* Error messages.
* Disabled states.
* Permission handling.
* Responsive interactions.

Use subtle animations when unlocking stamps, receiving XP, earning achievements, or completing challenges.
XP, DATA & SYSTEM INTEGRATION
This is a critical requirement.
All new features must connect to the existing user and gamification infrastructure.
XP System
Maintain one unified XP balance.
All XP transactions must be recorded with:

* User ID.
* Transaction type.
* Source or activity ID.
* XP amount.
* Transaction timestamp.
* Related quest, mission, or check-in ID where applicable.

Supported transaction types should include:

* Quest Completion.
* Mission Completion.
* Daily Check-In.
* Admin Reward.
* Group Challenge Reward.
* Other existing reward types.

Do not create multiple XP balances or allow frontend-only XP updates.
User Progress
Ensure the following information is synchronized:

* XP balance.
* User level.
* Quest progress.
* Mission progress.
* Destination visit history.
* Passport stamps.
* Achievement progress.
* Check-in history.
* Friends leaderboard.
* Group challenge participation.

Security & Validation

* All rewards and progress updates must be validated on the backend.
* Prevent duplicate XP transactions.
* Prevent duplicate passport stamps.
* Prevent unauthorized profile or friend data access.
* Apply appropriate authentication and authorization rules.
* Ensure users can only modify their own personal moments and profile settings.
* Validate uploaded files and user-generated content.

FINAL IMPLEMENTATION INSTRUCTIONS
Please implement the six features as a cohesive expansion of the existing PIK City Quest application.
Work in logical phases:
PHASE 1 – Personal Gamification

1. My PIK Passport.
2. Daily Check-In.
3. Trophy Room / Achievements.
4. My PIK Moments.

PHASE 2 – Destination Exploration
5. Complete PIK Discovery Map redesign.
PHASE 3 – Social Gamification
6. Friends & Social Ranking, including Group Challenges.
Before completing each phase:

* Verify that all features work with real user accounts.
* Test all interactions and backend transactions.
* Test desktop and mobile responsiveness.
* Test English and Indonesian language switching.
* Verify that existing XP, user progress, and quest functionality remain intact.
* Identify any missing dependencies rather than simulating functionality.

Do not remove, overwrite, or break any existing working feature.
The final result should feel like one integrated PIK City Quest experience, not a collection of disconnected modules.
````

## A9b. Revised gamification & profile enhancements (Passport accordions, Achievements, Moments, Check-In demo, Profile & settings)

````text
PIK CITY QUEST – REVISED GAMIFICATION & PROFILE ENHANCEMENTS
Please revise the previously proposed additional features based on the following requirements. These changes should be integrated into the existing PIK City Quest application.
IMPORTANT:

* Maintain the existing application architecture and working functionality.
* Avoid duplicate sections, repeated information, or unnecessary navigation.
* Reuse existing user data, XP systems, profile components, and backend services.
* Ensure all features are functional and responsive.
* Do not create separate systems for information that can be consolidated into an existing section.

1. MY PIK PASSPORT
Placement: Profile Page
Keep My PIK Passport as a dedicated section within the Profile page.
A. Passport Overview
Display:

* Total destinations visited.
* Total stamps collected.
* Overall exploration progress.
* Number of PIK areas explored.

B. Stamp Collection by Area – Dropdown Layout
Instead of displaying all destination stamps at once, organize the passport into four expandable dropdown sections:

1. PIK1
2. Golf Island
3. Riverwalk Island
4. PIK2

Each area should have its own dropdown or accordion.
When the user expands an area, display the destination stamps belonging to that area.
Each area header should display:

* Area name.
* Number of collected stamps versus total available stamps.
* Area completion percentage.
* Expand/collapse indicator.

Example:
PIK1 — 3/8 Stamps Collected
When expanded, display the corresponding destination stamp collection in a responsive grid.
Repeat this structure for all four areas.
C. Destination Stamp States
Each destination should have two visual states:
Collected

* Display the full-color destination stamp.
* Show destination name.
* Show collection date.

Not Yet Collected

* Display a faded, locked, or grayscale stamp.
* Show destination name.
* Do not reveal private or restricted information.

Users can select a collected stamp to view its details.
D. Stamp Unlocking Rules

* A stamp should only be unlocked after a verified destination visit or eligible mission completion.
* Use the existing mission completion, QR verification, or other approved visit-verification system.
* Do not allow users to unlock stamps simply by clicking destination markers.
* Prevent duplicate stamps.
* Save collected stamps to the user's authenticated account.

E. Area Completion
When a user collects all stamps in one area, show an area completion indicator.
Example:
"Golf Island Explorer – Area Completed!"
Area completion may contribute toward an Achievement, but do not create a separate milestone collection or duplicate rewards system.
F. Admin Management
Admin should be able to:

* Assign stamps to existing destinations.
* Upload and edit stamp artwork.
* Configure stamp unlocking requirements.
* Enable or disable individual stamps.
* Manage destination-area assignments.

Use the existing destination database as the source of truth.
2. ACHIEVEMENTS
Placement: Profile Page
Rename the previous "Trophy Room" section to ACHIEVEMENTS.
Consolidate all badges, milestones, and accomplishments into this single section. Do not create a separate Milestones section.
A. Achievements Overview
Display:

* Total achievements unlocked.
* Total achievements available.
* Overall achievement completion percentage.
* Recently unlocked achievements.

B. Achievement Categories
Organize achievements into the following categories:
1. Explorer

* First Adventure.
* PIK Explorer.
* Five Destinations Visited.
* Four Areas Explorer.
* PIK Master Explorer.

2. Quest Master

* First Quest Completed.
* Quest Collector.
* Weekend Adventurer.
* Special Quest Champion.

3. Mission Master

* First Mission Completed.
* Mission Master.
* Checkpoint Collector.

4. Engagement

* Daily Check-In.
* Consistent Explorer.
* Seven-Day Streak.

5. Discovery

* Food Hunter.
* Sunset Chaser.
* Culture Explorer.
* Beach Explorer.
* Nature Explorer.

These are sample achievement ideas, not fixed or hardcoded achievements. Admin should be able to create additional achievements.
C. Milestones Integration
All milestones should be treated as achievement conditions.
For example:

* Visit 5 destinations.
* Complete all passport stamps in PIK1.
* Complete 10 missions.
* Finish 3 quests.
* Check in for 7 consecutive days.

Once a user satisfies a milestone condition, the corresponding achievement should automatically unlock.
Do not create another separate Milestones card, page, tab, or progress tracker.
Use one unified achievement progress system.
D. Achievement Cards
Each achievement should include:

* Badge artwork.
* Achievement title.
* Short description.
* Unlocking requirements.
* Progress indicator, if not yet unlocked.
* Unlock date, if completed.

Show locked achievements in a faded state and unlocked achievements in full color.
When an achievement is unlocked:

* Display a small celebration animation.
* Show a notification.
* Update the Achievements section.
* Allow users to share the achievement.

E. Achievement Sharing
Provide an optional share feature that generates a visual card with:

* Badge artwork.
* Achievement title.
* User display name.
* Short description.
* PIK City Quest branding.

Allow users to download or share the card through supported device-sharing options.
F. Admin Management
Admin should be able to:

* Create and edit achievements.
* Upload badge artwork.
* Configure achievement conditions.
* Assign categories.
* Activate or deactivate achievements.
* Configure sharing availability.

3. MY PIK MOMENTS
Placement: Profile Page
Create a personal photo journal where users can save their memories and experiences in PIK.
A. Section Introduction
Title: MY PIK MOMENTS
Subtitle: "Your adventures, captured in PIK."
Display user moments in a visual gallery layout.
B. Sample Moments for Initial UI Demonstration
Please populate the initial Moments interface with fictional demonstration content so we can preview how the feature will look.
Use the following examples:
Moment 1

* Title: Sunset by the Sea
* Destination: Land's End PIK2
* Caption: "Caught the most beautiful sunset during my weekend escape."
* Date: 12 December 2026
* Image: Sunset photography overlooking the sea.

Moment 2

* Title: A Little Taste of PIK
* Destination: Pantjoran PIK
* Caption: "Exploring the food spots and enjoying a little culinary adventure."
* Date: 10 December 2026
* Image: Culinary and street atmosphere photography.

Moment 3

* Title: Weekend by the Beach
* Destination: Aloha PIK2
* Caption: "A relaxing afternoon filled with sunshine, good food, and ocean views."
* Date: 6 December 2026
* Image: Beachfront lifestyle photography.

Moment 4

* Title: Exploring the Waterfront
* Destination: Cove at Batavia PIK
* Caption: "A lovely afternoon discovering the waterfront and its surroundings."
* Date: 29 November 2026
* Image: Waterfront dining and promenade photography.

Moment 5

* Title: A Day of Discovery
* Destination: By The Sea PIK
* Caption: "Found some interesting corners and enjoyed a little shopping break."
* Date: 22 November 2026
* Image: Lifestyle and shopping photography.

IMPORTANT:

* These are fictional sample moments for UI demonstration only.
* Do not represent these entries as real user-uploaded content.
* Clearly distinguish demo content from actual saved moments.
* Demo content must not be counted toward real user activity, achievements, or destination visit records.
* Remove or replace the demo content when the actual user starts adding their own moments.

C. Add a Moment
Provide an "ADD NEW MOMENT" button.
Users should be able to:

1. Upload a photo.
2. Select a destination from the existing destination database.
3. Add a title.
4. Write a short caption.
5. Save the moment.

Where appropriate, allow users to add a moment directly from a completed quest or destination detail page.
D. Gallery Interaction
Users should be able to:

* View moments in a responsive gallery.
* Open photos in a larger view.
* Edit their titles and captions.
* Change the associated destination.
* Delete their moments.
* Filter by destination or area.
* Sort by newest or oldest.

E. Privacy

* Moments must be private by default.
* Users must explicitly choose to share their moments if sharing is introduced.
* Do not automatically publish photos publicly.
* Provide secure image uploads and appropriate file validation.
* Allow users to delete their uploaded photos.

Do not create a public social media-style feed in this phase.
4. DAILY CHECK-IN – 5 FREE XP
Placement: Homepage, directly underneath the existing Earned XP section.
A. Main Functionality
Introduce a daily check-in feature that rewards users with 5 XP once per calendar day.
Homepage component:
DAILY CHECK-IN
"Come back every day and earn free XP!"
Display:

* Check In button.
* +5 XP reward indicator.
* Current check-in status.
* Optional consecutive-day streak.

B. Check-In Interaction
When the user clicks the button:

1. Validate their eligibility.
2. Award 5 XP.
3. Update the existing XP balance.
4. Record the check-in transaction.
5. Change the button state to CHECKED IN.
6. Show a small success animation.

Confirmation:
"Daily Check-In Complete! +5 XP earned. See you again tomorrow!"
C. Daily Rules

* One successful check-in per user per calendar day.
* Use Asia/Jakarta (WIB) to determine the daily reward period.
* Prevent duplicate rewards through repeated clicks, page refreshes, or multiple devices.
* Reset eligibility automatically when a new calendar day begins.
* Do not deduct XP when users miss a day.
* Use backend validation and atomic transactions.

D. Important: Onboarding Replay / Demo Reset
Whenever a user chooses to replay the onboarding experience, reset the Daily Check-In button to its initial demo state so that the check-in interaction can be demonstrated again.
Expected behavior:

1. User opens the replay onboarding option.
2. The onboarding experience is displayed again.
3. Upon returning to the homepage, the Daily Check-In component should display the initial demo state.
4. The user should be able to interact with the button and see the +5 XP success animation during the demonstration.

IMPORTANT DATA PROTECTION RULES:

* This reset is intended for the onboarding demonstration experience, not an actual reset of the user's daily reward eligibility.
* Do not delete or overwrite actual check-in records.
* Do not award duplicate real XP.
* Do not reset the user's real XP balance, streak history, or transaction records.
* If necessary, implement a separate demo state or preview mode for the onboarding replay.
* The demo interaction should be visually and functionally demonstrable without changing real account balances.

E. Achievement Integration
Daily Check-In progress should contribute to the corresponding Engagement achievements.
Use the existing unified achievement system. Do not create a separate streak or milestone collection.
5. PROFILE PAGE – COMPLETE PROFILE & ACCOUNT SETTINGS
Placement: Existing Profile Page
In addition to My PIK Passport, Achievements, and My PIK Moments, improve the Profile page to include the standard profile and account settings commonly expected in a modern web application.
The page should feel organized and easy to navigate without becoming overcrowded.
A. Profile Header
Display:

* User profile photo.
* Display name.
* Username, if supported.
* Email address.
* Current level.
* Total XP.
* Join date, if available.
* Edit Profile button.

Use the user's Google profile photo when available.
If the user does not have a Google or uploaded profile photo, use the existing default Sun logo asset.
B. Edit Profile
Allow users to update:

* Profile photo.
* Display name.
* Username, if supported.
* Short bio, optional.
* Other editable profile fields already supported by the existing user model.

Requirements:

* Validate username availability if usernames are unique.
* Provide photo upload and replacement.
* Allow users to remove an uploaded photo and return to the default profile image.
* Do not allow users to change their registered email address unless the existing authentication system supports a secure email-change process.

C. Account Settings
Create an organized settings section containing:
1. Personal Information

* View account details.
* Edit supported profile information.

2. Language Preferences

* English (EN).
* Indonesian (ID).

English remains the default for new users, but existing saved language preferences must be preserved.
3. Notification Preferences
Allow users to manage available notification categories, such as:

* Quest updates.
* Mission reminders.
* Achievement unlocks.
* Reward notifications.
* Friend requests.
* Group challenge updates.
* Special campaigns and announcements.

Only enable notification channels that are actually supported by the application.
4. Privacy Settings
Allow users to configure:

* Profile visibility, where supported.
* Leaderboard visibility.
* Whether friends can view their achievements.
* Whether friends can view their destination exploration progress.
* Whether their moments can be shared, if sharing is introduced.

5. Security & Login
Display the connected login provider, such as Google.
Provide appropriate account security information and supported sign-in management options.
Do not expose sensitive authentication data or credentials.
6. Help & Support
Provide access to:

* Frequently Asked Questions.
* Contact Support.
* Terms & Conditions.
* Privacy Policy.

Use existing official pages or configured links where available. Do not invent external URLs.
7. Account Actions
Include:

* Log Out.
* Delete Account.

Logout should end the active session securely.
Account deletion must require a clear confirmation step and follow the application's account deletion and data-retention policies. Do not delete an account immediately after a single click.
D. Suggested Profile Page Layout
Organize the page into clear sections:
PROFILE HEADER

* Profile photo.
* Name and username.
* Level and XP.
* Edit Profile.

MY COLLECTIONS

* My PIK Passport.
* Achievements.
* My PIK Moments.

ACCOUNT SETTINGS

* Personal Information.
* Language Preferences.
* Notification Preferences.
* Privacy Settings.
* Security & Login.

HELP & ACCOUNT

* Help & Support.
* Terms & Conditions.
* Privacy Policy.
* Log Out.
* Delete Account.

Use expandable sections, cards, or tabs where appropriate.
Avoid displaying too many details simultaneously.
6. GLOBAL CONSISTENCY & INTEGRATION
All revised features must use the same existing application design system.
Design

* Font: Roboto.
* Colors: #04738D, #05A2AA, #4CC3CA, #F2DC97, #F7EF76, #FCBD1E.
* Maintain the existing PIK City Quest visual identity.
* Use meaningful icons, subtle animations, and consistent card styles.
* Keep the interface playful, modern, and suitable for a broad audience.

Language

* Support English and Indonesian throughout all new sections.
* Default to English for new users.
* Preserve existing users' saved language preferences.

Backend

* Use one unified XP system.
* Use one unified achievement system.
* Use the existing destination and quest databases.
* Keep passport stamps connected to verified destination visits.
* Keep demo content separate from real user data.
* Ensure profile settings are saved and persistent.

Final Instructions
Implement these revisions without duplicating existing features or introducing unnecessary navigation.
Specifically:

* My PIK Passport: four expandable area dropdowns containing destination stamps.
* Achievements: one consolidated section for badges and milestones.
* My PIK Moments: include fictional demo entries for visual demonstration.
* Daily Check-In: 5 XP per day, with a separate demo state when onboarding is replayed.
* Profile: include standard editing, preferences, privacy, security, and account settings.

Preserve all existing functionality and user progress.
The final Profile page should function as a personal hub where users can manage their account, view their PIK exploration journey, collect achievements, and revisit their memories.

Note: please keep the navigation simple and organize it into three main groups:

* My Collections: Passport, Achievements, Moments.
* My Account: Edit Profile, Language, Notifications, Privacy, Security.
* Support: Help, Terms, Privacy Policy, Logout.
````

## A10. Map page redesign – PIK Adventure Map

````text
PIK CITY QUEST – MAP PAGE REDESIGN PROMPT
Please redesign and improve the existing Map page of PIK City Quest into a more engaging, interactive, and playful destination discovery experience called PIK Adventure Map.
The goal is to make users feel like they are exploring PIK, discovering new places, finding missions, and unlocking new experiences, rather than simply viewing a conventional Google Maps interface.
The map should become one of the most engaging features of the app. Keep it visually exciting and game-like while maintaining accurate geographical information and practical usability.
1. Overall Concept & Design Direction
Main concept: PIK Adventure Map
Suggested headline:
EXPLORE PIK
Suggested subtitle:
"Discover places, find new experiences, and explore every corner of PIK."
Design direction:

* Make the map the main visual focus of the page.
* Create a playful, modern, and adventurous experience inspired by travel discovery games.
* Use custom illustrated destination markers, attractive map elements, and subtle animations.
* Make exploring destinations feel rewarding and exciting.
* Keep the interface clean, intuitive, and easy to navigate.
* Avoid making the page look like a conventional navigation app or a dashboard filled with statistics and cards.
* Maintain the existing PIK City Quest branding, color palette, Roboto typography, and responsive design.
* Ensure the experience works smoothly on desktop and mobile.

2. Interactive Discovery Map
Make the interactive map the hero section of the page.
Display all verified PIK destinations using custom markers with distinct visual states:

* Visited: Destinations the user has already visited. Use a visually distinct completed or unlocked marker.
* Available Mission: Destinations with missions that the user can complete.
* Unexplored: Destinations the user has not visited or explored yet.

Additional map elements:

* Show available missions and quest checkpoints.
* Highlight active quest routes when relevant.
* Show the user's current location if location permission is granted.
* Allow users to zoom, pan, and explore the map.
* Provide smooth marker interactions and subtle animations.
* Use a different visual treatment for active quest destinations and regular destinations.

Important geographical requirements:

* Use verified destination coordinates and actual geographical locations.
* Use real route geometry or a reliable routing source when displaying routes.
* Never create arbitrary connecting lines or assume the geographical position of a destination.
* Do not invent coordinates for destinations with missing location data.
* Destinations without verified coordinates should be flagged for admin correction and must not appear at an inaccurate location.
* Completely remove the "Not Placed on the Map Yet" section or any similar message from the user-facing page.

3. Destination Marker Interaction
When a user clicks or taps a destination marker, display an attractive destination preview card.
The preview should include:

* Destination image.
* Destination name.
* Area (PIK1, Golf Island, Riverwalk Island, or PIK2).
* Short description.
* Destination category.
* User's visit status.
* Available missions or related quests.
* Passport stamp status.
* CTA: View Destination Details.

If the destination has an available mission, include a clear CTA to explore or start the mission.
If the destination is already visited, show its collected Passport stamp status where applicable.
Keep the preview compact and visually appealing. Avoid covering too much of the map.
4. Your Next Discovery
Add a section below the map called YOUR NEXT DISCOVERY.
This section should encourage users to visit places they have not explored yet.
Display recommended destinations based on:

* Destinations without collected Passport stamps.
* Destinations the user has not visited.
* Available missions and quests.
* User-selected interests from onboarding, when relevant.

Each recommendation card should include:

* Destination image.
* Destination name.
* Area.
* Category.
* Short description.
* Related mission or quest, if available.
* CTA: Explore Destination or View Mission.

Prioritize unexplored destinations that can help users collect new Passport stamps.
Recommendations should use actual destination data and user activity. Do not generate fictional visit history or mission availability.
5. Explore Nearby / Around You
Add a section called EXPLORE NEARBY or AROUND YOU.
When location permission is granted:

* Show destinations near the user's current location.
* Display distance only when it can be calculated accurately.
* Prioritize nearby destinations with available missions.
* Allow users to open a destination preview directly from this section.

When location permission is denied:

* Allow users to browse destinations manually.
* Do not block access to the map or other discovery features.

Keep this section compact and useful rather than turning it into another large dashboard.
6. Quest Trails
Introduce a section called QUEST TRAILS to connect the Map page with the existing Quest system.
When a user has an ongoing quest, display:

* Quest name and cover image.
* Starting destination.
* Final destination.
* Checkpoints along the route.
* Completed and upcoming checkpoints.
* Overall quest progress.
* CTA: Continue Quest.

Show the actual quest route using verified destination coordinates and reliable route geometry.
When the user does not have an ongoing quest, recommend available quests and provide a CTA to explore the Quest page.
The Map page must use the existing quest database and progress-tracking system. Do not create a separate quest or progress system.
7. Explore by Area / Choose Your Zone
Add a section called EXPLORE BY AREA or CHOOSE YOUR ZONE.
Display the four main PIK areas:

1. PIK1
2. Golf Island
3. Riverwalk Island
4. PIK2

Each area should have:

* An attractive area image or visual.
* Area name.
* Number of destinations visited.
* Total destinations available.
* Exploration progress percentage.
* CTA: Explore Area.

When users select an area, filter the map to display destinations within that area.
Important: Connect area exploration progress directly to the existing My PIK Passport data. Do not create a separate tracking system or duplicate progress calculations.
8. Hidden Gems
Add an optional discovery section called HIDDEN GEMS.
This section should highlight interesting destinations that users may not have discovered yet.
Possible themes include:

* Hidden Photo Spots.
* Culinary Discoveries.
* Waterfront Escapes.
* Weekend Discoveries.
* Lifestyle & Shopping.
* Nature & Outdoor Experiences.

Use actual destinations and verified content from the existing destination database.
The section should feel like a curated discovery experience, not a random list of places.
Allow users to click a recommendation and open its destination details.
9. Destination Categories & Filters
Add a simple category filter above or around the map.
Suggested categories:

* All.
* Culinary.
* Lifestyle & Shopping.
* Nature & Outdoor.
* Entertainment.
* Beaches & Waterfront.
* Culture & Spiritual.
* Events & Attractions.

Users should be able to combine area and category filters.
Requirements:

* Filters must update the map immediately.
* Show which filters are currently active.
* Include a clear Reset option.
* Keep filters compact and easy to use on mobile.
* Use the existing destination classification data wherever available.
* Do not create duplicate categories if equivalent classifications already exist in the database.

Also include a search function that allows users to search destinations by name, area, or keyword.
10. Destination Details & Discovery Information
When users open a destination's full details, make it easy for them to understand what they can discover there.
Include relevant information such as:

* Destination overview.
* Destination images.
* Area and category.
* Available missions.
* Related quests.
* Passport stamp status.
* Nearby destinations.
* Destination website link, using the correct destination-specific piktourism.com URL where available.

The information should help users answer:

* What can I discover here?
* What missions can I complete?
* Is this destination part of an active quest?
* Can I collect a Passport stamp here?
* What other destinations are nearby?

Only display information that exists in the destination database or has been verified. Do not invent facilities, activities, opening hours, or other destination details.
11. Additional Gamification Ideas
Consider incorporating the following features to make the map more engaging. These can be implemented as part of the current design or prepared for future development.
A. Build Your Own PIK Route

* Allow users to select multiple destinations.
* Create a personalized exploration route.
* Show the selected destinations in visit order.
* Use actual route geometry and geographical data.
* Consider connecting this feature with TauPIK for itinerary suggestions.

B. Curated Adventure Trails
Introduce themed trails such as:

* Weekend Trail.
* Food Trail.
* Sunset Trail.
* Waterfront Trail.
* Photo Spot Trail.

Each trail should contain a curated selection of real destinations and can be connected to existing quests where relevant.
C. Photo Hunt
Introduce optional photo-discovery challenges that encourage users to visit selected destinations and capture specific moments.
Only implement this if the app can support photo submission and verification properly.
D. Seasonal Map
Allow admins to highlight seasonal destinations, event locations, and campaign-related experiences on the map.
E. PIK Explorer Mode
Consider a full-screen map experience that allows users to focus on discovering destinations without unnecessary interface elements.
These additional features should not overcrowd the initial Map page. Prioritize the core discovery experience first.
12. Admin & Content Management
Ensure the Map page can be managed through the existing admin system.
Admins should be able to:

* Add, edit, and remove destinations.
* Assign destinations to the correct PIK area.
* Manage destination coordinates.
* Upload and update destination images.
* Assign destination categories.
* Connect destinations to missions and quests.
* Configure Passport stamp eligibility.
* Highlight selected destinations.
* Manage Hidden Gems and curated trails.
* Configure seasonal or campaign-based map highlights.
* Preview changes before publishing.

Add validation for missing or invalid coordinates so incorrect destinations cannot be published on the map.
Do not require developer intervention for routine destination content updates.
13. Data Integration & Functional Requirements
Before implementation, inspect the existing app architecture, database, APIs, and related features.
Important:

* Reuse the existing destination database.
* Reuse the existing My PIK Passport and destination visit records.
* Reuse the existing quest and mission systems.
* Reuse existing user interests and preferences.
* Reuse existing authentication and user accounts.
* Do not create duplicate destination records, progress tracking, XP systems, or quest databases.
* Ensure all visit statuses and progress indicators reflect actual user data.
* Keep user-specific information synchronized across the Map, Quests, Passport, and Profile pages.
* Do not use hardcoded demo data as real user activity.
* If a feature requires an API, location permission, or backend capability that is not currently available, identify the limitation and provide a functional fallback instead of displaying a fake feature.

14. Final UI/UX Priorities
The redesigned Map page should follow this priority:

1. Map first: The interactive PIK map should be the main attraction.
2. Discover: Help users find destinations they have not visited.
3. Explore: Make it easy to browse destinations by area and category.
4. Play: Connect the map to missions, quests, and Passport stamps.
5. Continue: Help users resume their active quest.
6. Personalize: Use location and selected interests to improve recommendations.

Avoid:

* Too many statistics and progress cards.
* Repeated information already available on the Passport or Quest pages.
* Large sections that push the map too far down.
* Unnecessary duplicate filters.
* Fake coordinates, routes, destination details, or user activity.
* Excessive animations or decorative elements that reduce usability.

The final experience should feel like an interactive PIK exploration game: users open the map, discover an unfamiliar destination, find an available mission, visit the location, and unlock new experiences along the way.
Please implement this as a functional redesign of the existing Map page, not just a static visual mockup. Preserve all existing user accounts, progress, and app functionality.

References on the attached images
````

---

# Appendix B – Follow-up instructions and QA fixes (verbatim, chronological)

Short requests given after each page. They changed behaviour of the pages above and are reflected in section 6.

**B1.**

````text
Approve resequencing
````

**B2.**

````text
just wanna confirm, can you create the prototype per page?
````

**B3.**

````text
here is the mascot image
````

**B4.**

````text
Here is the transparent PNG
````

**B5.**

````text
Just run a fake Google sign-in/sign up for now. Meaning when I click the prototype sign-in, it is just automatically login/signed up
````

**B6.**

````text
where is the /home/user/pik-city-quest placed? can you just give me the prototype link
````

**B7.**

````text
make it into a mobile version
````

**B8.**

````text
please use this as a background. you can edit/filter it as long as it suit the page
````

**B9.**

````text
Yes. Please deploy the updated prototype link.
````

**B10.**

````text
give me a new link please. no interest page appear on mine.
````

**B11.**

````text
Yes. Delete the old link.
````

**B12.**

````text
From now on, please auto update the link with the new pages I will request after finishing the old page.
````

**B13.**

````text
why is the interest options page gone?
````

**B14.**

````text
Where is the login page...
````

**B15.**

````text
it shows a desktop version. could you change the size to mobile version?
````

**B16.**

````text
I cannot swipe any of the sections and the section does not nicely put. as the website link, please use piktourism.com.

for each zone, here is the list of destinations:

Urban Farm	Golf Island
Batavia PIK	Golf Island
Central Market	Golf Island
Cove at Batavia	Golf Island
East Coast	Golf Island
Pantjoran PIK	Golf Island
Batavia PIK	Golf Island
Pantjoran PIK	Golf Island
By The Sea	Golf Island
Sedayu Indo Golf	Golf Island
Fresh Market	PIK1
PIK Avenue	PIK1
Entertainment District	PIK2
Aloha	PIK2
CBD Beachwalk Pier PIK 2	PIK2
Land's End	PIK2
Greenbelt	PIK2
Monumen Soekarno-Hatta	PIK2
Patung Naga Kemakmuran (Dragon Point)	PIK2
Sunset Pier	Riverwalk Island
Si Mian Fo	Riverwalk Island
Sunset Pier	Riverwalk Island
NICE PIK 2	
Community Park	PIK2
Little Siam PIK 2
````

**B17.**

````text
Please change all business units based on the respectively attached images:

Aloha PIK2
Batavia PIK
By The Sea PIK
CBD Beachwalk Pier PIK2
Central Market PIK
Community Park PIK2
Cove at Batavia PIK
Dragon Point PIK2
East Coast PIK
Entertainment District PIK2
Fresh Market PIK
Greenbelt PIK2
Indonesia Design District (IDD) PIK2
Kota Belanda (La Riviera) PIK2
Land's End PIK2
Monumen Soekarno-Hatta
NICE PIK2
Orange Groves PIK2
PIK Avenue
Sedayu Indo Golf
````

**B18.**

````text
Additional images

Pantjoran PIK
Si Mian Fo (Riverwalk Island)
Sunset Pier PIK
Urban Farm PIK
Tian Fu Gong (Riverwalk Island)
````

**B19.**

````text
White Sand
````

**B20.**

````text
Could you make all the pages more animated? Like PokemonGo or Duolingo app style kind of
````

**B21.**

````text
Please change all the font into Apple IOS font: San Francisco. And also change all the colors into brighten colors. You can also add some gradation to each section box or any spaces possible.
````

**B22.**

````text
Is it possible to change the Destinations for you and Popular quests sections images smaller so it will not take much space in the web-app? the main part is the today's missions and explore PIK.

as for the ready for adventure section box to explore quests, it is too big. please recommend all best design ui for the web-app.
````

**B23.**

````text
When users click view all on the destinations for you, please keep each destination compact. put the image smaller on the left, and the information on the right with visit website button.
````

**B24.**

````text
1. change the visit website button to Discover More, with smaller font and smaller button size.
2. remove all the replay or back to login page demo button, change it to a logout icon logo button beside the language button.
````

**B25.**

````text
Where is the interest page?
````

**B26.**

````text
From now on, when users click start your adventure, please refer them to the interest page. While clicking the login button will be referred to the homepage.
````

**B27.**

````text
1. change the view all missions or view all cta things to Capitalized word, for example: View All Missions, View All Leaderboard
2. For the Explore PIK images, please make it smaller. it take so much space in the web app.
3. For the quests page, the Your Quests section box is too big. Taking the whole mobile page for just a section. I am afraid the users don't scroll the page. Please recommend me a better design for this.
4. Other quests below doesn't need the caption for each routes and the separated area such as PIK2 or Golf Island. For each quest location, please just put a name such as

Golf Island | PIK2 (so the users know which areas the quests will bring them to explore)

5. Please remove them so each quest will be more compact.
6. Remove the upcoming quests section.
````

**B28.**

````text
For the Your Quests, please change the PIK Adventure Route dropdown button to My Current Quest

When the dropdown is opened, just show the current map route and just give a Continue button and add things like

2/5 Missions Finished,
And add TauPIK suggestions like "You can start your adventure to Dragon Point first to make the route easier!"

Add small section below with

Today's Special Quest
Title
Available at [time] | 200XP

Change all the box sections with a little shadow. the box taking a big space
````

**B29.**

````text
Please remove the ready for an adventure section box
````

**B30.**

````text
Please change all the bold font to semi bold/Medium. Looks too thick for me
````

**B31.**

````text
Please change the Home logo icon to PIKo

And the image beside PIK City Quest title into a font image (first alphabet of the user's name) when they click it will be referred to their profile.
````

**B32.**

````text
Could you also move the sample data info to the bottom of the web-app too
````

**B33.**

````text
Do not change any of the navigation bar logo, please change back the home button logo to original one.

And instead, please change each logo to the 3d version of Quests, Map, and profile whenever the user clicks each of the button. For home, whenever user clicks the button, it changes to PIKo.
````

**B34.**

````text
The stamp and trophy are basically the same. I would like to create it like PokemonGo / Duolingo. Please revise it. As for the Moments, whenever users completed a mission, I want them to able to share their achievement / moments on their Instagram Story using our template (no design ready, please create a fake one first). Then, their image / video moments will be collected on the Moments section. Like Instagram archive kind of thing.
````

**B35.**

````text
1. I want the Moments to be connected to Instagram
2. Remove the 'not placed on the map yet' on the Map page. Please give me some ideas how to make the Map page to be useful for the users and attractive so they want to explore more.
3. Make the achievements page more compact, attractive, and fun. Remove the filter like All | Explorer | Quest Master | Mission Master | Engagement | Discovery. Just make the achievements like a level kind of thing.
4. Change the recently unlocked information to only related to the Explorer achievement. No daily check-in date, first adventure, first mission completed. We can put the first mission on the moments page.
````

**B36.**

````text
Change the map to this
````

**B37.**

````text
Could you create me an .md file for this web-app so far?
````

**B38.**

````text
Create me an .md file for this web-app so far. The detailed one. Every page prompts we use to create the latest version of this web-app. The .md will be shared to other IT user.
````
