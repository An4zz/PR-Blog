# 🌴 Ven Conmigo

A family-run travel guide to the best (and worst) places to visit — beaches,
restaurants, hikes, bars, landmarks and more — with ratings, photos, local
tips, and a map of the island. (Currently centered on Puerto Rico.)

- **Locations & reviews**: each place is a **location** that anyone can review.
  Multiple people add their own **posts** (star rating, optional price, several photos, notes);
  the location shows the **average rating**.
- **Discussion threads** on both locations and individual posts.
- **Duplicate detection**: adding a place near/like an existing one suggests
  joining it instead of creating a duplicate.
- **Trips**: plan together with a shared ideas list and a card per day,
  sorted by rough time. Drag items between days, or use the menu on each one. Then
  tick off and rate what you did. Ratings become reviews, and finished trips go in
  the trip log. Plans are private to the people on them. Any trip can be seen on a map,
  and a finished one can be copied to start a new one.
- **Want to go**: bookmark places before there's a trip, see them all on the map, and
  start a trip from them or add them to one. Each person's list is private.
- **Reservations** on trips: paste a Resy, OpenTable or other confirmation to fill in
  the place, day, time and party size. The link and code stay private to the trip.
- **Island map** split into nine regions: pick a region or town to zoom in, then
  open a street map with a photo pin for each place. "Show on map" in the list
  below jumps to a place's pin. The list sorts by
  region, rating, date or name, and filters by town, type,
  rating, price and quick facts.
- **San Juan map** drawn by neighborhood, from Old San Juan to Isla Verde: pick one
  for its streets, or use the Neighborhood menu.
- **Quick buttons** for coffee, breakfast, beaches and more: one tap lists the closest,
  the family's first and then ones that aren't on the site yet, or pick another area.
  Typing "coffee in Rincón" works too.
- **Add form** with current-location / address-search / click-on-map pin,
  multiple photo uploads (drag them in on a computer), and optional Google Maps / website links. Pasting a
  Google share link fills in the name, type, pin and website where it can. Hours
  come from OpenStreetMap when it has them, for someone to check, and phone numbers from
  the island list.
- **Profiles**: change your name and pick a picture, either a photo or an
  island icon and color. It shows on reviews, comments and trips.
- **Public to browse**; anyone with an account can add/review/comment.
- **100% free** to run: Supabase free tier + GitHub Pages.

The site runs out of the box with sample data. To make it live and editable by
your family, do the one-time setup below.

## Tech stack

Vite + React 19 + TypeScript · Tailwind CSS v4 · Leaflet + OpenStreetMap ·
Supabase (Postgres + Storage + Auth) · deployed to GitHub Pages via GitHub
Actions.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in your Supabase values (see below)
npm run dev                  # http://localhost:5173
```

Without `.env.local`, the app still runs using read-only sample data.

## One-time setup (≈10 minutes)

### 1. Create a Supabase project
Sign up at [supabase.com](https://supabase.com) (free tier) and create a
project. From **Project Settings → API**, copy the **Project URL** and the
**anon / public** API key.

### 2. Create the database schema
Open **SQL Editor → New query**, paste the contents of
[`supabase/setup.sql`](supabase/setup.sql), and run it. This creates the
`entries` table and the Row Level Security policies (public read,
authenticated write).

### 3. Create the photos storage bucket
Go to **Storage → New bucket**, name it `photos`, and mark it **Public**. Then
re-run `supabase/setup.sql` (or just its storage section) so the bucket's
access policies are applied.

### 4. Enable accounts (open sign-up)
Anyone can browse without an account; logging in is only needed to add or edit
places. In **Authentication → Providers → Email**:

- Turn **on** "Enable sign-ups" so people can create their own accounts.
- For frictionless onboarding, turn **off** "Confirm email" — new accounts work
  instantly. (Leave it **on** if you want to verify email addresses; the app
  then shows a "check your email" message after sign-up. Note Supabase's
  built-in email is rate-limited, so configure custom SMTP for real volume.)

#### Turn on password reset emails
"Forgot password?" on the log in page emails a link. Supabase's built-in email
only reaches the project's own team, so two settings are needed. Both are free.

1. **Authentication → URL Configuration**: set the Site URL to
   `https://ven-conmigo.com/` and add the same address under Redirect URLs.
   (Add `http://localhost:5173/` too for local development.) Links go to the Site
   URL whenever the address asked for isn't listed.
