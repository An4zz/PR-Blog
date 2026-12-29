import { PROFILE_PATHS } from './profileIcons'
import type { CategoryId } from './types'

/** Line icons on a 24px grid, drawn with the current text color. */
const PATHS = {
  beach:
    '<path d="M4 12a8 8 0 0 1 14.5-4.7L6.8 15.6A8 8 0 0 1 4 12z"/><path d="M12.6 11.5 17 19M3 21c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0"/>',
  restaurant: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1.5-4 5-4 9h4"/>',
  bar: '<path d="M4 4h16l-8 9zM12 13v7M8 20h8"/>',
  hike: '<path d="m2 20 7-14 5 9 2-3 6 8z"/>',
  landmark: '<path d="M3 9.5 12 4l9 5.5zM5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
  hotel:
    '<path d="M3 5v15M3 16h18v4M21 16v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="12" r="2"/>',
  shop: '<path d="M5 8h14l1 13H4zM9 10V7a3 3 0 0 1 6 0v3"/>',
  activity:
    '<path d="M4 6h16v6a4 4 0 0 1-7 2.5 1.5 1.5 0 0 0-2 0A4 4 0 0 1 4 12z"/><path d="M18 17v4"/>',
  other:
    '<path d="M12 21s7-6.5 7-12A7 7 0 0 0 5 9c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  note: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>',
  ticket:
    '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM14 6v2M14 11v2M14 16v2"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  trip: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V4h6v4M9 8v12M15 8v12"/>',
  bookmark: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>',
  like: '<path d="M7 10.5v10H3v-10zM7 11l4-8a2.5 2.5 0 0 1 2.5 2.5V9H19a2 2 0 0 1 2 2.4l-1.4 7.5a2 2 0 0 1-2 1.6H7"/>',
  dislike:
    '<path d="M17 13.5v-10h4v10zM17 13l-4 8a2.5 2.5 0 0 1-2.5-2.5V15H5a2 2 0 0 1-2-2.4l1.4-7.5a2 2 0 0 1 2-1.6H17"/>',
  check: '<path d="m4 12.5 5.5 5.5L20 6.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
  back: '<path d="M20 12H4M11 5l-7 7 7 7"/>',
  go: '<path d="M21 3 3 10.5l7.5 3L13.5 21z"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  ...PROFILE_PATHS,
} as const

export type IconName = CategoryId | keyof typeof PATHS

/** The icon as markup, for places React doesn't render (Leaflet markers). */
export function iconSvg(name: IconName, size = 22, filled = false): string {
  // A place's type comes from the database, so it could be anything.
  const path = Object.hasOwn(PATHS, name) ? PATHS[name] : PATHS.other
  return (
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" ` +
    `fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" ` +
    `stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
  )
}
