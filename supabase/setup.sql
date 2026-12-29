-- Ven Conmigo — Supabase setup (Locations + Posts + Comments model).
-- Run this once in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Safe to re-run: uses IF NOT EXISTS / DROP POLICY guards.
--
-- Model:
--   locations  — a physical place (name, pin, category). Has its own comment thread.
--   posts      — one person's visit/review of a location (stars, photos, notes).
--                A location's overall rating is the average of its posts' stars.
--   comments   — attached to EITHER a location or a post (a discussion thread).
--   profiles   — each account's name and picture; see section 4e.
--   saved_places — each person's "Want to go" list; see section 4f.
--   trips      — shared itineraries; see section 4c.

-- 1. Locations ---------------------------------------------------------------
create table if not exists public.locations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null,            -- beach|restaurant|bar|hike|landmark|hotel|shop|activity|other
  latitude    double precision not null,
  longitude   double precision not null,
  gmaps_url   text,
  website_url text,
  user_id     uuid references auth.users on delete set null,
  author_name text not null,
  created_at  timestamptz not null default now()
);
-- Added later, so they aren't in the table above. The nickname is what the family
-- calls a place, such as "the chicken place".
alter table public.locations add column if not exists address text;
alter table public.locations add column if not exists nickname text;
-- A looked-up price from 1 to 5, shown until a review gives one.
alter table public.locations add column if not exists price_guide smallint
  check (price_guide between 1 and 5);
create index if not exists locations_category_idx on public.locations (category);
-- What else a place is besides its main type (category), such as a hotel's restaurant.
alter table public.locations add column if not exists other_types text[];
-- Quick facts about a place, such as calm water or bathrooms. The names are in
-- src/data/facts.ts.
alter table public.locations add column if not exists facts text[]
  check (cardinality(facts) <= 20);
-- Opening hours and phone number. The shape of the hours is PlaceHours in
-- src/lib/types.ts.
alter table public.locations add column if not exists hours jsonb
  check (jsonb_typeof(hours) = 'object' and length(hours::text) <= 4000);
alter table public.locations add column if not exists phone text
  check (length(phone) <= 40);

-- 2. Posts (a visit/review of a location) ------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations on delete cascade,
  rating      numeric(2, 1) not null,
  notes       text,
  photo_urls  text[] not null default '{}',
  user_id     uuid references auth.users on delete set null,
  author_name text not null,
  created_at  timestamptz not null default now()
);
-- 1 to 5 stars in half steps. Ratings were whole numbers at first, so this also
-- changes the column in databases from then.
alter table public.posts drop constraint if exists posts_rating_check;
alter table public.posts alter column rating type numeric(2, 1);
alter table public.posts add constraint posts_rating_check
  check (rating between 1 and 5 and rating * 2 = floor(rating * 2));
-- What it cost, from 1 ($, free or under $10 a person) to 5 ($$$$$, over $100).
alter table public.posts add column if not exists price smallint
  check (price between 1 and 5);
create index if not exists posts_location_idx on public.posts (location_id);

-- 3. Comments (thread on a location OR a post) -------------------------------
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations on delete cascade,
  post_id     uuid references public.posts on delete cascade,
  body        text not null,
  user_id     uuid references auth.users on delete set null,
  author_name text not null,
  created_at  timestamptz not null default now(),
  -- A comment targets exactly one of: a location or a post.
  constraint comment_target_chk check (
    (location_id is not null)::int + (post_id is not null)::int = 1
  )
);
create index if not exists comments_location_idx on public.comments (location_id);
create index if not exists comments_post_idx     on public.comments (post_id);

-- 4. Row Level Security: public read, author-only changes --------------------
-- Every row records the account that created it. The database fills this in, so
-- it can't be left out, and the insert policy stops anyone posting as someone
-- else.
alter table public.locations alter column user_id set default auth.uid();
alter table public.posts     alter column user_id set default auth.uid();
alter table public.comments  alter column user_id set default auth.uid();

