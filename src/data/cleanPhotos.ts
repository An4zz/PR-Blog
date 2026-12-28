import { shrinkPhoto } from '../lib/image'
import { smallPath } from '../lib/photos'
import { supabase } from '../lib/supabase'
import { storePhoto } from './posts'
import { fetchProfiles } from './profiles'

/** Names of the files in a folder of the photos bucket. */
async function listFiles(folder: string): Promise<string[]> {
  const names: string[] = []
  const limit = 1000
  for (let offset = 0; ; offset += limit) {
    const { data, error } = await supabase.storage
      .from('photos')
      .list(folder, { limit, offset })
    if (error) throw error
    // Folders are listed too, but have no id.
    names.push(...data.filter((f) => f.id).map((f) => f.name))
    if (data.length < limit) return names
  }
}

/** Review photos from before the site kept a small copy of each. */
export async function fetchUncleanPhotos(): Promise<string[]> {
  const [paths, small, profiles] = await Promise.all([
    listFiles(''),
    listFiles('small'),
    fetchProfiles(),
  ])
  const done = new Set(small.map((name) => `small/${name}`))
  // Profile pictures are always redrawn small, so they never need this.
  const pictures = new Set(profiles.map((p) => p.photo_path))
  return paths.filter((path) => !done.has(smallPath(path)) && !pictures.has(path))
}

/** Give a photo a small copy, first replacing the photo itself if it's an original. */
export async function cleanPhoto(path: string): Promise<void> {
  const { data, error } = await supabase.storage.from('photos').download(path)
  if (error) throw error
  const { full, small } = await shrinkPhoto(new File([data], path, { type: data.type }))
  // The site names every photo it has shrunk .jpg. Redrawing one would only blur it.
  if (!path.endsWith('.jpg')) await storePhoto(path, full, true)
  // Last, because having a small copy is what marks a photo as done.
  await storePhoto(smallPath(path), small, true)
}
