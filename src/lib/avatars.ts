import { PROFILE_PATHS, type ProfileIcon } from './profileIcons'
import { supabase } from './supabase'
import type { Profile } from './types'

/** Colors for a profile icon, from the site's palette and a few from the island. */
export const AVATAR_COLORS = {
  sun: { label: 'Sun yellow', hex: '#ffd23f' },
  guava: { label: 'Guava pink', hex: '#ff9e8a' },
  flame: { label: 'Flamboyán red', hex: '#e8412f' },
  bougainvillea: { label: 'Bougainvillea purple', hex: '#8f2a7a' },
  sky: { label: 'Sky blue', hex: '#8fd6e0' },
  lagoon: { label: 'Lagoon green', hex: '#0a6a70' },
  palm: { label: 'Palm green', hex: '#2f7d4f' },
  lime: { label: 'Lime green', hex: '#b9d94a' },
  white: { label: 'White', hex: '#ffffff' },
  ink: { label: 'Night blue', hex: '#0b3a42' },
} as const

export type AvatarColor = keyof typeof AVATAR_COLORS

/** What to draw in someone's circle: the photo, else the icon, else their initial. */
export interface AvatarLook {
  photo: string | null
  icon: ProfileIcon | null
  /** The background. */
  color: AvatarColor
  line: AvatarColor
}

export const DEFAULT_LOOK: AvatarLook = {
  photo: null,
  icon: null,
  color: 'sun',
  line: 'ink',
}

function luminance(color: AvatarColor): number {
  const n = parseInt(AVATAR_COLORS[color].hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Whether lines can be made out on a background, at the 3:1 accessibility asks. */
export function standsOut(line: AvatarColor, color: AvatarColor): boolean {
  const [a, b] = [luminance(line) + 0.05, luminance(color) + 0.05]
  return Math.max(a, b) / Math.min(a, b) >= 3
}

/** The chosen line color, or one that works when it would get lost. */
export function lineFor(color: AvatarColor, line: AvatarColor): AvatarColor {
  if (standsOut(line, color)) return line
  return standsOut('ink', color) ? 'ink' : 'white'
}

const knownColor = (name: string, otherwise: AvatarColor) =>
  Object.hasOwn(AVATAR_COLORS, name) ? (name as AvatarColor) : otherwise

/** Anything this version of the site doesn't know falls back to the default. */
export function lookOf(profile: Profile): AvatarLook {
  const { photo_path, icon } = profile
  const color = knownColor(profile.color, 'sun')
  return {
    photo:
      photo_path &&
      supabase.storage.from('photos').getPublicUrl(photo_path).data.publicUrl,
    icon: icon && Object.hasOwn(PROFILE_PATHS, icon) ? (icon as ProfileIcon) : null,
    color,
    line: lineFor(color, knownColor(profile.line, 'ink')),
  }
}
