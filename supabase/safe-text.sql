-- Limits on what can be saved, against malicious text and links.
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again: it
-- doesn't remove anything. Everything but the first part is also in setup.sql.

-- Website addresses typed without https:// opened a missing page on this site.
update public.locations set website_url = 'https://' || website_url
  where website_url ~* '^[a-z0-9-]+([.][a-z0-9-]+)+(/[^[:space:]<>"]*)?$';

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

-- Shows the new limits. There should be 8.
select conrelid::regclass as "table", conname as "limit"
from pg_constraint where conname like '%\_safe' order by 1;