-- Admins can edit or remove anything, including rows from before accounts were
-- recorded (their user_id is empty). See "Make yourself an admin" in README.md.
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
-- No policies on purpose: the list can only be changed from the SQL Editor.
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

do $$
declare t text;
begin
  foreach t in array array['locations', 'posts', 'comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('drop policy if exists "auth insert" on public.%I', t);
    execute format('drop policy if exists "auth update" on public.%I', t);
    execute format('drop policy if exists "auth delete" on public.%I', t);
    execute format('drop policy if exists "own insert" on public.%I', t);
    execute format('drop policy if exists "own update" on public.%I', t);
    execute format('drop policy if exists "own delete" on public.%I', t);
    execute format('create policy "public read" on public.%I for select using (true)', t);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin())', t);
  end loop;

  foreach t in array array['posts', 'comments'] loop
    execute format('create policy "own delete" on public.%I for delete to authenticated using (user_id = auth.uid() or public.is_admin())', t);
  end loop;
end $$;

-- Deleting a place deletes its reviews too, so its creator can only do it while
-- nobody else has reviewed it.
create policy "own delete" on public.locations for delete to authenticated using (
  public.is_admin()
  or (
    user_id = auth.uid()
    and not exists (
      select 1 from public.posts p
      where p.location_id = locations.id and p.user_id is distinct from auth.uid()
    )
  )
);

-- Anyone logged in can keep a place's facts right, not just whoever added it. The
-- policies above still guard everything else about a place.
create or replace function public.set_place_facts(place uuid, new_facts text[]) returns void
language sql security definer set search_path = ''
as $$ update public.locations set facts = new_facts where id = place $$;
revoke execute on function public.set_place_facts(uuid, text[]) from public, anon;
grant execute on function public.set_place_facts(uuid, text[]) to authenticated;

-- The same goes for hours and phone numbers, which change more often than the rest.
create or replace function public.set_place_hours(place uuid, new_hours jsonb, new_phone text)
returns void
language sql security definer set search_path = ''
as $$
  update public.locations set hours = new_hours, phone = new_phone where id = place
$$;
revoke execute on function public.set_place_hours(uuid, jsonb, text) from public, anon;
grant execute on function public.set_place_hours(uuid, jsonb, text) to authenticated;

-- 4b. Feedback (bug reports + suggestions) -----------------------------------
-- Anyone (even anonymous visitors) can submit; only logged-in users can read
-- and manage submissions.
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('bug', 'suggestion')),
  message     text not null,
  page        text,
  author_name text,
  status      text not null default 'open' check (status in ('open', 'resolved')),
  created_at  timestamptz not null default now()
);

alter table public.feedback enable row level security;
drop policy if exists "anyone insert feedback" on public.feedback;
drop policy if exists "auth read feedback"    on public.feedback;
drop policy if exists "auth update feedback"  on public.feedback;
drop policy if exists "auth delete feedback"  on public.feedback;

create policy "anyone insert feedback" on public.feedback
  for insert with check (true);
create policy "auth read feedback" on public.feedback
  for select to authenticated using (true);
create policy "auth update feedback" on public.feedback
  for update to authenticated using (true) with check (true);
create policy "auth delete feedback" on public.feedback
  for delete to authenticated using (true);

-- 4c. Trips -------------------------------------------------------------------
-- A trip starts as a private plan that only its members can see, and becomes
-- public when the organizer finishes it.
--
--   trips            title, dates, planning/finished. owner_id is the organizer.
--   trip_members     names on the trip; user_id is set once that person joins.
--   trip_days        ordered days. The date is trips.start_date + position.
--   trip_items       a blog place, a new pin or a plain note. No day = an idea.
--   trip_item_likes  who likes which item.
--   trip_item_votes  who is going to an item, and who dislikes it. Members only, always.
--   trip_invites     the secret code in a trip's invite link.
--   trip_reservations  an item's booking link, code and party size. Members only, always.
create table if not exists public.trips (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (length(trim(title)) > 0),
  summary         text,
  start_date      date,                 -- empty while the group decides
  status          text not null default 'planning' check (status in ('planning', 'finished')),
  cover_photo_url text,
  owner_id        uuid default auth.uid() references auth.users on delete set null,
  created_at      timestamptz not null default now()
);

