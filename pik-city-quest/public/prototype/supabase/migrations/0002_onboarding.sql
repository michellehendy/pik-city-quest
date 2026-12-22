-- Onboarding & interests on the existing profiles table (see 0001_profiles.sql).
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='language') then
    alter table public.profiles rename column language to preferred_language;
  end if;
end $$;

alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_skipped   boolean not null default false,
  add column if not exists selected_interests   text[]  not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_selected_interests_valid,
  add constraint profiles_selected_interests_valid check (
    selected_interests <@ array['green_lifestyle','culture_spiritual','culinary_photo','entertainment_beaches']::text[]);

-- onboarding_completed_at is set whether the user finished or skipped; it is the
-- "has passed onboarding" marker the app routes on. onboarding_completed is true
-- only when they finished via the final button; onboarding_skipped when they skipped.
-- RLS from 0001 already limits select/update to the owner's row.
