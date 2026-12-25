import type { CategoryId } from './types'

/** OpenStreetMap tags for each type of place, checked in order. */
const TAG_RULES: [CategoryId, RegExp][] = [
  ['beach', /^(natural=beach|leisure=beach_resort)$/],
  ['bar', /^amenity=(bar|pub|nightclub|biergarten)$/],
  ['restaurant', /^(amenity=(restaurant|cafe|fast_food|food_court|ice_cream)|shop=(bakery|pastry|coffee|confectionery))$/],
  ['hotel', /^tourism=(hotel|motel|hostel|guest_house|apartment|chalet|resort|camp_site)$/],
  ['activity', /^(tourism=(theme_park|zoo|aquarium)|leisure=(water_park|marina|golf_course|sports_centre|amusement_arcade|miniature_golf|stadium)|amenity=(cinema|theatre|casino|dive_centre|boat_rental)|shop=scuba_diving|sport=.+)$/],
  ['shop', /^(shop=.+|amenity=marketplace|landuse=retail)$/],
  ['landmark', /^(historic=.+|tourism=(attraction|museum|gallery|artwork|viewpoint)|amenity=(place_of_worship|fountain)|man_made=lighthouse)$/],
  ['hike', /^(natural=.+|waterway=.+|leisure=(nature_reserve|park|garden)|boundary=(national_park|protected_area)|highway=(path|footway|track|steps))$/],
]

/** Words in a name that give the type away, in English and Spanish. */
const NAME_RULES: [CategoryId, RegExp][] = [
  ['hotel', /\b(hotel|resort|hostel|inn|parador|guest ?house|villas?)\b/],
  ['restaurant', /\b(restaurante?|cafe|coffee|bakery|panaderia|pizza|pizzeria|grill|bistro|lechonera|kiosko?|cocina|kitchen)\b/],
  ['bar', /\b(bar|pub|brewery|cerveceria|rooftop|lounge)\b/],
  ['beach', /\b(beach|playa|balneario)\b/],
  ['hike', /\b(trail|falls|waterfall|cascada|charco|cueva|cave|forest|bosque|vereda|reserva)\b/],
  ['landmark', /\b(museo|museum|castillo|fort|faro|lighthouse|plaza|catedral|cathedral|iglesia)\b/],
  ['activity', /\b(tours?|rentals?|snorkel(ing)?|scuba|diving|surf|kayak|zipline|adventures?)\b/],
  ['shop', /\b(shop|store|tienda|market|mercado|mall|outlets?)\b/],
]

/** Lower case without accents, so "Raíces" and "raices" compare as equal. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** The type of place its map tags (`key=value`) or name point to, if any. */
export function guessType(tags: string[], name: string): CategoryId | null {
  const byTag = TAG_RULES.find(([, rule]) => tags.some((t) => rule.test(t)))
  if (byTag) return byTag[0]
  const words = plain(name)
  return NAME_RULES.find(([, rule]) => rule.test(words))?.[0] ?? null
}