create table if not exists public.trip_members (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  user_id    uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);

create table if not exists public.trip_days (
  id       uuid primary key default gen_random_uuid(),
  trip_id  uuid not null references public.trips on delete cascade,
  position int not null,
  title    text,
  unique (trip_id, id)
);

create table if not exists public.trip_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips on delete cascade,
  day_id      uuid,
  name        text not null check (length(trim(name)) > 0),
  note        text,
  location_id uuid references public.locations on delete set null,
  -- Set only for a new place that isn't on the blog yet.
  category    text,
  latitude    double precision,
  longitude   double precision,
  done        boolean not null default false,
  user_id     uuid default auth.uid() references auth.users on delete set null,
  author_name text not null,
  created_at  timestamptz not null default now(),
  unique (trip_id, id),
  -- Removing a day sends its items back to the ideas list.
  foreign key (trip_id, day_id) references public.trip_days (trip_id, id)
    on delete set null (day_id)
);

create table if not exists public.trip_item_likes (
  trip_id uuid not null,
  item_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (item_id, user_id),
  foreign key (trip_id, item_id) references public.trip_items (trip_id, id) on delete cascade
);

create table if not exists public.trip_invites (
  trip_id uuid primary key references public.trips on delete cascade,
  code    uuid not null unique default gen_random_uuid()
);

create index if not exists trip_members_user_idx on public.trip_members (user_id);
create index if not exists trip_days_trip_idx    on public.trip_days (trip_id);
create index if not exists trip_items_trip_idx   on public.trip_items (trip_id);

-- Roughly when something happens on its day. Each day is sorted by it.
alter table public.trip_items add column if not exists time_of_day time;
-- The same as locations.other_types, for a new place that isn't on the blog yet.
alter table public.trip_items add column if not exists other_types text[];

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

-- The trip item a review came from. One review per person per item.
alter table public.posts add column if not exists trip_item_id uuid
  references public.trip_items on delete set null;
create unique index if not exists posts_trip_item_idx
  on public.posts (trip_item_id, user_id);

-- These run as the owner of the function so that the policies below can look at
-- other trip tables without triggering those tables' own policies.
create or replace function public.is_trip_owner(trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.trips where id = trip and owner_id = auth.uid()) $$;

create or replace function public.is_trip_member(trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_trip_owner(trip) or exists (
    select 1 from public.trip_members where trip_id = trip and user_id = auth.uid()
  )
$$;

create or replace function public.is_trip_finished(trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.trips where id = trip and status = 'finished') $$;

do $$
declare t text; p record;
begin
  -- Drop every policy on these tables, so re-running always matches this file.
  for p in select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('trips', 'trip_members', 'trip_days', 'trip_items', 'trip_item_likes', 'trip_invites')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  foreach t in array array['trips', 'trip_members', 'trip_days', 'trip_items', 'trip_item_likes', 'trip_invites'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  foreach t in array array['trip_members', 'trip_days', 'trip_items', 'trip_item_likes'] loop
    execute format('create policy "read" on public.%I for select using (public.is_trip_finished(trip_id) or public.is_trip_member(trip_id))', t);
  end loop;

  foreach t in array array['trip_days', 'trip_items'] loop
    execute format('create policy "members update" on public.%I for update to authenticated using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id))', t);
    execute format('create policy "members delete" on public.%I for delete to authenticated using (public.is_trip_member(trip_id))', t);
  end loop;
end $$;

create policy "read" on public.trips for select
  using (status = 'finished' or owner_id = auth.uid() or public.is_trip_member(id));
create policy "own insert" on public.trips for insert to authenticated
  with check (owner_id = auth.uid());
create policy "members update" on public.trips for update to authenticated
  using (public.is_trip_member(id) or (status = 'finished' and public.is_admin()))
  with check (true); -- guard_trip() below limits what each person can change
create policy "owner delete" on public.trips for delete to authenticated
  using (owner_id = auth.uid() or (status = 'finished' and public.is_admin()));

create policy "members insert" on public.trip_days for insert to authenticated
  with check (public.is_trip_member(trip_id));
create policy "members insert" on public.trip_items for insert to authenticated
  with check (public.is_trip_member(trip_id) and user_id = auth.uid());

-- The organizer adds names; an account is only ever attached by its own user.
create policy "owner insert" on public.trip_members for insert to authenticated
  with check (public.is_trip_owner(trip_id) and (user_id is null or user_id = auth.uid()));
-- The organizer can remove anyone else, and anyone else can leave.
create policy "remove or leave" on public.trip_members for delete to authenticated
  using (public.is_trip_owner(trip_id) is distinct from (user_id is not distinct from auth.uid()));

create policy "own like" on public.trip_item_likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));
create policy "own unlike" on public.trip_item_likes for delete to authenticated
  using (user_id = auth.uid());

