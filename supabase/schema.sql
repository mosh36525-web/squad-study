-- Squad Study v2 — paste the entire file into Supabase SQL Editor and run.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'طالب جديد', avatar_url text,
  xp integer not null default 0 check (xp >= 0), streak integer not null default 0 check (streak >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null, duration_minutes integer not null check(duration_minutes between 1 and 1440),
  session_type text not null default 'pomodoro' check(session_type in ('pomodoro','stopwatch')),
  completed_at timestamptz not null default now()
);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(length(trim(title)) between 1 and 240), subject text,
  due_date timestamptz, completed boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 2 and 80),
  description text not null default '', subject text not null, icon text not null default '✦',
  created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid references public.study_groups(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check(role in ('owner','moderator','member')), joined_at timestamptz not null default now(),
  primary key(group_id,user_id)
);
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  code text not null, title text not null, description text not null default '', earned_at timestamptz not null default now(), unique(user_id,code)
);
create index if not exists study_sessions_user_date_idx on public.study_sessions(user_id,completed_at desc);
create index if not exists tasks_user_created_idx on public.tasks(user_id,created_at desc);
create index if not exists group_members_user_idx on public.group_members(user_id);
create index if not exists group_members_group_idx on public.group_members(group_id);

alter table public.profiles enable row level security;
alter table public.study_sessions enable row level security;
alter table public.tasks enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.achievements enable row level security;

do $$ begin
  create policy "Profiles readable by authenticated users" on public.profiles for select to authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Users insert own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Own sessions read" on public.study_sessions for select to authenticated using (auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Own sessions insert" on public.study_sessions for insert to authenticated with check (auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Own tasks all" on public.tasks for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Groups readable" on public.study_groups for select to authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Authenticated create groups" on public.study_groups for insert to authenticated with check (auth.uid()=created_by);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Membership readable" on public.group_members for select to authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Users join groups" on public.group_members for insert to authenticated with check (auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Users leave groups" on public.group_members for delete to authenticated using (auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Achievements readable" on public.achievements for select to authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Users earn own achievements" on public.achievements for insert to authenticated with check (auth.uid()=user_id);
exception when duplicate_object then null; end $$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','طالب جديد')) on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.touch_updated_at();

-- Realtime group chat. Messages are visible only to current group members.
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check(length(trim(content)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists group_messages_group_date_idx on public.group_messages(group_id,created_at);
alter table public.group_messages enable row level security;
do $$ begin
  create policy "Members read group messages" on public.group_messages for select to authenticated
  using (exists(select 1 from public.group_members gm where gm.group_id=group_messages.group_id and gm.user_id=auth.uid()));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Members send group messages" on public.group_messages for insert to authenticated
  with check (auth.uid()=user_id and exists(select 1 from public.group_members gm where gm.group_id=group_messages.group_id and gm.user_id=auth.uid()));
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.group_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Server-side / DB-enforced XP and streak calculation on study session completion
create or replace function public.apply_session_xp_and_streak()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  earned_xp integer;
  last_session_day date;
  today_day date := (new.completed_at at time zone 'utc')::date;
begin
  earned_xp := greatest(1, least(new.duration_minutes * 2, 2880));

  select max((completed_at at time zone 'utc')::date)
    into last_session_day
  from public.study_sessions
  where user_id = new.user_id and id <> new.id;

  update public.profiles
  set
    xp = xp + earned_xp,
    streak = case
      when last_session_day is null then 1
      when last_session_day = today_day then streak
      when last_session_day = today_day - 1 then streak + 1
      else 1
    end,
    updated_at = now()
  where id = new.user_id;

  return new;
end;
$$;

drop trigger if exists on_study_session_inserted on public.study_sessions;
create trigger on_study_session_inserted
after insert on public.study_sessions
for each row execute procedure public.apply_session_xp_and_streak();

-- Award XP once when a task transitions to completed = true
create or replace function public.apply_task_completion_xp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'UPDATE') and (old.completed is distinct from true) and (new.completed is true) then
    update public.profiles
    set xp = xp + 25, updated_at = now()
    where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_task_completed_trigger on public.tasks;
create trigger on_task_completed_trigger
after update of completed on public.tasks
for each row execute procedure public.apply_task_completion_xp();

-- Prevent direct client tampering with xp or streak on profiles
create or replace function public.guard_profile_xp_streak()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.xp := old.xp;
    new.streak := old.streak;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profiles_xp_streak on public.profiles;
create trigger guard_profiles_xp_streak
before update on public.profiles
for each row execute procedure public.guard_profile_xp_streak();