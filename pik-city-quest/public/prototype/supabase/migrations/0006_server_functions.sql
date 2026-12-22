-- Server-authoritative XP / missions / quests / check-in. Clients can READ own rows (RLS) and call the public RPCs below; nothing else writes progress.

-- ---------- admin role (auth.users.raw_app_meta_data -> {"role":"ptb_admin"}; users cannot edit app_metadata) ----------
create or replace function public.is_admin() returns boolean language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'ptb_admin' $$;
do $$ declare t text; begin
  foreach t in array array['areas','destinations','missions','quests','quest_missions','achievements','passport_stamps'] loop
    execute format('create policy admin_all on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------- settings: how a mission completion is verified ----------
create table public.app_settings (key text primary key, value text not null);
alter table public.app_settings enable row level security;   -- no policies: not readable by clients
-- 'required'        = public complete_mission() refuses; only the service-role verifier (QR/GPS/admin) may call verified_complete_mission().
-- 'demo_unverified' = any signed-in user may complete (prototype/staging ONLY).
insert into public.app_settings values ('mission_verification', 'required');

create or replace function public.wib_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- ---------- helpers ----------
create or replace function public._mission_state(uid uuid, mid text) returns text language plpgsql stable security definer set search_path = public as $$
declare m missions; r user_missions; d date := wib_today();
begin
  select * into m from missions where id = mid and status = 'published';
  if not found then return 'unknown'; end if;
  if m.available_to is not null and m.available_to < d then return 'expired'; end if;
  if m.available_from is not null and m.available_from > d then return 'locked'; end if;
  select * into r from user_missions where user_id = uid and mission_id = mid;
  if found and r.status = 'completed' and (m.repeat_rule = 'once' or r.day = d) then return 'completed'; end if;
  if m.season_months is not null and not (extract(month from d)::int = any (m.season_months)) then return 'locked'; end if;
  if m.weekdays is not null and not (extract(dow from d)::int = any (m.weekdays)) then return 'locked'; end if;
  if found and r.status = 'in_progress' and r.day = d then return 'in_progress'; end if;
  return 'available';
end $$;

-- Which quest checkpoint may be done now: sequential = the first undone one; otherwise its prerequisite must be done.
create or replace function public._can_do(qid text, done text[], mid text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare q quests; first_undone text; req text;
begin
  select * into q from quests where id = qid;
  if mid = any (done) then return false; end if;
  if not exists (select 1 from quest_missions where quest_id = qid and mission_id = mid) then return false; end if;
  if q.sequential then
    select mission_id into first_undone from quest_missions where quest_id = qid and not (mission_id = any (done)) order by position limit 1;
    return first_undone = mid;
  end if;
  select requires_mission_id into req from quest_missions where quest_id = qid and mission_id = mid;
  return req is null or req = any (done);
end $$;

create or replace function public._pay(uid uuid, t text, src text, amount int, rel text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare tx uuid;
begin
  insert into xp_transactions(user_id, type, source_id, related_id, xp) values (uid, t, src, rel, amount) on conflict do nothing returning id into tx;
  if tx is null then return false; end if;          -- already paid: no duplicate XP
  update profiles set xp = xp + amount where id = uid;
  return true;
end $$;

-- ---------- internal completion (NOT callable by clients) ----------
create or replace function public._complete_mission(uid uuid, mid text) returns jsonb language plpgsql security definer set search_path = public as $$
declare m missions; st text; d date := wib_today(); paid int := 0; bonus int := 0; qdone boolean := false;
        up user_quest_progress; q quests; n int; total int; src text;
begin
  select * into m from missions where id = mid;
  st := _mission_state(uid, mid);
  if st in ('unknown','locked','expired') then return jsonb_build_object('ok', false, 'reason', st, 'awarded_xp', 0); end if;
  if st <> 'completed' then
    src := case when m.repeat_rule = 'daily' then mid || ':' || d::text else mid end;
    if _pay(uid, 'mission_completion', src, m.xp, mid) then
      paid := m.xp; update profiles set points = points + m.points where id = uid;
    end if;
    insert into user_missions(user_id, mission_id, status, day) values (uid, mid, 'completed', d)
      on conflict (user_id, mission_id) do update set status = 'completed', day = d;
    if m.destination_id is not null then
      insert into destination_visits(user_id, destination_id, mission_id) values (uid, m.destination_id, mid) on conflict do nothing;
    end if;
  end if;
  -- count towards the ongoing quest when its rules allow
  select * into up from user_quest_progress where user_id = uid and status = 'ongoing' for update;
  if found and _can_do(up.quest_id, up.completed_mission_ids, mid) then
    select * into q from quests where id = up.quest_id;
    update user_quest_progress set completed_mission_ids = completed_mission_ids || mid, xp_earned = xp_earned + paid,
      points_earned = points_earned + case when paid > 0 then m.points else 0 end
      where user_id = uid and quest_id = up.quest_id and run = up.run
      returning cardinality(completed_mission_ids) into n;
    select count(*) into total from quest_missions where quest_id = up.quest_id;
    if n >= total then
      if q.bonus_xp > 0 and (not up.reward_paid or (q.replayable and q.replay_pays_bonus)) then
        if _pay(uid, 'quest_completion', q.id || ':' || up.run, q.bonus_xp, q.id) then bonus := q.bonus_xp; end if;
      end if;
      update user_quest_progress set status = 'completed', completed_at = now(), reward_paid = true, xp_earned = xp_earned + bonus
        where user_id = uid and quest_id = up.quest_id and run = up.run;
      qdone := true;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'awarded_xp', paid + bonus, 'mission_id', case when paid > 0 then mid end, 'quest_completed', qdone);
end $$;
revoke all on function public._complete_mission(uuid, text), public._pay(uuid, text, text, int, text), public._mission_state(uuid, text), public._can_do(text, text[], text) from public, anon, authenticated;

-- Verifier entry point: Edge Function / admin tool using the service role, AFTER it has checked QR / GPS / photo / admin rule.
create or replace function public.verified_complete_mission(uid uuid, mid text) returns jsonb language sql security definer set search_path = public as $$
  select _complete_mission(uid, mid) $$;
revoke all on function public.verified_complete_mission(uuid, text) from public, anon, authenticated;
grant execute on function public.verified_complete_mission(uuid, text) to service_role;

-- ---------- public RPCs ----------
create or replace function public.start_mission(mission_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if _mission_state(uid, mission_id) <> 'available' then return jsonb_build_object('ok', false); end if;
  insert into user_missions(user_id, mission_id, status, day) values (uid, mission_id, 'in_progress', wib_today())
    on conflict (user_id, mission_id) do update set status = 'in_progress', day = wib_today()
    where user_missions.status <> 'completed' or user_missions.day <> wib_today();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.complete_mission(mission_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if (select value from app_settings where key = 'mission_verification') <> 'demo_unverified' then
    return jsonb_build_object('ok', false, 'reason', 'verification_required', 'awarded_xp', 0);
  end if;
  return _complete_mission(uid, mission_id);
end $$;

create or replace function public.start_quest(quest_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); q quests; cur user_quest_progress; last_run int; d date := wib_today(); first text; paid boolean;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into q from quests where id = start_quest.quest_id and status = 'published' and is_active;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;
  select * into cur from user_quest_progress where user_id = uid and status = 'ongoing';
  if found then
    if cur.quest_id = q.id then
      select qm.mission_id into first from quest_missions qm where qm.quest_id = q.id and _can_do(q.id, cur.completed_mission_ids, qm.mission_id) order by position limit 1;
      return jsonb_build_object('ok', true, 'resumed', true, 'first_mission_id', first);
    end if;
    return jsonb_build_object('ok', false, 'reason', 'other_active', 'other_quest_id', cur.quest_id);
  end if;
  if q.end_date is not null and q.end_date < d then return jsonb_build_object('ok', false, 'reason', 'ended'); end if;
  if q.start_date is not null and q.start_date > d then return jsonb_build_object('ok', false, 'reason', 'upcoming'); end if;
  select max(run), coalesce(bool_or(reward_paid), false) into last_run, paid from user_quest_progress p where p.user_id = uid and p.quest_id = q.id;
  if last_run is not null and not q.replayable then return jsonb_build_object('ok', false, 'reason', 'completed'); end if;
  insert into user_quest_progress(user_id, quest_id, run, status, reward_paid) values (uid, q.id, coalesce(last_run, 0) + 1, 'ongoing', paid);
  select qm.mission_id into first from quest_missions qm where qm.quest_id = q.id and _can_do(q.id, '{}', qm.mission_id) order by position limit 1;
  return jsonb_build_object('ok', true, 'resumed', false, 'first_mission_id', first);
end $$;

-- Completes a mission as a checkpoint of the ongoing quest (same verification rule as complete_mission).
create or replace function public.complete_checkpoint(quest_id text, mission_id text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); up user_quest_progress; mid text := complete_checkpoint.mission_id;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into up from user_quest_progress p where p.user_id = uid and p.status = 'ongoing' and p.quest_id = complete_checkpoint.quest_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_ongoing', 'awarded_xp', 0); end if;
  if mid is null then
    select qm.mission_id into mid from quest_missions qm where qm.quest_id = up.quest_id and _can_do(up.quest_id, up.completed_mission_ids, qm.mission_id) order by qm.position limit 1;
  end if;
  if mid is null or not _can_do(up.quest_id, up.completed_mission_ids, mid) then return jsonb_build_object('ok', false, 'reason', 'not_allowed', 'awarded_xp', 0); end if;
  return complete_mission(mid);
end $$;

create or replace function public.daily_check_in() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d date := wib_today(); tx uuid; streak int := 0; x date;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  insert into xp_transactions(user_id, type, source_id, xp) values (uid, 'daily_checkin', d::text, 5) on conflict do nothing returning id into tx;
  if tx is not null then
    insert into daily_checkins(user_id, checkin_date, xp_transaction_id) values (uid, d, tx);
    update profiles set xp = xp + 5 where id = uid;
  end if;
  x := d; while exists (select 1 from daily_checkins where user_id = uid and checkin_date = x) loop streak := streak + 1; x := x - 1; end loop;
  if tx is null then return jsonb_build_object('ok', false, 'reason', 'already', 'streak', streak); end if;
  return jsonb_build_object('ok', true, 'awarded_xp', 5, 'tx', tx, 'streak', streak);
end $$;

create or replace function public.my_stats() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('xp', xp, 'points', points) from profiles where id = auth.uid() $$;

revoke all on function public.start_mission(text), public.complete_mission(text), public.start_quest(text), public.complete_checkpoint(text, text), public.daily_check_in(), public.my_stats() from public, anon;
grant execute on function public.start_mission(text), public.complete_mission(text), public.start_quest(text), public.complete_checkpoint(text, text), public.daily_check_in(), public.my_stats() to authenticated;
