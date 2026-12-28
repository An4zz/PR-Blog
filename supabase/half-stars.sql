-- Half stars in reviews
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again.
-- It lets a rating be 4.5 as well as 4 or 5. Every rating already there keeps its
-- value. The same change is in setup.sql.
begin;
alter table public.posts drop constraint if exists posts_rating_check;
alter table public.posts alter column rating type numeric(2, 1);
alter table public.posts add constraint posts_rating_check
  check (rating between 1 and 5 and rating * 2 = floor(rating * 2));
commit;

-- Tell the website's connection about the change straight away.
notify pgrst, 'reload schema';