-- Never public, even once the trip is finished.
alter table public.trip_reservations enable row level security;
drop policy if exists "members only" on public.trip_reservations;
create policy "members only" on public.trip_reservations for all to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
grant select, insert, update, delete on public.trip_reservations to authenticated;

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

create policy "owner manages" on public.trip_invites for all to authenticated
  using (public.is_trip_owner(trip_id)) with check (public.is_trip_owner(trip_id));

-- Everyone on a trip can edit it, but only the organizer can make it public or
-- private again, and nobody can hand it to another account.
create or replace function public.guard_trip() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if; -- SQL Editor, account deletion
  if new.owner_id is distinct from old.owner_id then
    raise exception 'A trip can''t change organizer.';
  end if;
  if new.status <> old.status
    and old.owner_id is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Only the organizer can finish a trip or make it private again.';
  end if;
  return new;
end $$;
drop trigger if exists guard_trip on public.trips;
create trigger guard_trip before update on public.trips
  for each row execute function public.guard_trip();

-- What an invite link shows before joining: the title and the unclaimed names.
create or replace function public.invite_preview(invite uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'trip_id', t.id,
    'title', t.title,
    'already_joined', public.is_trip_member(t.id),
    'names', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.created_at, m.name)
      from public.trip_members m where m.trip_id = t.id and m.user_id is null
    ), '[]'::jsonb)
  )
  from public.trip_invites i join public.trips t on t.id = i.trip_id
  where i.code = invite
$$;

