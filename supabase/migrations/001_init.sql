-- Taper Plan accounts. Optional. The app runs locally with no keys.
-- Photos are stored inside the job JSON. Keep sets small.

create table if not exists public.pricing (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.pricing enable row level security;
alter table public.jobs enable row level security;

drop policy if exists "pricing_owner_all" on public.pricing;
drop policy if exists "jobs_owner_all" on public.jobs;

create policy "pricing_owner_all"
  on public.pricing
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "jobs_owner_all"
  on public.jobs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.pricing to authenticated;
grant select, insert, update, delete on public.jobs to authenticated;
