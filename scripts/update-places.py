"""Refreshes public/island-places.json, the places suggested while a name is typed.

Run it now and then to pick up new places (takes about a minute):

    pip install pyarrow
    python3 scripts/update-places.py

The places come from the latest release of Overture Maps, which is free to save
and share. See public/island-places-credits.txt.
"""

import json
import math
import os
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import pyarrow.compute as pc
import pyarrow.dataset as ds
from pyarrow import fs

OUT = Path(__file__).parent.parent / "public" / "island-places.json"
TOWNS = Path(__file__).parent.parent / "src" / "data" / "puertoRico.json"
BUCKET = "overturemaps-us-west-2/release"

# Puerto Rico with its islands.
WEST, SOUTH, EAST, NORTH = -68, 17.8, -65.1, 18.7

# Overture is less sure of places below this: often closed, or in the wrong spot.
MIN_CONFIDENCE = 0.6
# The same name this close together is the same place listed twice.
SAME_PLACE_METERS = 1000
# Beaches and forests are big, so people pin them further apart.
SAME_NATURE_METERS = 5000

# The site's type for each of Overture's kinds of place. Everyday ones that
# nobody blogs about, such as banks and clinics, aren't listed and are left out.
KINDS = {
    "beach": "beach",
    "restaurant": """restaurant casual_eatery fast_food_restaurant coffee_shop cafe
        food_truck_stand smoothie_juice_bar food_and_drink food_court
        non_alcoholic_beverage_venue""",
    "bar": """bar lounge alcoholic_beverage_venue brewery distillery winery
        dance_club nightlife_venue""",
    "hike": """river lake mountain nature_reserve forest land_feature waterfall garden
        island hot_springs geographic_entities park national_park
        recreational_trail_or_path""",
    "landmark": """historic_site cultural_center monument lighthouse castle fort
        cemetery place_of_worship christian_place_of_worship muslim_place_of_worship
        jewish_place_of_worship buddhist_place_of_worship hindu_place_of_worship
        museum art_gallery sculpture_statue street_art public_plaza public_fountain
        bridge pier""",
    "hotel": """lodging hotel private_lodging bed_and_breakfast campground resort
        rv_park inn""",
    "shop": """fashion_and_apparel_store food_and_beverage_store shopping shopping_mall
        flowers_and_gifts_store specialty_store sporting_goods_store convenience_store
        arts_crafts_and_hobby_store books_music_and_video_store department_store
        second_hand_store warehouse_club_store farmers_market toys_and_games_store
        superstore market""",
    "activity": """travel_service marina golf_course recreational_equipment_rental
        sports_and_recreation sport_or_recreation_club skate_park skating_rink
        stadium_arena music_venue theatre_venue movie_theater amusement_park casino
        performing_arts_venue gaming_venue arcade animal_attraction zoo fairgrounds
        aquarium amusement_attraction comedy_club rodeo science_attraction
        arts_and_entertainment arts_and_crafts_space event_venue""",
    "other": "airport",
}
# What some places to eat are known for, from Overture's closer look at them, for
# the quick buttons on the Places page.
KNOWN_FOR = {
    "coffee_shop": "coffee",
    "coffee_roastery": "coffee",
    "cafe": "coffee",
    "bakery": "coffee",
    "breakfast_and_brunch_restaurant": "breakfast",
    "fast_food_restaurant": "fast food",
}
TYPE_OF = {kind: ours for ours, kinds in KINDS.items() for kind in kinds.split()}


def latest_places():
    proxy = os.environ.get("HTTPS_PROXY", "").replace("https://", "http://")
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=proxy or None)
    release = max(f.path for f in s3.get_file_info(fs.FileSelector(BUCKET)))
    print("Reading", release)
    box = lambda side: pc.field("bbox", side)
    return ds.dataset(f"{release}/theme=places/type=place", filesystem=s3).to_table(
        columns=["id", "names", "confidence", "basic_category", "taxonomy", "operating_status",
                 "addresses", "websites", "phones", "bbox"],
        filter=(box("xmin") > WEST) & (box("xmax") < EAST)
        & (box("ymin") > SOUTH) & (box("ymax") < NORTH)
        & (pc.field("confidence") >= MIN_CONFIDENCE),
    ).to_pylist()


