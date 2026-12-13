-- Squad Study schema. Paste into Supabase > SQL Editor > Run.
-- NOTE: students log in with their Student Code (no auth), so policies are open to the anon key.
-- Tighten them (or add Supabase Auth) before storing anything sensitive.

create table if not exists public.squads (
  code text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  code text primary key,
  name text not null,
  age int not null default 0,
  grade text not null default '',
  curriculum text not null default '',
  subjects text[] not null default '{}',
  avatar text not null default 'emoji:🦊',
  xp int not null default 0,
  coins int not null default 0,
  streak int not null default 0,
  last_study date,
  squad_id text references public.squads(code) on delete set null,
  squad_name text not null default '',
  buddy text not null default '',
  badge text not null default '',
  owned text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create index if not exists students_squad_idx on public.students(squad_id);

alter table public.squads enable row level security;
alter table public.students enable row level security;

drop policy if exists "squads open" on public.squads;
create policy "squads open" on public.squads for all to anon, authenticated using (true) with check (true);
drop policy if exists "students open" on public.students;
create policy "students open" on public.students for all to anon, authenticated using (true) with check (true);

-- Avatar storage bucket (public read)
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars read" on storage.objects;
create policy "avatars read" on storage.objects for select to anon, authenticated using (bucket_id = 'avatars');
drop policy if exists "avatars insert" on storage.objects;
create policy "avatars insert" on storage.objects for insert to anon, authenticated with check (bucket_id = 'avatars');
drop policy if exists "avatars update" on storage.objects;
create policy "avatars update" on storage.objects for update to anon, authenticated using (bucket_id = 'avatars');

-- Realtime (squad leaderboards update live). Room presence/voice use Realtime Broadcast, which needs no tables.
do $$ begin
  alter publication supabase_realtime add table public.students;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.squads;
exception when duplicate_object then null; end $$;