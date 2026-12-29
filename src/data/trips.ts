import { currentUserId, isSupabaseConfigured, supabase } from '../lib/supabase'
import type {
  NewTrip,
  NewTripItem,
  Reservation,
  ReservationDetails,
  Trip,
  TripDay,
  TripItem,
  TripMember,
  TripWithDetails,
} from '../lib/types'
import { compareTimes } from '../lib/times'
import { insertLocation } from './locations'
import { mapsLink } from '../lib/mapsLink'
import { SAMPLE_TRIPS } from './sampleData'

type TripRow = Trip & {
  trip_members: (TripMember & { created_at: string })[]
  trip_days: TripDay[]
  trip_items: (Omit<TripItem, 'likes' | 'time_of_day'> & {
    /** Missing until the latest setup.sql has been run. */
    time_of_day?: string | null
    trip_item_likes: { user_id: string }[]
  })[]
}

/** Every trip the viewer may see: finished ones, plus plans they are on. */
export async function fetchTrips(): Promise<TripWithDetails[]> {
  if (!isSupabaseConfigured) return SAMPLE_TRIPS

  const [{ data, error }, reservations, votes] = await Promise.all([
    supabase
      .from('trips')
      .select(
        '*, trip_members(*), trip_days(*), trip_items(*, trip_item_likes(user_id))'
      ),
    fetchReservations(),
    fetchVotes(),
  ])
  if (error) throw error
  const votersOf = (itemId: string, vote: VoteRow['vote']) =>
    votes
      ?.filter((v) => v.item_id === itemId && v.vote === vote)
      .map((v) => v.user_id)
  return (data as TripRow[]).map(
    ({ trip_members, trip_days, trip_items, ...trip }) => ({
      ...trip,
      members: trip_members.sort(
        (a, b) =>
          a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name)
      ),
      days: trip_days.sort((a, b) => a.position - b.position),
      items: trip_items
        .map(({ trip_item_likes, ...item }) => ({
          ...item,
          time_of_day: item.time_of_day ?? null,
          likes: trip_item_likes.map((l) => l.user_id),
          going: votersOf(item.id, 'going'),
          dislikes: votersOf(item.id, 'dislike'),
          reservation: reservations.get(item.id) ?? null,
        }))
        .sort(
          (a, b) =>
            compareTimes(a.time_of_day, b.time_of_day) ||
            a.created_at.localeCompare(b.created_at)
        ),
    })
  )
}

interface VoteRow {
  item_id: string
  user_id: string
  vote: 'going' | 'dislike'
}

/** Votes on the viewer's own trips, or undefined when the site can't store them. */
async function fetchVotes(): Promise<VoteRow[] | undefined> {
  if (!(await currentUserId())) return []
  const { data, error } = await supabase
    .from('trip_item_votes')
    .select('item_id, user_id, vote')
  // Trips keep working until supabase/trip-votes.sql has been run.
  if (error?.code === 'PGRST205' || error?.code === '42P01') return undefined
  if (error) throw error
  return data as VoteRow[]
}

/** Bookings on the viewer's own trips, by item. The database hides all others. */
async function fetchReservations(): Promise<Map<string, Reservation>> {
  if (!(await currentUserId())) return new Map()
  const { data, error } = await supabase.from('trip_reservations').select('*')
  // Trips keep working until supabase/reservations.sql has been run.
  if (error?.code === 'PGRST205' || error?.code === '42P01') return new Map()
  if (error) throw error
  return new Map((data as Reservation[]).map((r) => [r.item_id, r]))
}

/**
 * Create a private plan. The creator is its organizer. `items` places things on
 * the day at `dayIndex`; one the trip doesn't have makes it an idea.
 */
