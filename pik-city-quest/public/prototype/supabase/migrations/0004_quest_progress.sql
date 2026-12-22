-- Per-user quest progress (text ids). Written ONLY by the functions in 0006.
create table user_quest_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id text not null references quests(id),
  run int not null default 1,
  status text not null check (status in ('ongoing','completed')),
  started_at timestamptz not null default now(), completed_at timestamptz,
  completed_mission_ids text[] not null default '{}',
  xp_earned int not null default 0, points_earned int not null default 0,
  reward_paid boolean not null default false,
  primary key (user_id, quest_id, run)
);
create unique index one_ongoing_quest_per_user on user_quest_progress(user_id) where status = 'ongoing';

create table user_missions (            -- mission status per user; day = WIB date the status applies to
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null references missions(id),
  status text not null check (status in ('in_progress','completed')),
  day date not null,
  primary key (user_id, mission_id)
);
alter table user_quest_progress enable row level security;  alter table user_missions enable row level security;
create policy own_read on user_quest_progress for select using (user_id = auth.uid());
create policy own_read on user_missions for select using (user_id = auth.uid());
