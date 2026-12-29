-- "I'm going" and dislike on trips
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again.
-- It adds one new table and changes nothing that is already there. The same
-- table is in setup.sql.

-- Who is going to something on a trip, and who would rather skip it. Likes stay
-- in trip_item_likes, which become public when the trip is finished; these don't.
create table if not exists public.trip_item_votes (
  trip_id uuid not null,
  item_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  vote    text not null check (vote in ('going', 'dislike')),
  primary key (item_id, user_id, vote),
  foreign key (trip_id, item_id) references public.trip_items (trip_id, id) on delete cascade
);
create index if not exists trip_item_votes_trip_idx on public.trip_item_votes (trip_id);

-- People on the trip see everyone's votes, and each person casts only their own.
alter table public.trip_item_votes enable row level security;
drop policy if exists "members read" on public.trip_item_votes;
drop policy if exists "own vote" on public.trip_item_votes;
drop policy if exists "own unvote" on public.trip_item_votes;
create policy "members read" on public.trip_item_votes for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "own vote" on public.trip_item_votes for insert to authenticated
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));
create policy "own unvote" on public.trip_item_votes for delete to authenticated
  using (user_id = auth.uid());
grant select, insert, delete on public.trip_item_votes to authenticated;

-- Tell the website's connection about the new table straight away.
notify pgrst, 'reload schema';