export async function createTrip(
  trip: NewTrip,
  dayTitles: (string | null)[],
  myName: string,
  otherNames: string[],
  items: { dayIndex: number; item: NewTripItem }[] = []
): Promise<string> {
  const { data, error } = await supabase
    .from('trips')
    .insert(trip)
    .select('id')
    .single()
  if (error) throw error
  const trip_id = data.id as string

  try {
    const userId = await currentUserId()
    // Separate inserts keep the organizer first: names sort by when they were added.
    const me = await supabase
      .from('trip_members')
      .insert({ trip_id, name: myName, user_id: userId })
    if (me.error) throw me.error
    if (otherNames.length > 0) {
      const others = await supabase
        .from('trip_members')
        .insert(otherNames.map((name) => ({ trip_id, name })))
      if (others.error) throw others.error
    }
    const days = await supabase
      .from('trip_days')
      .insert(dayTitles.map((title, position) => ({ trip_id, position, title })))
      .select('id, position')
    if (days.error) throw days.error
    if (items.length > 0) {
      const dayIds = new Map(days.data.map((d) => [d.position, d.id]))
      const copied = await supabase.from('trip_items').insert(
        items.map(({ dayIndex, item }) => ({
          ...item,
          trip_id,
          day_id: dayIds.get(dayIndex) ?? null,
          author_name: myName,
        }))
      )
      if (copied.error) throw copied.error
    }
  } catch (e) {
    // Don't leave a half-made trip behind.
    await deleteTrip(trip_id)
    throw e
  }
  return trip_id
}