-- Join as one of the unclaimed names, or under a new one. Returns the trip.
create or replace function public.join_trip(invite uuid, member uuid, new_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare trip uuid;
begin
  if auth.uid() is null then raise exception 'Log in to join a trip.'; end if;
  select trip_id into trip from public.trip_invites where code = invite;
  if trip is null then raise exception 'This invite link no longer works. Ask for a new one.'; end if;
  if public.is_trip_member(trip) then return trip; end if;

  if member is null then
    insert into public.trip_members (trip_id, name, user_id) values (trip, trim(new_name), auth.uid());
  else
    update public.trip_members set user_id = auth.uid()
      where id = member and trip_id = trip and user_id is null;
    if not found then raise exception 'Someone has already joined with that name.'; end if;
  end if;
  return trip;
end $$;

revoke execute on function public.invite_preview(uuid), public.join_trip(uuid, uuid, text) from public, anon;
grant execute on function public.invite_preview(uuid), public.join_trip(uuid, uuid, text) to authenticated;

-- 4d. Google share links ----------------------------------------------------
-- Add place can be filled in from a Google link. Short links only say where they
-- lead once opened, and Google blocks web pages from doing that, so the database
-- does it. It only ever contacts Google's own link services.
create extension if not exists http with schema extensions;

create or replace function public.expand_google_link(link text) returns text
language plpgsql security definer set search_path = ''
as $$
declare next_url text;
begin
  for hop in 1..5 loop
    -- Anything else is where the link leads, so it is returned, not opened.
    exit when link !~* '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|share\.google/|g\.co/kgs/|(www\.)?google\.com/share\.google\?)[^[:space:]]+$';
    -- http_head stops at each redirect, so every step is checked above. Google
    -- only answers share.google? to a normal request, which goes on to open the
    -- page it leads to. Only the address of that page is used, never what's on it.
    select h.value into next_url
      from (
        select (case when link ~* '/share\.google\?'
          then extensions.http_get(link) else extensions.http_head(link) end).headers
      ) r, unnest(r.headers) with ordinality h(field, value, n)
      where lower(h.field) = 'location' order by h.n limit 1;
    if next_url is null then
      raise exception 'Google didn''t recognize that link. Copy it again from Share in Google.';
    end if;
    link := next_url;
  end loop;
  return link;
end $$;

revoke execute on function public.expand_google_link(text) from public, anon;
grant execute on function public.expand_google_link(text) to authenticated;

-- 4e. Profiles ----------------------------------------------------------------
-- An account's name, and the picture beside it: a photo, or an icon in two
-- colors, the background and the lines.
-- The site looks both up by account wherever it shows someone.
create table if not exists public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  name       text not null check (length(trim(name)) between 1 and 60),
  -- A file name in the photos bucket, never a link to somewhere else.
  photo_path text check (photo_path ~ '^[0-9a-f-]{36}\.jpg$'),
  icon       text check (length(icon) <= 30),
  color      text not null default 'sun' check (length(color) <= 30),
  line       text not null default 'ink' check (length(line) <= 30)
);

alter table public.profiles enable row level security;
drop policy if exists "public read" on public.profiles;
drop policy if exists "own insert" on public.profiles;
drop policy if exists "own update" on public.profiles;
create policy "public read" on public.profiles for select using (true);
create policy "own insert" on public.profiles for insert to authenticated
  with check (user_id = auth.uid());
create policy "own update" on public.profiles for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- Every account gets a profile, starting with the name it signed up with.
create or replace function public.add_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (user_id, name)
    values (new.id, coalesce(nullif(trim(left(trim(new.raw_user_meta_data ->> 'name'), 60)), ''), 'Anonymous'))
    on conflict do nothing;
  return new;
end $$;
drop trigger if exists add_profile on auth.users;
create trigger add_profile after insert on auth.users
  for each row execute function public.add_profile();

-- Accounts from before profiles existed.
insert into public.profiles (user_id, name)
  select id, coalesce(nullif(trim(left(trim(raw_user_meta_data ->> 'name'), 60)), ''), 'Anonymous')
  from auth.users
  on conflict do nothing;

-- Posts keep a copy of their author's name for when the account is deleted. This
-- keeps the copies current.
create or replace function public.copy_name() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.locations    set author_name = new.name where user_id = new.user_id;
  update public.posts        set author_name = new.name where user_id = new.user_id;
  update public.comments     set author_name = new.name where user_id = new.user_id;
  update public.trip_items   set author_name = new.name where user_id = new.user_id;
  update public.trip_members set name = new.name        where user_id = new.user_id;
  return new;
end $$;
drop trigger if exists copy_name on public.profiles;
create trigger copy_name after update on public.profiles
  for each row when (new.name <> old.name) execute function public.copy_name();

revoke execute on function public.add_profile(), public.copy_name() from public, anon, authenticated;

-- 4f. "Want to go" list -------------------------------------------------------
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

