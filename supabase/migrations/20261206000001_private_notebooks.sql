-- IDEON Private Notebooks Schema + Row Level Security

-- 1. Profiles table (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text,
  last_opened_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Projects table (all projects in a user's personal notebook)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_roadmap_id text not null,
  title text not null,
  idea text not null,
  roadmap jsonb not null,
  selected_plan_id text not null,
  selected_palette text,
  remembered_stages jsonb not null default '{}'::jsonb,
  checklist_state jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_user_roadmap_unique unique (user_id, client_roadmap_id)
);

create index if not exists idx_projects_user_order
  on public.projects (user_id, sort_order, created_at);

alter table public.projects enable row level security;

create policy "projects_select_own"
  on public.projects for select
  using (auth.uid() = user_id);

create policy "projects_insert_own"
  on public.projects for insert
  with check (auth.uid() = user_id);

create policy "projects_update_own"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "projects_delete_own"
  on public.projects for delete
  using (auth.uid() = user_id);

-- 3. User drafts table (per-user idea draft)
create table if not exists public.user_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  idea_draft text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.user_drafts enable row level security;

create policy "user_drafts_select_own"
  on public.user_drafts for select
  using (auth.uid() = user_id);

create policy "user_drafts_insert_own"
  on public.user_drafts for insert
  with check (auth.uid() = user_id);

create policy "user_drafts_update_own"
  on public.user_drafts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_drafts_delete_own"
  on public.user_drafts for delete
  using (auth.uid() = user_id);

-- 4. Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_drafts_updated_at on public.user_drafts;
create trigger trg_user_drafts_updated_at
  before update on public.user_drafts
  for each row execute function public.set_updated_at();

-- 5. Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fallback_name text;
begin
  fallback_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Notebook Owner'
  );

  insert into public.profiles (id, display_name, email)
  values (new.id, fallback_name, new.email)
  on conflict (id) do update
    set email = excluded.email,
        display_name = case
          when public.profiles.display_name = '' then excluded.display_name
          else public.profiles.display_name
        end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Ensure authenticated role has table privileges (RLS still enforces per-user ownership)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.profiles, public.projects, public.user_drafts to authenticated;
