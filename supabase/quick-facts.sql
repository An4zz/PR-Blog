-- Quick facts, such as parking, bathrooms and calm water.
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again: it
-- never replaces facts that someone has already picked.
-- The first two parts are also in setup.sql.

-- Quick facts about a place, such as calm water or bathrooms. The names are in
-- src/data/facts.ts.
alter table public.locations add column if not exists facts text[]
  check (cardinality(facts) <= 20);

-- Anyone logged in can keep a place's facts right, not just whoever added it. The
-- policies above still guard everything else about a place.
create or replace function public.set_place_facts(place uuid, new_facts text[]) returns void
language sql security definer set search_path = ''
as $$ update public.locations set facts = new_facts where id = place $$;
revoke execute on function public.set_place_facts(uuid, text[]) from public, anon;
grant execute on function public.set_place_facts(uuid, text[]) to authenticated;

-- A start for 9 of the places on the blog on December 26, 2026, from your own
-- reviews and from travel sites. Where a site was vague, it's left out.
update public.locations l
set facts = v.facts
from (values
  -- Crash Boat Beach: Puerto Rico Day Trips
  ('dacab712-8b2e-4c24-9634-1418a301b91f'::uuid, array['bathrooms', 'parking', 'food']),
  -- El Escambron: sanjuanpuertorico.com, Fodor's, Wanderlog
  ('940e2c35-a1b4-4d94-89bc-754b633386c0', array['calm', 'bathrooms', 'parking', 'food', 'weekday']),
  -- La Poza de las Mujeres: your review; no facilities, from Puerto Rico Day Trips
  ('28637bf5-1d9a-4ea4-b135-a8e6a50015b8', array['calm', 'waves', 'no-bathrooms', 'parking']),
  -- La Verguenza: your review
  ('4f4480b7-ce37-403a-858c-127ca703baf8', array['sunset']),
  -- Mar Chiquita: your reviews; weekdays, from Discover Puerto Rico
  ('511a68f2-773c-4fc3-8ec9-14aea31360ea', array['parking', 'food', 'weekday']),
  -- Playa Boqueron: caborojopr.com, Lonely Planet, Wanderlog
  ('9f87966f-c729-439f-be13-a2eb468027f6', array['calm', 'bathrooms', 'parking', 'food', 'weekday']),
  -- Playa El Guano: Puerto Rico Beach Finder
  ('ac195825-85b1-4270-a271-acad421f2b6b', array['calm', 'parking', 'food']),
  -- Playa en jungla: your review
  ('36cfabde-575b-4464-b745-6ae7c8c29e01', array['calm', 'no-bathrooms', 'no-parking', 'no-food', 'weekday']),
  -- Playa Loquillo: your review; bathrooms, from Puerto Rico Day Trips
  ('9a15778b-9610-4149-9bbf-3875e33d17d6', array['calm', 'bathrooms', 'parking', 'food', 'weekday'])
) as v (id, facts)
where l.id = v.id and l.facts is null;

-- Tell the website's connection about the new column straight away.
notify pgrst, 'reload schema';

-- Shows what each place has now.
select name, array_to_string(facts, ', ') as facts from public.locations order by name;
