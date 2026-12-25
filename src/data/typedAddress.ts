import { plain } from '../lib/placeType'
import { PUERTO_RICO, pointOf, searchOsm, type Point } from './googlePlace'

/** Each try is a request, and Nominatim allows one a second. */
const MAX_TRIES = 6

const wordsOf = (text: string): string[] => plain(text).match(/[a-z0-9]+/g) ?? []

/**
 * Find the pin for an address the suggestions didn't have. One extra word, such
 * as a building's name after the street, is enough for the map search to find
 * nothing, so words are dropped from the end of the street until it does.
 */
export async function locateTypedAddress(
  address: string
): Promise<{ point: Point; exact: boolean } | null> {
  const comma = address.indexOf(',')
  const words = (comma < 0 ? address : address.slice(0, comma)).trim().split(/\s+/)
  const town = comma < 0 ? '' : address.slice(comma)
  const typed = wordsOf(words.join(' '))

  for (let i = 0; i < MAX_TRIES && words.length - i >= Math.min(2, words.length); i++) {
    const street = words.slice(0, words.length - i).join(' ')
    const found = (
      await searchOsm({
        q: street + town,
        viewbox: PUERTO_RICO,
        // Many streets share a name, so stay on the island if no town was given.
        ...(town ? {} : { bounded: '1' }),
      })
    ).filter((p) => {
      // A shortened search can match some other street, so check it was typed.
      const road = wordsOf(p.address?.road ?? '')
      return road.length > 0 && road.every((w) => typed.includes(w))
    })
    const building = found.find((p) => {
      const number = wordsOf(p.address?.house_number ?? '')
      return number.length > 0 && number.every((w) => typed.includes(w))
    })
    const best = building ?? found[0]
    if (best) return { point: pointOf(best), exact: building !== undefined }
  }
  return null
}
