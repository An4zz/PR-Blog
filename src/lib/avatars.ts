import { PROFILE_PATHS, type ProfileIcon } from './profileIcons'
import { supabase } from './supabase'
import type { Profile } from './types'

/** Colors behind a profile icon. Each pair keeps the icon easy to see. */
export const AVATAR_COLORS = {
  sun: { label: 'Sun yellow', className: 'bg-sun text-ink' },
  guava: { label: 'Guava pink', className: 'bg-guava text-ink' },
  white: { label: 'White', className: 'bg-white text-ink' },
  lagoon: { label: 'Lagoon green', className: 'bg-lagoon text-white' },
  ink: { label: 'Night blue', className: 'bg-ink text-sun' },
} as const

export type AvatarColor = keyof typeof AVATAR_COLORS

/** What to draw in someone's circle: the photo, else the icon, else their initial. */
export interface AvatarLook {
  photo: string | null
  icon: ProfileIcon | null
  color: AvatarColor
}

export const DEFAULT_LOOK: AvatarLook = { photo: null, icon: null, color: 'sun' }

/** Anything this version of the site doesn't know falls back to the default. */
export function lookOf(profile: Profile): AvatarLook {
  const { photo_path, icon, color } = profile
  return {
    photo:
      photo_path &&
      supabase.storage.from('photos').getPublicUrl(photo_path).data.publicUrl,
    icon: icon && Object.hasOwn(PROFILE_PATHS, icon) ? (icon as ProfileIcon) : null,
    color: Object.hasOwn(AVATAR_COLORS, color) ? (color as AvatarColor) : 'sun',
  }
}
