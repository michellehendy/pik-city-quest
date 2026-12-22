-- DRAFT, NOT APPLIED. Quest management + per-user quest progress (production shape of the prototype's browser store).
-- One quest -> many missions (by reference); statuses are per user, availability is global.
create table if not exists public.quest_missions (
  quest_id uuid not null references public.quests(id) on delete cascade,
  mission_id uuid not null references public.missions(id),   -- existing mission rows are referenced, never copied
  position int not null,                                       -- route order: first = start point, last = end point
  requires_mission_id uuid references public.missions(id),     -- dependency when the quest is not sequential
  primary key (quest_id, mission_id)
);
alter table public.quests
  add column if not exists quest_type text not null default 'regular' check (quest_type in ('regular','special')),
  add column if not exists difficulty text not null default 'easy' check (difficulty in ('easy','medium','hard','expert')),
  add column if not exists sequential boolean not null default true,
  add column if not exists start_date date, add column if not exists end_date date, add column if not exists publish_at date,
  add column if not exists publish_status text not null default 'draft' check (publish_status in ('draft','published','archived')),
  add column if not exists is_active boolean not null default true, add column if not exists is_featured boolean not null default false,
  add column if not exists replayable boolean not null default false, add column if not exists replay_pays_bonus boolean not null default false,
  add column if not exists bonus_xp int not null default 0, add column if not exists estimated_minutes int,
  add column if not exists rewards jsonb, add column if not exists unlock_rule jsonb, add column if not exists completion_rule jsonb,
  add column if not exists cover_destination_id uuid references public.destinations(id);
create table if not exists public.user_quest_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id uuid not null references public.quests(id),
  run int not null default 1,
  status text not null check (status in ('ongoing','completed')),   -- available/upcoming are computed from the schedule, not stored
  started_at timestamptz not null default now(), completed_at timestamptz,
  current_mission_id uuid references public.missions(id),
  completed_mission_ids uuid[] not null default '{}',
  xp_earned int not null default 0, points_earned int not null default 0,
  reward_status text not null default 'none' check (reward_status in ('none','paid')),
  primary key (user_id, quest_id, run)
);
-- one ongoing quest per user (no duplicate active records)
create unique index if not exists one_ongoing_quest_per_user on public.user_quest_progress(user_id) where status = 'ongoing';
alter table public.user_quest_progress enable row level security;
create policy "own progress read" on public.user_quest_progress for select using (auth.uid() = user_id);
-- writes go through server functions (start_quest / complete_mission) that check availability, order, dependencies and duplicate rewards.
-- TODO: admin role + write policies on quests / quest_missions (published-only read for everyone else).