export async function updateTrip(
  id: string,
  patch: Partial<Omit<Trip, 'id' | 'owner_id' | 'created_at'>>
): Promise<void> {
  const { error } = await supabase.from('trips').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteTrip(id: string): Promise<void> {
  const { error } = await supabase.from('trips').delete().eq('id', id)
  if (error) throw error
}

// Days ------------------------------------------------------------------------

export async function addDay(trip: TripWithDetails): Promise<void> {
  const position = Math.max(-1, ...trip.days.map((d) => d.position)) + 1
  const { error } = await supabase
    .from('trip_days')
    .insert({ trip_id: trip.id, position })
  if (error) throw error
}

export async function updateDay(
  id: string,
  patch: Partial<Pick<TripDay, 'title' | 'position'>>
): Promise<void> {
  const { error } = await supabase.from('trip_days').update(patch).eq('id', id)
  if (error) throw error
}

/** Swap two days, so everything planned on them trades dates. */
export async function swapDays(a: TripDay, b: TripDay): Promise<void> {
  await updateDay(a.id, { position: b.position })
  await updateDay(b.id, { position: a.position })
}

/** Remove a day. The database moves its items back to the ideas list. */
export async function deleteDay(id: string): Promise<void> {
  const { error } = await supabase.from('trip_days').delete().eq('id', id)
  if (error) throw error
}

// Items -----------------------------------------------------------------------

export async function addItem(
  tripId: string,
  item: NewTripItem,
  authorName: string
): Promise<void> {
  const { error } = await supabase
    .from('trip_items')
    .insert({ ...item, trip_id: tripId, author_name: authorName })
  if (error) throw error
}

/** Add several things at once: either all of them are added or none. */
export async function addItems(
  tripId: string,
  items: NewTripItem[],
  authorName: string
): Promise<void> {
  const { error } = await supabase
    .from('trip_items')
    .insert(items.map((i) => ({ ...i, trip_id: tripId, author_name: authorName })))
  if (error) throw error
}

export async function updateItem(
  id: string,
  patch: Partial<
    Pick<TripItem, 'day_id' | 'time_of_day' | 'name' | 'note' | 'done' | 'location_id'>
  >
): Promise<void> {
  const { error } = await supabase.from('trip_items').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('trip_items').delete().eq('id', id)
  if (error) throw error
}

/** Add something new to the trip together with its booking. */
export async function addReservedItem(
  tripId: string,
  item: NewTripItem,
  details: ReservationDetails,
  authorName: string
): Promise<void> {
  const { data, error } = await supabase
    .from('trip_items')
    .insert({ ...item, trip_id: tripId, author_name: authorName })
    .select('id')
    .single()
  if (error) throw error
  try {
    await saveReservation({ id: data.id, trip_id: tripId }, details)
  } catch (e) {
    // Don't leave it behind without its booking, or trying again adds a second one.
    await deleteItem(data.id)
    throw e
  }
}

export async function saveReservation(
  item: Pick<TripItem, 'id' | 'trip_id'>,
  details: ReservationDetails
): Promise<void> {
  const { error } = await supabase
    .from('trip_reservations')
    .upsert({ ...details, item_id: item.id, trip_id: item.trip_id })
  if (error) throw error
}

export async function deleteReservation(itemId: string): Promise<void> {
  const { error } = await supabase
    .from('trip_reservations')
    .delete()
    .eq('item_id', itemId)
  if (error) throw error
}

export type Vote = 'going' | 'like' | 'dislike'

/** Cast or take back the viewer's vote. Liking takes back a dislike, and vice versa. */
export async function setVote(item: TripItem, vote: Vote, on: boolean): Promise<void> {
  const userId = await currentUserId()
  if (on && vote === 'like' && item.dislikes?.includes(userId ?? '')) {
    await removeVote(item, 'dislike', userId)
  }
  if (on && vote === 'dislike') await removeVote(item, 'like', userId)
  if (!on) return removeVote(item, vote, userId)

  const row = { trip_id: item.trip_id, item_id: item.id, user_id: userId }
  const { error } =
    vote === 'like'
      ? await supabase
          .from('trip_item_likes')
          .upsert(row, { ignoreDuplicates: true })
      : await supabase
          .from('trip_item_votes')
          .upsert({ ...row, vote }, { ignoreDuplicates: true })
  if (error) throw error
}

async function removeVote(
  item: TripItem,
  vote: Vote,
  userId: string | null
): Promise<void> {
  const mine = { item_id: item.id, user_id: userId }
  const { error } =
    vote === 'like'
      ? await supabase.from('trip_item_likes').delete().match(mine)
      : await supabase.from('trip_item_votes').delete().match({ ...mine, vote })
  if (error) throw error
}

/**
 * The blog place for an item, adding it to the blog if it's a new place. Looks
 * the item up again first, because someone else on the trip may have just done it.
 */
export async function ensureLocation(
  item: TripItem,
  authorName: string
): Promise<string> {
  const { data, error } = await supabase
    .from('trip_items')
    .select('location_id')
    .eq('id', item.id)
    .single()
  if (error) throw error
  if (data.location_id) return data.location_id as string
  if (item.latitude === null || item.longitude === null) {
    throw new Error(`“${item.name}” has no map pin, so it can’t be rated.`)
  }

  const location = await insertLocation({
    name: item.name,
    category: item.category ?? 'other',
    ...(item.other_types && { other_types: item.other_types }),
    latitude: item.latitude,
    longitude: item.longitude,
    gmaps_url: mapsLink({ latitude: item.latitude, longitude: item.longitude }),
    website_url: null,
    author_name: authorName,
  })
  await updateItem(item.id, { location_id: location.id })
  return location.id
}

// People ----------------------------------------------------------------------

export async function addMember(tripId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('trip_members')
    .insert({ trip_id: tripId, name })
  if (error) throw error
}

/** Take someone off a trip, or leave it yourself. */
export async function removeMember(member: TripMember): Promise<void> {
  const { error } = await supabase.from('trip_members').delete().eq('id', member.id)
  if (error) throw error
}

/** The code in the trip's invite link, or null when the link is off. */
export async function fetchInviteCode(tripId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('trip_invites')
    .select('code')
    .eq('trip_id', tripId)
    .maybeSingle()
  if (error) throw error
  return (data?.code as string | undefined) ?? null
}

export async function createInvite(tripId: string): Promise<string> {
  const { data, error } = await supabase
    .from('trip_invites')
    .insert({ trip_id: tripId })
    .select('code')
    .single()
  if (error) throw error
  return data.code as string
}

export async function deleteInvite(tripId: string): Promise<void> {
  const { error } = await supabase
    .from('trip_invites')
    .delete()
    .eq('trip_id', tripId)
  if (error) throw error
}

export interface InvitePreview {
  trip_id: string
  title: string
  already_joined: boolean
  /** People on the trip who haven't joined yet. */
  names: { id: string; name: string }[]
}

/** What an invite link leads to, or null when it no longer works. */
export async function fetchInvite(code: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('invite_preview', { invite: code })
  // 22P02: the code isn't even the right shape, e.g. a link that got cut off.
  if (error?.code === '22P02') return null
  if (error) throw error
  return data as InvitePreview | null
}

/** Join as someone already on the list, or under a new name. */
export async function joinTrip(
  code: string,
  as: { memberId: string } | { name: string }
): Promise<string> {
  const { data, error } = await supabase.rpc('join_trip', {
    invite: code,
    member: 'memberId' in as ? as.memberId : null,
    new_name: 'name' in as ? as.name : null,
  })
  if (error) throw error
  return data as string
}
