-- Opening hours, phone numbers and meals
-- Run once in Supabase: SQL Editor, New query, paste, Run. Safe to run again: it
-- never replaces hours, numbers or meals that someone has already filled in.
-- The first two parts are also in setup.sql.

-- Opening hours and phone number. The shape of the hours is PlaceHours in
-- src/lib/types.ts.
alter table public.locations add column if not exists hours jsonb
  check (jsonb_typeof(hours) = 'object' and length(hours::text) <= 4000);
alter table public.locations add column if not exists phone text
  check (length(phone) <= 40);

-- Anyone logged in can keep these right, not just whoever added the place.
create or replace function public.set_place_hours(place uuid, new_hours jsonb, new_phone text)
returns void
language sql security definer set search_path = ''
as $$
  update public.locations set hours = new_hours, phone = new_phone where id = place
$$;
revoke execute on function public.set_place_hours(uuid, jsonb, text) from public, anon;
grant execute on function public.set_place_hours(uuid, jsonb, text) to authenticated;

-- A start for the places to eat and drink on the blog on December 29, 2026, looked
-- up that day. Days go from Sunday's 0 to Saturday's 6.
update public.locations l
set hours = coalesce(l.hours, v.hours),
    phone = coalesce(l.phone, v.phone),
    facts = case
      when l.facts && array['breakfast', 'lunch', 'dinner', 'coffee'] or v.meals = '{}' then l.facts
      else coalesce(l.facts, '{}') || v.meals
    end
