# Home dashboard: backend requirements

The prototype runs on SAMPLE data (`src/mocks/home.ts`) behind `src/services/homeService.ts`. A real adapter must implement the same `HomeService` interface. Without a backend, real mode shows a "not connected" state; it never invents progress, rankings, missions or rewards.

## Tables / fields (all pending PTB confirmation)
- `profiles`: `xp`, `level` (derived), `points` (separate from XP), `display_name`, `avatar_url`, `leaderboard_opt_out`, `selected_interests`.
- `quests`: slug, bilingual name/description, cover, difficulty, type (`regular|special`), interests, replayable, active window, xp.
- `quest_checkpoints`: quest_id, position, bilingual name, destination_id, xp, minutes.
- `user_quest_progress`: user_id, quest_id, status, completed_checkpoints, xp_earned, started_at. RLS: user reads/writes own rows only.
- `missions` + schedule: bilingual copy, destination_id, xp, difficulty, repeat rule, weekdays/dates, evaluated in `Asia/Jakarta` (WIB). `user_missions`: status, completed_at; unique(user_id, mission_id, period) to prevent duplicate awards.
- `areas` (PIK1, Golf Island, Riverwalk Island, PIK2) and `destinations`: area_id, category, bilingual description, cover, **official page URL**.
- Leaderboard view: XP desc, level desc, earliest time reached, id; excludes opted-out users; returns top 3 plus the caller's own rank.
- Level thresholds, XP values and reward limits: PTB to confirm (current values in `levels.ts` are SAMPLE).

## Destination links
Pattern found on piktourism.com: `https://piktourism.com/destination/{custom_url}`. The per-destination `custom_url` slugs must be supplied; until then `websiteUrl` is null and the card shows a disabled "link coming soon" button. Never fall back to the homepage.

## TauPIK chat
Set `VITE_TAUPIK_URL`. Contract: POST `{messages:[{role,content}], language}` -> `{reply, links?:[{label,url}]}`. Without it the UI shows a "not connected" notice; no canned answers.
