import { currentUserId, supabase } from '../lib/supabase'

/**
 * The places on the viewer's "Want to go" list by id, newest first. Null until
 * supabase/want-to-go.sql has been run, so the site can hide the list.
 */
export async function fetchSavedPlaces(): Promise<string[] | null> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('location_id')
    .order('created_at', { ascending: false })
  if (error?.code === 'PGRST205' || error?.code === '42P01') return null
  if (error) throw error
  return data.map((row) => row.location_id as string)
}

export async function setSavedPlace(
  locationId: string,
  saved: boolean
): Promise<void> {
  const row = { location_id: locationId, user_id: await currentUserId() }
  const { error } = saved
    ? await supabase.from('saved_places').upsert(row, { ignoreDuplicates: true })
    : await supabase.from('saved_places').delete().match(row)
  if (error) throw error
}
