-- DRAFT content model (not applied). Admin/CMS UI does not exist yet; this is the backing schema.
create type content_status as enum ('draft','published','unpublished','archived');

create table areas (
  id text primary key, name text not null, description text, cover_url text,
  sort int default 0, status content_status not null default 'draft'
);
create table destinations (
  id text primary key, name text not null,
  area_id text references areas(id),            -- null = area pending confirmation
  description text, cover_url text, category text,
  website_slug text,                            -- https://piktourism.com/destination/{website_slug}
  status content_status not null default 'draft'
);
create table quests (
  id text primary key, name text not null, description text, cover_url text,
  type text check (type in ('regular','special')), category text, difficulty text,
  minutes int, xp int, requirements text,
  available_from timestamptz, available_to timestamptz,
  status content_status not null default 'draft', legacy_id text
);
create table missions (
  id text primary key, name text not null, description text, kind text,
  destination_id text references destinations(id), cover_url text,
  instructions text, requirements text, difficulty text, minutes int, xp int,
  available_from timestamptz, available_to timestamptz,
  status content_status not null default 'draft'
);
create table quest_checkpoints (
  quest_id text references quests(id) on delete cascade,
  position int, destination_id text references destinations(id),
  mission_id text references missions(id), name text, minutes int, xp int,
  primary key (quest_id, position)
);

-- Progress/XP tables are never altered; legacy quests are re-pointed by mapping:
-- update user_quest_progress set quest_id = q.id from quests q where q.legacy_id = user_quest_progress.quest_id;

alter table areas enable row level security;
alter table destinations enable row level security;
alter table quests enable row level security;
alter table missions enable row level security;
alter table quest_checkpoints enable row level security;
create policy "public read published" on areas for select using (status='published');
create policy "public read published" on destinations for select using (status='published');
create policy "public read published" on quests for select using (status='published');
create policy "public read published" on missions for select using (status='published');
create policy "public read checkpoints" on quest_checkpoints for select using (true);
-- Admin write policies: add once an admin role claim exists (e.g. auth.jwt()->>'role' = 'ptb_admin').
