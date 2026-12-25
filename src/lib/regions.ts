import puertoRico from '../data/puertoRico.json'
import sanJuan from '../data/sanJuan.json'

// Shapes come from src/data/puertoRico.json: Puerto Rico's 78 towns
// (municipalities) from Overture Maps, © OpenStreetMap contributors (ODbL),
// simplified and flattened onto a map 1000 units wide. Regions follow the Puerto
// Rico Tourism Company, with San Juan, Vieques and Culebra as regions of their own.
// San Juan takes in Isla Verde, which is officially in Carolina.

export type RegionId =
  | 'sanjuan'
  | 'metro'
  | 'north'
  | 'west'
  | 'east'
  | 'south'
  | 'central'
  | 'vieques'
  | 'culebra'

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

/** Turns a point on the drawn map back into a latitude and longitude. */
export const unproject = ([x, y]: Point): Point => [
  NORTH_EDGE - y / UNITS_PER_DEGREE,
  WEST_EDGE + x / (UNITS_PER_DEGREE * SQUEEZE),
]

/** The corners of a region, as latitude and longitude. */
export function regionCorners({ box }: Region): Point[] {
  const [left, top, right, bottom] = box
  return [unproject([left, top]), unproject([right, bottom])]
}

/** The points of each outline in a drawn path. */
const readPath = (d: string): Point[][] =>
  d
    .split('M')
    .slice(1)
    .map((ring) =>
      ring
        .replace('Z', '')
        .split('L')
        .map((p) => p.split(' ').map(Number) as Point)
    )

type Outlined<T> = [T, Point[][]][]

const outlined = <T extends { d: string }>(shapes: T[]): Outlined<T> =>
  shapes.map((shape) => [shape, readPath(shape.d)])

const TOWN_OUTLINES = outlined(TOWNS)

/** Beaches and boat trips sit just off the coast: about 9 km still counts. */
const MAX_OFFSHORE = 40

/** The town a place is in, or the nearest one if it's just off the coast. */
export const townAt = (lat: number, lng: number): Town | null =>
  shapeAt(TOWN_OUTLINES, lat, lng)

/** The shape a point is in, or the nearest one that isn't too far off. */
function shapeAt<T>(shapes: Outlined<T>, lat: number, lng: number): T | null {
  const [x, y] = project(lat, lng)
  let nearest: T | null = null
  let best = MAX_OFFSHORE
  for (const [shape, rings] of shapes) {
    for (const ring of rings) {
      let inside = false
      for (let i = 0; i < ring.length; i++) {
        const [ax, ay] = ring.at(i - 1)!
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
          nearest = shape
        }
      }
      if (inside) return shape
    }
  }
  return nearest
}

/** A part of a town, such as Condado. */
export interface Hood {
  name: string
  x: number
  y: number
  d: string
}

/** A town big enough for a map of its own. */
export interface TownMap {
  /** The part to show, as its middle and top, then its width on a phone and a desktop. */
  view: { x: number; y: number; phone: number; desktop: number }
  hoods: Hood[]
  /** The land next to it. */
  around: string
}

// src/data/sanJuan.json is on the same map as the towns. Its outer borders are the
// official wards (barrios) from Overture Maps, © OpenStreetMap contributors (ODbL),
// grouped under the names travelers use. Condado, Ocean Park and Miramar have no
// surveyed border there, so theirs follow the main roads and the lagoon.
const TOWN_MAPS: Record<string, TownMap> = {
  'San Juan': { ...sanJuan, view: { x: 600, y: 39, phone: 78, desktop: 86 } },
}
const HOOD_OUTLINES = Object.fromEntries(
  Object.entries(TOWN_MAPS).map(([name, map]) => [name, outlined(map.hoods)])
)

export const getTownMap = (town: string | null | undefined): TownMap | undefined =>
  TOWN_MAPS[town ?? '']

/** The town that stands in for its whole region, so that picking one picks both. */
export const mainTown = (region: Region | undefined): Town | undefined =>
  TOWNS.find((t) => t.region === region?.id && getTownMap(t.name))

/** The part of town a place is in; null in towns without a map of their own. */
export const hoodAt = (town: Town | null, lat: number, lng: number): Hood | null =>
  shapeAt(HOOD_OUTLINES[town?.name ?? ''] ?? [], lat, lng)

/** A part of town's borders, as latitudes and longitudes. */
export const hoodOutline = (hood: Hood): Point[][] =>
  readPath(hood.d).map((ring) => ring.map(unproject))
