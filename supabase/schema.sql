-- LeaVIT: College Attendance & Leave Planner Schema (Supabase / PostgreSQL)
-- Run this in your Supabase SQL Editor to initialize tables & Row Level Security.

create extension if not exists "pgcrypto";

-- 1. Calendars
create table if not exists public.calendars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  start_date date not null,
  cutoff_date date not null,
  active_exam text not null default 'cat2',
  exam_cutoffs jsonb not null default '{"cat1":"2026-12-14","cat2":"2027-02-04","tee":"2027-03-09"}'::jsonb,
  avail_sectional_holidays boolean not null default false,
  holidays jsonb not null default '[]'::jsonb,
  non_instructional_ranges jsonb not null default '[]'::jsonb,
  day_order_overrides jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.calendars enable row level security;

create policy "Users can view their own calendars"
  on public.calendars for select
  using (auth.uid() = user_id);

create policy "Users can insert their own calendars"
  on public.calendars for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own calendars"
  on public.calendars for update
  using (auth.uid() = user_id);

create policy "Users can delete their own calendars"
  on public.calendars for delete
  using (auth.uid() = user_id);

-- 2. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  calendar_id uuid not null references public.calendars(id) on delete cascade,
  code text not null,
  name text not null,
  days text[] not null default '{}',
  slots jsonb not null default '[]'::jsonb,
  late_start_offset integer not null default 0,
  already_missed integer not null default 0,
  target_percent numeric not null default 75,
  anchor_date date,
  anchor_conducted integer,
  anchor_attended integer,
  created_at timestamptz not null default now()
);

alter table public.subjects enable row level security;

create policy "Users can view their own subjects"
  on public.subjects for select
  using (auth.uid() = user_id);

create policy "Users can insert their own subjects"
  on public.subjects for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own subjects"
  on public.subjects for update
  using (auth.uid() = user_id);

create policy "Users can delete their own subjects"
  on public.subjects for delete
  using (auth.uid() = user_id);

-- 3. Planned Leaves
create table if not exists public.planned_leaves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  calendar_id uuid not null references public.calendars(id) on delete cascade,
  leave_date date not null,
  note text,
  subject_codes text[],
  created_at timestamptz not null default now(),
  unique (user_id, calendar_id, leave_date)
);

alter table public.planned_leaves enable row level security;

create policy "Users can view their own planned leaves"
  on public.planned_leaves for select
  using (auth.uid() = user_id);

create policy "Users can insert their own planned leaves"
  on public.planned_leaves for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own planned leaves"
  on public.planned_leaves for update
  using (auth.uid() = user_id);

create policy "Users can delete their own planned leaves"
  on public.planned_leaves for delete
  using (auth.uid() = user_id);
