-- DRAFT, NOT APPLIED. Phase 1 personal gamification: XP ledger, daily check-in, destination visits (passport), achievements, moments.
-- Requires: auth.users, existing profile/XP tables (reconcile `profiles.xp` with the ledger below; do NOT create a second balance).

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

create table if not exists public.daily_checkins (
  user_id uuid not null references auth.users(id) on delete cascade,
  checkin_date date not null,         -- Asia/Jakarta calendar day
  xp_transaction_id uuid not null references public.xp_transactions(id),
  created_at timestamptz not null default now(),
  primary key (user_id, checkin_date)
);

-- Atomic, server-validated check-in: the primary key makes a second claim (double click, two devices) fail.
create or replace function public.daily_check_in() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d date := (now() at time zone 'Asia/Jakarta')::date; tx uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  insert into xp_transactions(user_id, type, source_id, xp) values (uid, 'daily_checkin', d::text, 5)
    on conflict do nothing returning id into tx;
  if tx is null then return jsonb_build_object('ok', false, 'reason', 'already'); end if;
  insert into daily_checkins(user_id, checkin_date, xp_transaction_id) values (uid, d, tx);
  update profiles set xp = xp + 5 where id = uid;          -- the single XP balance
  return jsonb_build_object('ok', true, 'xp', 5, 'tx', tx);
end $$;

-- A visit is written ONLY by the server when a mission at that destination is verified (QR / GPS / admin rule). Never from a map tap.
create table if not exists public.destination_visits (
  user_id uuid not null references auth.users(id) on delete cascade,
  destination_id text not null,
  mission_id text not null,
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
