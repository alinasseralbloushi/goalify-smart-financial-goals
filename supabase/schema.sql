-- Goalify – Smart Financial Goals
-- Supabase PostgreSQL Schema

create extension if not exists "pgcrypto";

-- 1. Financial Goals Table
create table if not exists public.goalify_goals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0 and char_length(name) <= 120),
  category text not null default 'other' check (
    category in ('car', 'tech', 'travel', 'education', 'emergency', 'home', 'lifestyle', 'other')
  ),
  target_amount numeric(12, 2) not null check (target_amount >= 1),
  current_savings numeric(12, 2) not null default 0 check (current_savings >= 0),
  contribution_amount numeric(12, 2) not null check (contribution_amount >= 1),
  contribution_frequency text not null default 'monthly' check (
    contribution_frequency in ('weekly', 'monthly')
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Savings Contributions History Table
create table if not exists public.goalify_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goalify_goals(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);

-- 3. AI Financial Assistant Messages Table
create table if not exists public.goalify_ai_messages (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- Indexes for fast queries
create index if not exists idx_goalify_goals_created_at
  on public.goalify_goals (created_at desc);

create index if not exists idx_goalify_contributions_goal_id_created_at
  on public.goalify_contributions (goal_id, created_at desc);

create index if not exists idx_goalify_contributions_created_at
  on public.goalify_contributions (created_at desc);

create index if not exists idx_goalify_ai_messages_created_at
  on public.goalify_ai_messages (created_at asc);

-- Row Level Security (enabled with API access policies for MVP single-workspace usage)
alter table public.goalify_goals enable row level security;
alter table public.goalify_contributions enable row level security;
alter table public.goalify_ai_messages enable row level security;

drop policy if exists "goalify_goals_all_access" on public.goalify_goals;
create policy "goalify_goals_all_access"
  on public.goalify_goals
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "goalify_contributions_all_access" on public.goalify_contributions;
create policy "goalify_contributions_all_access"
  on public.goalify_contributions
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "goalify_ai_messages_all_access" on public.goalify_ai_messages;
create policy "goalify_ai_messages_all_access"
  on public.goalify_ai_messages
  for all
  to anon, authenticated
  using (true)
  with check (true);
