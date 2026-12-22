# PIK City Quest – Supabase backend (slice 1: auth, XP, missions, quests, check-in)

Apply in order: `0001`–`0006` (`supabase db push`, or paste each into the SQL editor). `_drafts_old/` holds the earlier unapplied drafts of 0003–0005 (text/uuid id mismatch) for reference only.

| Migration | Contents |
|---|---|
| 0001–0002 | profiles + onboarding (trigger creates the profile on sign-up) |
| 0003 | areas, destinations, missions, quests, quest_missions (text ids, published-only read RLS) |
| 0004 | user_quest_progress (one ongoing quest per user), user_missions |
| 0005 | `profiles.xp/points` (the single balance), xp_transactions ledger (unique per source), check-ins, visits, achievements, moments |
| 0006 | `is_admin()` + admin write policies, `app_settings`, server functions |

## Security model
- Clients can only **read** their own rows. `profiles` update is column-limited (no `xp`/`points`).
- Writes go through RPCs: `start_mission`, `complete_mission`, `start_quest`, `complete_checkpoint`, `daily_check_in`, `my_stats`.
- XP is paid once per source (`unique(user_id,type,source_id)`); quest order/dependencies, availability windows, season, weekday and replay rules are enforced in SQL.
- **Mission verification:** `app_settings.mission_verification = 'required'` (default) makes `complete_mission` refuse. Real completions must come from a verifier (QR / GPS / photo / admin) calling `verified_complete_mission(uid, mid)` with the **service role** (Edge Function – not written yet). For a staging demo only: `update app_settings set value='demo_unverified';`.
- Admin = `app_metadata.role = 'ptb_admin'` on the auth user (set server-side only).

## App
Set `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (and not `VITE_AUTH_MODE=demo`). `src/services/supabaseAdapter.ts` implements stats, start/complete mission, start quest, checkpoints, check-in and the progress snapshot. Content reads (quests, missions, areas, destinations, leaderboard) still throw `NotConnectedError` until mapped.

## Tested
All of 0001–0006 applied to a local Postgres 16 with a stubbed `auth` schema; checked: blocked completion, no client writes to balances/ledger/internal functions, out-of-order and duplicate checkpoints, quest bonus once, daily check-in once, RLS isolation, ledger = balance, service-role verifier. **Not tested** against a real Supabase project, the TS adapter against a live API, concurrency under load, or Edge Functions.
