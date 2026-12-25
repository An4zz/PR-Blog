import type { LocationWithStats } from './types'

/** Who is asking. `userId` is null when logged out. */
export interface Viewer {
  userId: string | null
  isAdmin: boolean
}

/**
 * Whether the viewer may edit or delete something. These mirror the Row Level
 * Security policies in supabase/setup.sql, which are what actually enforce it;
 * here they only decide which buttons to show.
 */
export function canEdit(row: { user_id: string | null }, viewer: Viewer): boolean {
  if (viewer.isAdmin) return true
  return viewer.userId !== null && row.user_id === viewer.userId
}

/** Deleting a place deletes its reviews, so it can't take someone else's along. */
export function canDeleteLocation(
  location: LocationWithStats,
  viewer: Viewer
): boolean {
  if (viewer.isAdmin) return true
  return (
    canEdit(location, viewer) && location.posts.every((p) => canEdit(p, viewer))
  )
}