-- 4g. Safe text -----------------------------------------------------------------
-- Limits on what can be saved, because anyone can send text straight to the
-- database without the site's forms. Text is only ever stored and shown as text, so
-- a review that says "drop table" is fine; these stop links that run code, photos
-- from other sites, types that don't exist and floods of text. "Not valid" means
-- they apply from now on, and rows from before aren't checked.
alter table public.locations drop constraint if exists locations_safe;
alter table public.locations add constraint locations_safe check (
  length(name) <= 200 and length(nickname) <= 200 and length(address) <= 300
  and length(author_name) <= 100
  and website_url ~* '^https?://[^[:space:]<>"]+$' and length(website_url) <= 4000
  and gmaps_url ~* '^https?://[^[:space:]<>"]+$' and length(gmaps_url) <= 4000
  and category in ('beach', 'restaurant', 'bar', 'hike', 'landmark', 'hotel', 'shop', 'activity', 'other')
  and other_types <@ array['beach', 'restaurant', 'bar', 'hike', 'landmark', 'hotel', 'shop', 'activity', 'other']
  and length(array_to_string(facts, ' ')) <= 400
  and latitude between -90 and 90 and longitude between -180 and 180
) not valid;

-- Photos have to be in a Supabase photos bucket, where the site puts them.
alter table public.posts drop constraint if exists posts_safe;
alter table public.posts add constraint posts_safe check (
  length(notes) <= 5000 and length(author_name) <= 100
  and cardinality(photo_urls) <= 100 and array_position(photo_urls, null) is null
  and array_to_string(photo_urls, ' ')
    ~ '^(https://[a-z0-9]+[.]supabase[.]co/storage/v1/object/public/photos/[A-Za-z0-9._-]+( |$))*$'
) not valid;

alter table public.comments drop constraint if exists comments_safe;
alter table public.comments add constraint comments_safe check (
  length(body) <= 5000 and length(author_name) <= 100
) not valid;

alter table public.feedback drop constraint if exists feedback_safe;
alter table public.feedback add constraint feedback_safe check (
  length(message) <= 5000 and length(page) <= 1000 and length(author_name) <= 100
) not valid;

alter table public.trips drop constraint if exists trips_safe;
alter table public.trips add constraint trips_safe check (
  length(title) <= 200 and length(summary) <= 5000
  and cover_photo_url
    ~ '^https://[a-z0-9]+[.]supabase[.]co/storage/v1/object/public/photos/[A-Za-z0-9._-]+$'
) not valid;

alter table public.trip_members drop constraint if exists trip_members_safe;
alter table public.trip_members add constraint trip_members_safe check (
  length(name) <= 100
) not valid;

alter table public.trip_days drop constraint if exists trip_days_safe;
alter table public.trip_days add constraint trip_days_safe check (
  length(title) <= 200
) not valid;

alter table public.trip_items drop constraint if exists trip_items_safe;
alter table public.trip_items add constraint trip_items_safe check (
  length(name) <= 200 and length(note) <= 5000 and length(author_name) <= 100
  and category in ('beach', 'restaurant', 'bar', 'hike', 'landmark', 'hotel', 'shop', 'activity', 'other')
  and other_types <@ array['beach', 'restaurant', 'bar', 'hike', 'landmark', 'hotel', 'shop', 'activity', 'other']
  and latitude between -90 and 90 and longitude between -180 and 180
) not valid;

-- The photos bucket only takes the kinds of file the site uploads, so nobody can
-- put a web page or a program in it. Photos already there stay.
update storage.buckets
  set allowed_mime_types = array['image/jpeg', 'image/gif'], file_size_limit = 26214400
  where id = 'photos';

-- 5. Storage policies for the `photos` bucket --------------------------------
-- First create a PUBLIC bucket named `photos` in Dashboard → Storage, then run:
drop policy if exists "public read photos" on storage.objects;
drop policy if exists "auth upload photos" on storage.objects;
drop policy if exists "auth modify photos" on storage.objects;
drop policy if exists "auth delete photos" on storage.objects;

create policy "public read photos" on storage.objects
  for select using (bucket_id = 'photos');
create policy "auth upload photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos');
create policy "auth modify photos" on storage.objects
  for update to authenticated using (
    bucket_id = 'photos' and (owner_id = auth.uid()::text or public.is_admin())
  );
create policy "auth delete photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'photos' and (owner_id = auth.uid()::text or public.is_admin())
  );

-- 6. (Optional) remove the old flat table from the previous version ----------
-- drop table if exists public.entries;
