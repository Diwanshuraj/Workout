-- ============================================================================
-- GYMLIFE x Supabase — Complete Database Schema with Row Level Security (RLS)
-- Hardened per Supabase Postgres Best Practices:
--   - Explicit TO authenticated / TO anon roles on every policy
--   - Initplan-cached (select auth.uid()) ownership predicates
--   - UPDATE policies include both USING and WITH CHECK
--   - SECURITY DEFINER trigger function revoked from PUBLIC/anon/authenticated
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Linked to Supabase auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default 'Athlete',
  goal text not null default 'Muscle Gain',
  unit text not null default 'kg' check (unit in ('kg', 'lbs')),
  weight_kg numeric(6,2) default 75,
  height_cm numeric(6,2) default 178,
  age integer default 26,
  gender text default 'male',
  activity_level text default 'moderate',
  sound boolean default true,
  dark_mode boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ( (select auth.uid()) = id );

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ( (select auth.uid()) = id );

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ( (select auth.uid()) = id )
  with check ( (select auth.uid()) = id );

-- Auto-create profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, goal)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Athlete'), '@', 1)),
    coalesce(new.raw_user_meta_data->>'goal', 'Muscle Gain')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. CUSTOM EXERCISES (Per-user)
-- ----------------------------------------------------------------------------
create table if not exists public.custom_exercises (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text not null default 'Full Body',
  equipment text not null default 'Bodyweight',
  difficulty text not null default 'Intermediate',
  category text default 'Strength',
  calories_per_min numeric(5,2) default 6,
  default_sets integer default 3,
  default_reps integer default 10,
  rest_seconds integer default 60,
  gif_url text default '',
  secondary_muscles jsonb default '[]'::jsonb,
  instructions jsonb default '[]'::jsonb,
  tips text default '',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.custom_exercises enable row level security;

drop policy if exists "Users select own custom exercises" on public.custom_exercises;
drop policy if exists "Users manage own custom exercises" on public.custom_exercises;
create policy "Users select own custom exercises"
  on public.custom_exercises for select
  to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users insert own custom exercises"
  on public.custom_exercises for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users update own custom exercises"
  on public.custom_exercises for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users delete own custom exercises"
  on public.custom_exercises for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- ----------------------------------------------------------------------------
-- 3. ROUTINES / SPLITS (Per-user)
-- ----------------------------------------------------------------------------
create table if not exists public.routines (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  category text default 'Custom',
  difficulty text default 'Intermediate',
  duration_minutes integer default 45,
  target_muscle text default 'Full Body',
  description text default '',
  exercise_ids jsonb not null default '[]'::jsonb,
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.routines enable row level security;

drop policy if exists "Users manage own routines" on public.routines;
create policy "Users select own routines"
  on public.routines for select
  to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users insert own routines"
  on public.routines for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users update own routines"
  on public.routines for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users delete own routines"
  on public.routines for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- ----------------------------------------------------------------------------
-- 4. WORKOUT LOGS (Completed sessions history)
-- ----------------------------------------------------------------------------
create table if not exists public.workout_logs (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id text,
  title text not null,
  workout_date timestamptz not null default now(),
  duration_seconds integer not null default 0,
  calories_burned integer not null default 0,
  total_volume numeric(12,2) not null default 0,
  exercises jsonb not null default '[]'::jsonb,
  notes text default '',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_workout_logs_user_date
  on public.workout_logs (user_id, workout_date desc);

alter table public.workout_logs enable row level security;

drop policy if exists "Users manage own workout logs" on public.workout_logs;
create policy "Users select own workout logs"
  on public.workout_logs for select
  to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users insert own workout logs"
  on public.workout_logs for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users update own workout logs"
  on public.workout_logs for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users delete own workout logs"
  on public.workout_logs for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- ----------------------------------------------------------------------------
-- 5. ACTIVE WORKOUT SESSION (Single live session synced across phone & PC)
-- ----------------------------------------------------------------------------
create table if not exists public.active_sessions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  session_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.active_sessions enable row level security;

drop policy if exists "Users manage own active session" on public.active_sessions;
create policy "Users select own active session"
  on public.active_sessions for select
  to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users insert own active session"
  on public.active_sessions for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users update own active session"
  on public.active_sessions for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users delete own active session"
  on public.active_sessions for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- ----------------------------------------------------------------------------
-- 6. CONTACT MESSAGES (Public insert from Contact form)
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone_or_website text default '',
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Anyone can submit contact message" on public.contact_messages;
create policy "Anyone can submit contact message"
  on public.contact_messages for insert
  to anon, authenticated
  with check (
    length(trim(name)) > 0
    and length(trim(email)) > 0
    and length(trim(message)) > 0
  );

-- ----------------------------------------------------------------------------
-- 7. NEWSLETTER SUBSCRIBERS (Public insert from Footer form)
-- ----------------------------------------------------------------------------
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "Anyone can subscribe newsletter" on public.newsletter_subscribers;
create policy "Anyone can subscribe newsletter"
  on public.newsletter_subscribers for insert
  to anon, authenticated
  with check ( length(trim(email)) > 0 );

-- ----------------------------------------------------------------------------
-- 8. EXPLICIT DATA API GRANTS (Ensures PostgREST access with RLS enforced)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.custom_exercises to authenticated;
grant select, insert, update, delete on public.routines to authenticated;
grant select, insert, update, delete on public.workout_logs to authenticated;
grant select, insert, update, delete on public.active_sessions to authenticated;
grant insert on public.contact_messages to anon, authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
