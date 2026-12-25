import puertoRico from '../data/puertoRico.json'

// Shapes come from src/data/puertoRico.json: Puerto Rico's 78 towns
// (municipalities) from Overture Maps, © OpenStreetMap contributors (ODbL),
// simplified and flattened onto a map 1000 units wide. Regions follow the Puerto
// Rico Tourism Company, with Vieques and Culebra as regions of their own.

export type RegionId =
  'metro' | 'north' | 'west' | 'east' | 'south' | 'central' | 'vieques' | 'culebra'

export interface Region {
  id: RegionId
  name: string
  /** Where its name goes on the map. */
  x: number
  y: number
  /** Left, top, right, bottom. */
  box: number[]
  d: string
}

export interface Town {
  name: string
  region: RegionId
  x: number
  y: number
  d: string
}

export const REGIONS = puertoRico.regions as Region[]
export const TOWNS = puertoRico.towns as Town[]
export const ISLAND = {
  land: puertoRico.land,
  townLines: puertoRico.townLines,
  regionLines: puertoRico.regionLines,
}

export const getRegion = (id: string | null) => REGIONS.find((r) => r.id === id)
export const getTown = (name: string | null) => TOWNS.find((t) => t.name === name)

const UNITS_PER_DEGREE = 500
const WEST_EDGE = -67.32
const NORTH_EDGE = 18.56
const SQUEEZE = Math.cos((18.2 * Math.PI) / 180)

type Point = [x: number, y: number]

/** Where a latitude and longitude fall on the drawn map. */
export function project(lat: number, lng: number): Point {
  return [
    (lng - WEST_EDGE) * UNITS_PER_DEGREE * SQUEEZE,
    (NORTH_EDGE - lat) * UNITS_PER_DEGREE,
  ]
}

/** The corners of a region, as latitude and longitude. */
export function regionCorners({ box }: Region): Point[] {
  const [left, top, right, bottom] = box
  return [
    [left, top],
    [right, bottom],
  ].map(([x, y]) => [
    NORTH_EDGE - y / UNITS_PER_DEGREE,
    WEST_EDGE + x / (UNITS_PER_DEGREE * SQUEEZE),
  ])
}

/** Each town's outlines as points, read back from its drawn path. */
const RINGS: [Town, Point[][]][] = TOWNS.map((town) => [
  town,
  town.d
    .split('M')
    .slice(1)
    .map((ring) =>
      ring
        .replace('Z', '')
        .split('L')
        .map((p) => p.split(' ').map(Number) as Point)
    ),
])

/** Beaches and boat trips sit just off the coast: about 9 km still counts. */
const MAX_OFFSHORE = 40

/** The town a place is in, or the nearest one if it's just off the coast. */
export function townAt(lat: number, lng: number): Town | null {
  const [x, y] = project(lat, lng)
  let nearest: Town | null = null
  let best = MAX_OFFSHORE
  for (const [town, rings] of RINGS) {
    for (const ring of rings) {
      let inside = false
      for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1]
        const [bx, by] = ring[i]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax))
          inside = !inside
        const length = (bx - ax) ** 2 + (by - ay) ** 2
        const along = length
          ? Math.min(
              1,
              Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)
            )
          : 0
        const distance = Math.hypot(
          ax + along * (bx - ax) - x,
          ay + along * (by - ay) - y
        )
        if (distance < best) {
          best = distance
          nearest = town
        }
      }
      if (inside) return town
    }
  }
  return nearest
}
