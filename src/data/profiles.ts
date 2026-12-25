import { currentUserId, isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

const BUCKET = 'photos'

export async function fetchProfiles(): Promise<Profile[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, photo_path, icon, color')
  if (error) throw error
  return data as Profile[]
}

/**
 * Save the logged-in account's picture. `newPhoto` is uploaded and replaces
 * `photo_path`; the photo that was there before is deleted.
 */
export async function saveProfile(
  look: Pick<Profile, 'photo_path' | 'icon' | 'color'>,
  newPhoto: Blob | null,
  previousPath: string | null
): Promise<Profile> {
  const bucket = supabase.storage.from(BUCKET)
  let photo_path = look.photo_path
  if (newPhoto) {
    photo_path = `${crypto.randomUUID()}.jpg`
    const { error } = await bucket.upload(photo_path, newPhoto, {
      contentType: 'image/jpeg',
      cacheControl: '31536000', // a new photo always gets a new name
    })
    if (error) throw error
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert({ ...look, photo_path, user_id: await currentUserId() })
    .select('user_id, photo_path, icon, color')
    .single()
  // Whichever file is now unused goes. If that fails, it only wastes space.
  const unused = error ? newPhoto && photo_path : previousPath
  if (unused && (error || unused !== photo_path)) await bucket.remove([unused])
  if (error) throw error
  return data as Profile
}
