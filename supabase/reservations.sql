-- Reservations on trips
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again.
-- It adds one new table and changes nothing that is already there. The same
-- table is in setup.sql.

-- Booking details for something on a trip. They are kept apart from trip_items
-- because those become public when the trip is finished, and these never do.
create table if not exists public.trip_reservations (
  item_id    uuid primary key,
  trip_id    uuid not null,
  date       date,                      -- as booked, even if the item moves days
  party_size smallint check (party_size between 1 and 99),
  code       text check (length(code) <= 100),
  url        text check (url ~* '^https?://' and length(url) <= 4000),
  foreign key (trip_id, item_id) references public.trip_items (trip_id, id) on delete cascade
);
create index if not exists trip_reservations_trip_idx on public.trip_reservations (trip_id);

-- Only people on the trip can see or change these, even once it is finished.
alter table public.trip_reservations enable row level security;
drop policy if exists "members only" on public.trip_reservations;
create policy "members only" on public.trip_reservations for all to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
grant select, insert, update, delete on public.trip_reservations to authenticated;

-- Tell the website's connection about the new table straight away.
notify pgrst, 'reload schema';