def tidy(text):
    # Some have invisible zero-width characters in them.
    return re.sub(r"\s+", " ", re.sub("[\u200b-\u200f\ufeff]", "", text or "")).strip(" ,")


def plain(text):
    marks = unicodedata.normalize("NFD", text)
    return "".join(c for c in marks if not unicodedata.combining(c)).lower()


def website_of(place):
    site = next(iter(place["websites"] or []), "")
    # Drop the part that only says where a visitor came from.
    site = re.sub(r"\?(utm_|igsh|fbclid|y_source).*", "", site)
    return site if re.match(r"https?://", site, re.I) else ""


def phone_of(place):
    """The number as "787-555-0100", if it's one from here or the mainland."""
    digits = re.sub(r"\D", "", next(iter(place["phones"] or []), ""))
    match = re.fullmatch(r"1?(\d{3})(\d{3})(\d{4})", digits)
    return "-".join(match.groups()) if match else ""


def row_for(place):
    address = next(iter(place["addresses"] or []), {})
    name, town = tidy(place["names"]["primary"]), tidy(address.get("locality"))
    street = tidy(address.get("freeform"))
    if plain(street) in (plain(name), plain(town)):
        street = ""
    lat, lng = (round(place["bbox"][side], 5) for side in ("ymin", "xmin"))
    row = [name, TYPE_OF[place["basic_category"]], street, town, lat, lng, website_of(place)]
    known_for = KNOWN_FOR.get((place["taxonomy"] or {}).get("primary"))
    phone = phone_of(place)
    if phone:
        return [*row, known_for or "", phone]
    return [*row, known_for] if known_for else row


def is_closed(name):
    """Whether the name says so, as in "Libanesa Bakery - CLOSED"."""
    return bool(re.search(r"\b(closed|cerrado)\W*$", plain(name)))


def is_misplaced(row, towns):
    """Whether the name ends in another town, as in "Flamenco Beach, Culebra" in Carolina."""
    name, town = plain(row[0]), plain(row[3])
    # What comes after the first comma, dash or "in".
    ending = " ".join(re.split(r",| [-–|] | in ", name)[1:])
    named = {t for t in towns if re.search(rf"\b{re.escape(t)}\b", ending)}
    # Isla Verde is in Carolina, but everyone there says San Juan.
    if town == "carolina" and not re.search(r"\b(old|viejo) san juan\b", name):
        named.discard("san juan")
    # Some places give their neighborhood as the town, which says nothing either way.
    return town in towns and bool(named) and town not in named


def meters(a, b):
    dx = (a[5] - b[5]) * math.cos(math.radians(a[4]))
    return math.hypot(a[4] - b[4], dx) * 111_320


def main():
    places = [
        p for p in latest_places()
        if p["basic_category"] in TYPE_OF
        and p["operating_status"] != "permanently_closed"
        and p["names"] and tidy(p["names"]["primary"])
        and not is_closed(tidy(p["names"]["primary"]))
    ]
    # Best known first, which is also the order they are suggested in.
    places.sort(key=lambda p: (-p["confidence"], p["id"]))

    rows, by_name = [], defaultdict(list)
    outlines = json.loads(TOWNS.read_text(encoding="utf-8"))
    towns = {plain(t["name"]) for t in outlines["towns"]}
    for row in map(row_for, places):
        if is_misplaced(row, towns):
            continue
        reach = SAME_NATURE_METERS if row[1] in ("beach", "hike") else SAME_PLACE_METERS
        twins = by_name[plain(row[0])]
        twin = next((t for t in twins if meters(t, row) < reach), None)
        if twin:
            twin[6] = twin[6] or row[6]
            # The last two are left off when there's nothing to put in them.
            twin += [""] * (len(row) - len(twin))
            if row[7:] and twin[1] == row[1]:
                twin[7] = twin[7] or row[7]
            if row[8:]:
                twin[8] = twin[8] or row[8]
            continue
        twins.append(row)
        rows.append(row)

    if len(rows) < 10_000:
        raise SystemExit(f"Only found {len(rows)} places, so keeping the old list.")
    # One place a line keeps changes easy to review.
    lines = (json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows)
    OUT.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")
    print(f"Saved {len(rows)} places.")


if __name__ == "__main__":
    main()
