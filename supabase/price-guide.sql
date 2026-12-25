-- Looked-up prices for the 12 places on the blog on December 25, 2026.
-- Run once in the Supabase SQL Editor. Safe to run again, and it includes the
-- new columns, so setup.sql doesn't have to be run first.
--
-- For one person: 1 = free or under $10, 2 = $10 to $20, 3 = $20 to $50,
-- 4 = $50 to $100, 5 = over $100.
alter table public.locations add column if not exists price_guide smallint
  check (price_guide between 1 and 5);
alter table public.posts add column if not exists price smallint
  check (price between 1 and 5);

update public.locations l
set price_guide = v.price
from (values
  ('e4b0d748-1f45-4da3-bc64-70cbf01771a2'::uuid, 3), -- Cafe Caleta: $20-30 on Google
  ('6a3a7260-a173-4efd-b8c5-748e305ea8e6', 2), -- Cafe Mallorca: $10-20 on Pearl
  ('940e2c35-a1b4-4d94-89bc-754b633386c0', 1), -- El Escambron: $5 parking
  ('c2473f69-6fd7-4a9e-a7a5-6bc5e2393cf1', 2), -- Espuela Coffee: $10-20 on Google
  ('3d655607-8d7a-49f1-8c12-52722dd32107', 4), -- La Lanterna: pasta $29-39, mains $39-105
  ('28637bf5-1d9a-4ea4-b135-a8e6a50015b8', 1), -- La Poza de las Mujeres: free
  ('4f4480b7-ce37-403a-858c-127ca703baf8', 3), -- La Verguenza: $$-$$$ on Tripadvisor
  ('511a68f2-773c-4fc3-8ec9-14aea31360ea', 1), -- Mar Chiquita: free
  ('900d8762-29a2-46eb-ac09-e425d0931f6b', 3), -- Mar y Rosa: $31-50 on OpenTable
  ('36cfabde-575b-4464-b745-6ae7c8c29e01', 1), -- Playa en jungla: $2 donation
  ('9a15778b-9610-4149-9bbf-3875e33d17d6', 1), -- Playa Loquillo: $4 parking
  ('4181f90f-b1c3-4360-b01c-a868cf58b6f0', 2)  -- Spires Market: $10-20 on Restaurant Guru
) as v (id, price)
where l.id = v.id
returning l.name, repeat('$', l.price_guide) as price;
