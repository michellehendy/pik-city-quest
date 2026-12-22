-- Phase 1 personal gamification: XP ledger, daily check-in, destination visits (passport), achievements, moments.
-- The single XP balance is profiles.xp (kept equal to the sum of xp_transactions by the functions in 0006).
alter table public.profiles add column if not exists xp integer not null default 0 check (xp >= 0),
  add column if not exists points integer not null default 0 check (points >= 0);
-- Block client edits of balances and onboarding-independent protected columns.
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, preferred_language, onboarding_completed, onboarding_skipped, onboarding_completed_at, selected_interests) on public.profiles to authenticated;

create table if not exists public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('quest_completion','mission_completion','daily_checkin','admin_reward','group_challenge_reward')),
  source_id text not null,            -- mission id / quest id / WIB date for check-ins
  related_id text,
  xp integer not null check (xp >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, type, source_id)   -- one payout per source: blocks duplicate XP (replays need their own source_id)
);


-- daily_check_in() lives in 0006.

create table if not exists public.daily_checkins (
  user_id uuid not null references auth.users(id) on delete cascade,
  checkin_date date not null,         -- Asia/Jakarta calendar day
  xp_transaction_id uuid not null references public.xp_transactions(id),
  created_at timestamptz not null default now(),
  primary key (user_id, checkin_date)
);

-- A visit is written ONLY by the server when a mission at that destination is verified (QR / GPS / admin rule). Never from a map tap.
create table if not exists public.destination_visits (
  user_id uuid not null references auth.users(id) on delete cascade,
  destination_id text not null references public.destinations(id),
  mission_id text not null references public.missions(id),
  visited_at timestamptz not null default now(),
  primary key (user_id, destination_id)  -- one stamp per destination
);

create table if not exists public.passport_stamps (            -- admin: stamp per destination
  destination_id text primary key, enabled boolean not null default true, artwork_path text
);
create table if not exists public.achievements (                -- admin: unlimited, bilingual
  id text primary key, category text not null, icon text, artwork_path text,
  title jsonb not null, description jsonb not null,
  metric text not null, threshold integer not null check (threshold > 0), param text,
  active boolean not null default true, shareable boolean not null default true
);
create table if not exists public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  destination_id text, quest_id text, caption text check (char_length(caption) <= 140),
  visit_date date not null, storage_path text not null,           -- private bucket; serve via short-lived signed URLs only
  is_shared boolean not null default false,                       -- reserved: no public feed in this phase
  created_at timestamptz not null default now()
);

alter table xp_transactions enable row level security;  alter table daily_checkins enable row level security;
alter table destination_visits enable row level security; alter table user_achievements enable row level security;
alter table moments enable row level security;          alter table achievements enable row level security;
alter table passport_stamps enable row level security;
create policy own_read_xp on xp_transactions for select using (user_id = auth.uid());
create policy own_read_checkins on daily_checkins for select using (user_id = auth.uid());
create policy own_read_visits on destination_visits for select using (user_id = auth.uid());
create policy own_read_ua on user_achievements for select using (user_id = auth.uid());
create policy own_moments on moments for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy read_achievements on achievements for select using (active);
create policy read_stamps on passport_stamps for select using (enabled);
-- No client INSERT/UPDATE policy on xp_transactions, checkins, visits or user_achievements: only security-definer functions write them.
-- Admin write policies need the (not yet existing) admin role claim. Storage: private bucket `moments`, size/type limits enforced in the bucket config.
