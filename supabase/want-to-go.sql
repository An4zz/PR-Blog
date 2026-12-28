-- "Want to go" list
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again.
-- It adds one new table and changes nothing that is already there. The same
-- table is in setup.sql.

-- The places each person has saved for a future trip. Only they can see their list.
create table if not exists public.saved_places (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid not null references public.locations on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, location_id)
);

alter table public.saved_places enable row level security;
drop policy if exists "own list" on public.saved_places;
create policy "own list" on public.saved_places for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.saved_places to authenticated;

-- Tell the website's connection about the new table straight away.
notify pgrst, 'reload schema';