from (values
  -- Bar La Unidad: OpenTable
  ('1d927984-a8e7-412a-8f10-43bcba0ff7b6'::uuid, array[]::text[],
    '{"times":[{"days":[2,3],"open":"17:00","close":"00:00"},{"days":[4,5,6],"open":"17:00","close":"02:00"}],"note":null,"checked":"2026-12-29"}'::jsonb, '787-985-9292'::text),
  -- Cafe Caleta: The Infatuation. No hours, since Wanderlog says it's closed for now
  ('e4b0d748-1f45-4da3-bc64-70cbf01771a2', array['breakfast', 'lunch', 'dinner']::text[],
    null, null),
  -- Cafe Mallorca: Wanderlog
  ('6a3a7260-a173-4efd-b8c5-748e305ea8e6', array['breakfast', 'lunch', 'coffee']::text[],
    '{"times":[{"days":[1,2,3,4,5,6],"open":"07:00","close":"14:30"}],"note":null,"checked":"2026-12-29"}', '787-724-4607'),
  -- Canvas: OpenTable
  ('aad95979-095c-4a6e-9631-83760be21bf5', array['breakfast', 'lunch', 'dinner']::text[],
    '{"times":[{"days":[0,3,4,5,6],"open":"10:00","close":"14:00"},{"days":[3,4,5,6],"open":"17:00","close":"22:00"},{"days":[0],"open":"17:00","close":"21:00"}],"note":null,"checked":"2026-12-29"}', '787-303-3350'),
  -- Casa Isleña: casaislena.com, which doesn't list its hours
  ('6a86ac96-965b-4412-a1c8-419648877c40', array['breakfast', 'lunch', 'dinner']::text[],
    null, '787-823-1525'),
  -- Casita Miramar: Wanderlog
  ('1cdedd64-75fd-4c4e-aac6-518fc0b68e13', array['dinner']::text[],
    '{"times":[{"days":[0,1,4],"open":"16:00","close":"22:00"},{"days":[5,6],"open":"16:00","close":"23:00"}],"note":null,"checked":"2026-12-29"}', '787-631-8265'),
  -- Cocina al Fondo: OpenTable
  ('005f6c1c-ed58-4470-ba84-0af6d2c32f32', array['dinner']::text[],
    '{"times":[{"days":[3,4,5,6],"open":"17:00","close":"22:00"}],"note":null,"checked":"2026-12-29"}', '787-469-5527'),
  -- El Jibarito: Foodle; Tour Old San Juan says it opens at 10:30
  ('e627713a-28d5-4b42-b8ed-622b213350ef', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[0,1,2,3,4,5,6],"open":"11:00","close":"21:00"}],"note":null,"checked":"2026-12-29"}', '787-725-8375'),
  -- Espuela coffee: your review
  ('c2473f69-6fd7-4a9e-a7a5-6bc5e2393cf1', array['coffee']::text[],
    null, null),
  -- Julieta's: Platea. No hours, since the sites don't agree
  ('e0673680-a0fc-453d-8964-1ea700d652c6', array['dinner']::text[],
    null, '787-998-9318'),
  -- La Lanterna: Wanderlog
  ('3d655607-8d7a-49f1-8c12-52722dd32107', array['dinner']::text[],
    '{"times":[{"days":[1,2,3,4,5,6],"open":"17:30","close":"22:00"}],"note":null,"checked":"2026-12-29"}', '787-340-8188'),
  -- La Verguenza: The Rooftop Guide, Platea
  ('4f4480b7-ce37-403a-858c-127ca703baf8', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[0,1,2,3,4,5,6],"open":"11:00","close":"00:00"}],"note":null,"checked":"2026-12-29"}', '939-415-4367'),
  -- Leña Eh: your review, En Primeur Club
  ('19bf3ecb-86c3-472a-a767-0bfc51c3fa7f', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[0,4,5,6],"open":"12:00","close":"22:00"}],"note":null,"checked":"2026-04-09"}', null),
  -- Lucía: Wanderlog
  ('66a0bf9f-dd3d-475c-9e63-be7f72dd1cd7', array['coffee']::text[],
    '{"times":[{"days":[4,5],"open":"08:00","close":"14:00"},{"days":[6],"open":"08:00","close":"12:00"}],"note":null,"checked":"2026-12-29"}', '787-230-0808'),
  -- Mar y Rosa: marriott.com
  ('900d8762-29a2-46eb-ac09-e425d0931f6b', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[1,2],"open":"17:00","close":"21:00"},{"days":[3],"open":"17:00","close":"22:00"},{"days":[4,5],"open":"12:00","close":"23:00"},{"days":[6],"open":"11:00","close":"22:00"},{"days":[0],"open":"11:00","close":"21:00"}],"note":null,"checked":"2026-12-29"}', '787-476-9998'),
  -- OCHOCIELOS: Restaurants Info
  ('fe82e7e4-e6a6-4dab-a814-47243c868fac', array['breakfast', 'lunch', 'coffee']::text[],
    '{"times":[{"days":[0,1,2,4,5,6],"open":"07:00","close":"15:00"}],"note":null,"checked":"2026-12-29"}', '787-230-6077'),
  -- Santaella: OpenTable
  ('7b2404b7-6f6c-4b97-9724-49b5649e7452', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[2,3,4,5],"open":"11:30","close":"23:00"},{"days":[6],"open":"17:00","close":"23:00"},{"days":[0],"open":"17:00","close":"22:00"}],"note":null,"checked":"2026-12-29"}', '939-221-0575'),
  -- Spires Market: Restaurant Guru
  ('4181f90f-b1c3-4360-b01c-a868cf58b6f0', array['lunch', 'dinner']::text[],
    '{"times":[{"days":[0,1,2,3,4,5,6],"open":"11:00","close":"20:00"}],"note":null,"checked":"2026-12-29"}', '787-609-6311'),
  -- Tamboo: Wanderlog, which doesn't list its hours
  ('06ad1b44-0d15-46b7-9e48-af1c0c710d9c', array[]::text[],
    null, '787-823-8550'),
  -- Vianda: En Primeur Club, as of April 2026
  ('0f0818a0-e216-490b-9b05-d0dbb55aeaaa', array['dinner']::text[],
    '{"times":[{"days":[0,3,4],"open":"17:00","close":"21:00"},{"days":[5,6],"open":"17:00","close":"21:30"}],"note":null,"checked":"2026-04-01"}', '939-475-1578')
) as v (id, meals, hours, phone)
where l.id = v.id;

-- Tell the website's connection about the new columns straight away.
notify pgrst, 'reload schema';

-- Shows what each place has now.
select name, array_to_string(facts, ', ') as facts, phone, hours is not null as has_hours
from public.locations order by name;
