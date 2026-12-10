-- Daymark Cloud Sync Schema for Supabase (Postgres)
-- Multi-user safe composite primary keys (user_id, id) + strict RLS.

create extension if not exists pgcrypto;

-- 1. Subjects / Study Tags
create table if not exists public.subjects (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

create index if not exists idx_subjects_user_updated
  on public.subjects (user_id, updated_at);

revoke all on table public.subjects from anon;
grant select, insert, update, delete on table public.subjects to authenticated;
alter table public.subjects enable row level security;

create policy "Users can view own subjects"
  on public.subjects for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own subjects"
  on public.subjects for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own subjects"
  on public.subjects for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own subjects"
  on public.subjects for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Date-wise Study Sessions
create table if not exists public.study_sessions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date_key text not null,
  subject_id text not null,
  start_time bigint not null,
  end_time bigint not null,
  duration_sec integer not null check (duration_sec >= 0),
  mode text not null check (mode in ('stopwatch', 'pomodoro', 'manual')),
  note text not null default '',
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

create index if not exists idx_study_sessions_user_date
  on public.study_sessions (user_id, date_key);

create index if not exists idx_study_sessions_user_updated
  on public.study_sessions (user_id, updated_at);

revoke all on table public.study_sessions from anon;
grant select, insert, update, delete on table public.study_sessions to authenticated;
alter table public.study_sessions enable row level security;

create policy "Users can view own sessions"
  on public.study_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own sessions"
  on public.study_sessions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own sessions"
  on public.study_sessions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own sessions"
  on public.study_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Daily Study Checklist Tasks
create table if not exists public.study_tasks (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date_key text not null,
  subject_id text,
  title text not null,
  completed boolean not null default false,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

create index if not exists idx_study_tasks_user_date
  on public.study_tasks (user_id, date_key);

revoke all on table public.study_tasks from anon;
grant select, insert, update, delete on table public.study_tasks to authenticated;
alter table public.study_tasks enable row level security;

create policy "Users can view own tasks"
  on public.study_tasks for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own tasks"
  on public.study_tasks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own tasks"
  on public.study_tasks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own tasks"
  on public.study_tasks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. User Preferences (Daily Goal & Pomodoro Settings)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_goal_minutes integer not null default 240,
  pomodoro_focus_min integer not null default 25,
  pomodoro_short_break_min integer not null default 5,
  pomodoro_long_break_min integer not null default 15,
  theme text not null default 'dark',
  keep_screen_awake boolean not null default false,
  target_exam_title text not null default '',
  target_exam_date text not null default '',
  updated_at bigint not null
);

revoke all on table public.user_settings from anon;
grant select, insert, update, delete on table public.user_settings to authenticated;
alter table public.user_settings enable row level security;

create policy "Users can view own settings"
  on public.user_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own settings"
  on public.user_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own settings"
  on public.user_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
