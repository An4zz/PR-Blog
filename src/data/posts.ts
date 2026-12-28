import { shrinkPhoto, type ShrunkPhoto } from '../lib/image'
import { smallPath } from '../lib/photos'
import { currentUserId, supabase } from '../lib/supabase'
import type { NewPost, Post } from '../lib/types'

const BUCKET = 'photos'

/** Save one size of a photo in the public bucket. */
export async function storePhoto(
  path: string,
  photo: Blob,
  replace = false
): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).upload(path, photo, {
    contentType: photo.type,
    cacheControl: '31536000', // a new photo always gets a new name
    upsert: replace,
  })
  if (error) throw error
}

/** Upload both sizes of a photo and return the full one's public URL. */
async function uploadPhoto({ full, small }: ShrunkPhoto): Promise<string> {
  const path = `${crypto.randomUUID()}.${full.type === 'image/gif' ? 'gif' : 'jpg'}`
  await Promise.all([storePhoto(path, full), storePhoto(smallPath(path), small)])
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Shrink and upload several photos, returning their public URLs in order. */
export async function uploadPhotos(files: File[]): Promise<string[]> {
  // Shrink one at a time (full-size photos can exhaust a phone's memory), and
  // all before uploading, so an unreadable photo can't leave others orphaned.
  const shrunk: ShrunkPhoto[] = []
  for (const file of files) shrunk.push(await shrinkPhoto(file))
  return Promise.all(shrunk.map(uploadPhoto))
}

export async function insertPost(post: NewPost): Promise<Post> {
  const { data, error } = await supabase
    .from('posts')
    .insert({ ...post, user_id: await currentUserId() })
    .select()
    .single()
  if (error) throw error
  return data as Post
}

export async function updatePost(
  id: string,
  patch: Partial<NewPost>
): Promise<Post> {
  const { data, error } = await supabase
    .from('posts')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as Post
}

/** Attach a review to the trip item it's about. */
export async function linkPostToTrip(id: string, tripItemId: string): Promise<void> {
  const { error } = await supabase
    .from('posts')
    .update({ trip_item_id: tripItemId })
    .eq('id', id)
  if (error) throw error
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await supabase.from('posts').delete().eq('id', id)
  if (error) throw error
}