2. **Authentication → Emails → SMTP Settings**: turn on custom SMTP. With a Gmail
   account that has 2-Step Verification, use host `smtp.gmail.com`, port `465`, your
   Gmail address as both the username and sender email, and an
   [app password](https://myaccount.google.com/apppasswords) as the password. Family
   members will see that address as the sender.

The link comes back as `#access_token=…`, which `src/lib/resetLink.ts` takes out of
the address before the router reads it.

People can edit and delete only what they posted themselves.

#### Make yourself an admin
An admin can edit or remove anything, including spam and posts from before
accounts were recorded. Sign up on the site, then run this once in the SQL Editor
with your own email:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict do nothing;
```

#### Match older posts to accounts
Posts from before accounts were recorded can only be edited by an admin until
they are matched. Check who is who first, because display names aren't unique:

```sql
select author_name, count(*) from public.posts where user_id is null group by 1;
select id, email, raw_user_meta_data ->> 'name' as name from auth.users;
```

Then, for each person, run this with their name and id (and again for
`locations` and `comments`):

```sql
update public.posts set user_id = 'their-id'
where user_id is null and author_name = 'Their name';
```

### 5. Wire up environment variables
- **Locally:** put the values in `.env.local`:
  ```
  VITE_SUPABASE_URL=https://your-project-ref.supabase.co
  VITE_SUPABASE_ANON_KEY=your-anon-public-key
  ```
- **For deployment:** in GitHub, go to **Settings → Secrets and variables →
  Actions** and add two repository secrets with the same names and values:
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### 6. Enable GitHub Pages
**Settings → Pages → Build and deployment → Source: GitHub Actions.**

### 7. Deploy
Push to the `main` branch (or run the **Deploy to GitHub Pages** workflow
manually). The site goes live at:

```
https://ven-conmigo.com/
```

> The Vite `base` is set to `'./'` (relative) in `vite.config.ts`, so assets
> resolve no matter the repo-name casing in the URL. This works because the app
> uses a HashRouter (the document is always served from the base directory).

## How it works

- **Data model**: `locations` → many `posts` (reviews) → `comments`; comments
  can also attach directly to a location. A location's rating is the average of
  its posts' stars (computed client-side). Stars go from 1 to 5 in half steps; a
  database from before half stars needs `supabase/half-stars.sql` run once.
- **Prices**: 1 to 5 dollar signs for what one person spends (`src/lib/price.ts`).
  A place shows the average from its reviews in `posts.price`. Until there is one,
  it shows the looked-up `locations.price_guide`, marked "looked up".
  `supabase/price-guide.sql` fills that in for the first 12 places.
- **Trips**: `trips` → `trip_members`, `trip_days` and `trip_items` (→ likes). An
  item points to a location, holds a new pin, or is a plain note. Rating an item
  creates a post linked by `posts.trip_item_id`; a new pin becomes a location
  first. People join with the secret code in `trip_invites`. Plans can be read
  only by members; finishing a trip makes it public.
- **Trip votes**: likes are in `trip_item_likes`; "I'm going" and dislikes are in
  `trip_item_votes`, which only people on the trip can read, even once it is finished.
  Until `supabase/trip-votes.sql` has been run the site shows only likes.
- **Want to go**: `saved_places` holds each account's bookmarked places, readable only
  by that account. Until `supabase/want-to-go.sql` has been run the site hides it.
- **Reservations**: `trip_reservations` holds an item's booking. It is a separate
  table because `trip_items` become public with a finished trip and bookings never
  do. `src/lib/reservation.ts` reads pasted confirmations in the browser.
- **Profiles**: `profiles` holds each account's name and picture (a cropped photo
  in the `photos` bucket, or an icon and color). Wherever the site shows a person
  it looks them up there by `user_id` (`src/hooks/useProfiles.tsx`), so a change
  shows everywhere. `author_name` on posts is a copy for deleted accounts.
  Profile icons are in `src/lib/profileIcons.ts`, some from
  [Lucide](https://lucide.dev) (ISC license).
- **Google links**: `expand_google_link` in the database opens short links, which
  browsers can't. The link gives the name plus an address or pin, and
  OpenStreetMap's free Nominatim search supplies the type and website
  (`src/data/googlePlace.ts`). No Google API key is used.
- **Names**: a place has its real `name` and an optional `nickname`, which is what
  the family calls it. Search, trips and duplicate checks look at both.
  Searching for a name that neither has offers to add it (`/add?name=…`). From a
  trip or a reservation, the new place then goes straight on that trip.
- **Name suggestions**: typing a new place's name suggests ones on the site and
  ones around the island (`src/components/PlaceNameField.tsx`). It comes first on the
  add page, with the Google link box folded away under it. The island list is
  `public/island-places.json`, about 37,000 places from Overture Maps, loaded only
  when someone starts typing a name. Run `python3 scripts/update-places.py` now and
  then to refresh it. Google's own place search isn't used: it needs a billing
  account, and its terms don't allow saving the results.
- **Addresses**: suggestions come from Photon. An address it doesn't know can be
  used as typed; `src/data/typedAddress.ts` then finds the building or street
  on Nominatim. The address is saved in `locations.address`.
- **Filtering/search** lives in the URL (`?cat=beach,hike&minRating=4&q=…`), so
  it's shared between the Map and List views and is shareable/bookmarkable.
- **Types**: a place has a main type in `category`, which sets its icon, and can
  have more in `other_types`. The type filter matches any of them.
- **Quick facts**: `locations.facts` lists things like `calm` or `bathrooms`, named
  in `src/data/facts.ts`. A place shows only what someone picked, so anything missing
  is unknown rather than a no. Anyone logged in can change them, through
  `set_place_facts`. `supabase/quick-facts.sql` adds them and fills in 9 places.
- **Meals**: breakfast, lunch, dinner and coffee shop / bakery are quick facts too, asked
  about under the type on the form and filtered in a row of their own.
- **Hours and phone**: in `locations.hours` (read with `src/lib/hours.ts`) and
  `locations.phone`. "Open until 9 PM" goes by Puerto Rico's clock. Anyone logged in can
  change them, through `set_place_hours`. `supabase/hours.sql` adds them and fills in the
  places to eat that were on the blog. They don't update themselves, so the page says when
  they were last checked.
- **Photos** are redrawn in the browser (`src/lib/image.ts`), which also drops hidden
  details like GPS, then uploaded to the public `photos` Supabase Storage bucket in two
  sizes: a full JPEG (longest side 1920px) and a small one under `small/` for lists and
  map pins. Each post stores the full photos' public URLs, and `src/lib/photos.ts` works
  out the small ones. Admins can bring older photos in line at `#/clean-photos`.
- **Security**: the anon key in the bundle is public by design — all writes are
  gated by Row Level Security: you must be logged in to post, and can only
  change what you posted yourself (admins can change anything).
- **Malicious text**: everything typed is stored and shown as plain text, never run, so
  SQL or HTML in a review is just words. `src/lib/webLink.ts` only lets normal web links
  through, limits in the database (`supabase/safe-text.sql`) cover anyone who skips the
  forms, and `contentPolicy` in `vite.config.ts` tells browsers to run only the site's own
  code and contact only the services it uses. A new outside service has to be added there.

## Project structure

```
src/
  components/   FilterBar, LocationCard, LocationForm, PostForm, PostCard,
                CommentThread, LocationPicker, PhotosUpload, RatingStars, …
  pages/        MapView, ListView, Trips, TripPage, TripWrapUp, LocationDetail, …
  hooks/        useLocations, useTrips (shared data), useFilters (URL-backed filters)
  context/      AuthContext
  data/         locations / posts / comments (Supabase access), categories, sample data
  lib/          supabase client, types, geo (duplicate detection), leaflet setup
supabase/setup.sql            # all tables, RLS, storage
.github/workflows/deploy.yml  # GitHub Pages deploy
```
