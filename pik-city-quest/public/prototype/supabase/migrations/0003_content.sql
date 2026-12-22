-- Content model (reconciled; ids are TEXT slugs like the app uses). Not applied to any project yet.
create type content_status as enum ('draft','published','unpublished','archived');

create table areas (
  id text primary key, name text not null, description text, cover_url text,
  sort int not null default 0, status content_status not null default 'draft'
);
create table destinations (
  id text primary key, name text not null,
  area_id text references areas(id),            -- null = area pending confirmation (never guessed)
  description text, cover_url text, category text,
  website_slug text,                            -- https://piktourism.com/... only
  status content_status not null default 'draft'
);
create table missions (
  id text primary key, name jsonb not null, description jsonb, kind text not null default 'checkin',
  destination_id text references destinations(id), cover_url text,
  instructions jsonb, requirements jsonb, difficulty text, minutes int,
  xp int not null default 0 check (xp >= 0), points int not null default 0 check (points >= 0),
  repeat_rule text not null default 'once' check (repeat_rule in ('once','daily')),
  weekdays int[],                               -- null = any day (0 = Sunday .. 6, WIB)
  season_months int[],                          -- null = all year
  available_from date, available_to date,
  status content_status not null default 'draft'
);
create table quests (
  id text primary key, slug text unique not null, name jsonb not null, description jsonb, cover_url text,
  quest_type text not null default 'regular' check (quest_type in ('regular','special')),
  category text, difficulty text not null default 'easy' check (difficulty in ('easy','medium','hard','expert')),
  sequential boolean not null default true,
  estimated_minutes int, bonus_xp int not null default 0 check (bonus_xp >= 0),
  replayable boolean not null default false, replay_pays_bonus boolean not null default false,
  start_date date, end_date date,
  is_active boolean not null default true, is_featured boolean not null default false,
  rewards jsonb, unlock_rule jsonb, completion_rule jsonb,
  status content_status not null default 'draft'
);
create table quest_missions (
  quest_id text not null references quests(id) on delete cascade,
  mission_id text not null references missions(id),        -- referenced, never copied
  position int not null,                                    -- route order
  requires_mission_id text references missions(id),         -- dependency when the quest is not sequential
  primary key (quest_id, mission_id),
  unique (quest_id, position)
);

alter table areas enable row level security;       alter table destinations enable row level security;
alter table missions enable row level security;    alter table quests enable row level security;
alter table quest_missions enable row level security;
create policy read_published on areas for select using (status='published');
create policy read_published on destinations for select using (status='published');
create policy read_published on missions for select using (status='published');
create policy read_published on quests for select using (status='published' and is_active);
create policy read_checkpoints on quest_missions for select
  using (exists (select 1 from quests q where q.id = quest_id and q.status='published' and q.is_active));
-- Admin write policies are in 0006 (is_admin()).
