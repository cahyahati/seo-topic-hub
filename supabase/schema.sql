-- Topic Hub — Supabase Schema
-- Run this entire file in Supabase Dashboard → SQL Editor → New Query

-- Enable trigram similarity extension for fuzzy title matching
create extension if not exists pg_trgm;

-- =====================
-- TABLES
-- =====================

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.writers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text,
  created_at timestamptz not null default now()
);

create type topic_status as enum ('Idea', 'Ready to Assign', 'Assigned', 'In Review', 'Published');

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  brief text default '',
  primary_keywords text[] not null default '{}',
  secondary_keywords text[] not null default '{}',
  status topic_status not null default 'Idea',
  writer_id uuid references public.writers(id) on delete set null,
  assigned_at timestamptz,
  deadline date,
  published_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);

-- =====================
-- INDEXES
-- =====================
create index if not exists idx_topics_user on public.topics(user_id);
create index if not exists idx_topics_project on public.topics(project_id);
create index if not exists idx_topics_writer on public.topics(writer_id);
create index if not exists idx_topics_status on public.topics(status);
create index if not exists idx_topics_title_trgm on public.topics using gin (title gin_trgm_ops);
create index if not exists idx_topics_primary_kw on public.topics using gin (primary_keywords);
create index if not exists idx_activity_topic on public.activity_log(topic_id);

-- =====================
-- UPDATED_AT TRIGGER
-- =====================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists tg_topics_updated on public.topics;
create trigger tg_topics_updated before update on public.topics
for each row execute function public.set_updated_at();

-- =====================
-- AUTO-SET assigned_at
-- =====================
create or replace function public.sync_assigned_at()
returns trigger language plpgsql as $$
begin
  if NEW.status = 'Assigned' and (OLD.status is distinct from 'Assigned' or NEW.assigned_at is null) then
    NEW.assigned_at = coalesce(NEW.assigned_at, now());
  end if;
  return NEW;
end $$;

drop trigger if exists tg_topics_assigned on public.topics;
create trigger tg_topics_assigned before insert or update on public.topics
for each row execute function public.sync_assigned_at();

-- =====================
-- DUPLICATE DETECTION RPC
-- =====================
-- Call: select * from find_duplicates('title text', array['kw1','kw2']);
create or replace function public.find_duplicates(
  p_title text,
  p_primary_keywords text[],
  p_exclude_id uuid default null
)
returns table (
  id uuid,
  project_id uuid,
  title text,
  primary_keywords text[],
  match_reason text,
  similarity real
) language plpgsql security definer as $$
begin
  return query
  select t.id, t.project_id, t.title, t.primary_keywords,
    case
      when t.primary_keywords && p_primary_keywords then 'Primary keyword overlap'
      else 'Title similarity'
    end as match_reason,
    similarity(t.title, p_title) as sim
  from public.topics t
  where t.user_id = auth.uid()
    and (p_exclude_id is null or t.id <> p_exclude_id)
    and (
      t.primary_keywords && p_primary_keywords
      or similarity(t.title, p_title) > 0.5
    )
  order by sim desc, t.created_at desc
  limit 10;
end $$;

-- =====================
-- ROW LEVEL SECURITY
-- =====================
alter table public.projects enable row level security;
alter table public.writers enable row level security;
alter table public.topics enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists p_projects on public.projects;
create policy p_projects on public.projects for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists p_writers on public.writers;
create policy p_writers on public.writers for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists p_topics on public.topics;
create policy p_topics on public.topics for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists p_activity on public.activity_log;
create policy p_activity on public.activity_log for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
