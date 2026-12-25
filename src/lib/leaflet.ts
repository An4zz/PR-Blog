import L from 'leaflet'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { iconSvg } from './icons'
import type { CategoryId } from './types'

// Fix Leaflet's default marker icons under bundlers (used by the draggable
// location picker marker).
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
})

/** Puerto Rico map defaults. */
export const PR_CENTER: [number, number] = [18.22, -66.43]
export const PR_ZOOM = 9

const iconCache = new Map<CategoryId, L.DivIcon>()

/** A round pin with the category's icon, cached per category. */
export function categoryIcon(category: CategoryId): L.DivIcon {
  const cached = iconCache.get(category)
  if (cached) return cached

  const icon = L.divIcon({
    className: 'pr-pin',
    html: `<span class="flex h-11 w-11 items-center justify-center rounded-full border-3 border-white bg-ink text-white ring-2 ring-ink">${iconSvg(category)}</span>`,
    iconSize: [44, 44],
    popupAnchor: [0, -20],
  })
  iconCache.set(category, icon)
  return icon
}
