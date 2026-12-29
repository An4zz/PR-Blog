/** An account's name and picture, looked up wherever it's shown. Mirrors the `profiles` table. */
export interface Profile {
  user_id: string
  name: string
  /** Their photo's file name in the photos bucket; shown instead of the icon. */
  photo_path: string | null
  /** One of lib/profileIcons, or null for their initial. */
  icon: string | null
  /** The background and line colors, from lib/avatars. */
  color: string
  line: string
}

/** A physical place. Mirrors the `locations` table. */
export interface Location {
  id: string
  name: string
  /** What the family calls it; missing until setup.sql has added the column. */
  nickname?: string | null
  /** The main type, which gives the place its icon. */
  category: CategoryId
  /** Anything else it is; missing until setup.sql has added the column. */
  other_types?: CategoryId[] | null
  /** See data/facts; missing until setup.sql has added the column. */
  facts?: FactId[] | null
  /** Read with lib/hours. Missing until setup.sql has added the column. */
  hours?: PlaceHours | null
  /** As typed; missing until setup.sql has added the column. */
  phone?: string | null
  latitude: number
  longitude: number
  /** Street address as typed; missing until setup.sql has added the column. */
  address?: string | null
  /** Looked-up price from 1 to 5, used until a review gives one. Missing until
   *  setup.sql has added the column. */
  price_guide?: number | null
  gmaps_url: string | null
  website_url: string | null
  /** The account that wrote this; null on rows from before this was recorded. */
  user_id: string | null
  author_name: string
  created_at: string
}

/** One set of opening hours. Closing at or before the opening time means the next day. */
export interface OpenTimes {
  /** From Sunday's 0 to Saturday's 6. */
  days: number[]
  /** HH:MM in Puerto Rico. */
  open: string
  close: string
}

export interface PlaceHours {
  /** Days that aren't in any of these are closed. Empty when only the note is known. */
  times: OpenTimes[]
  note: string | null
  /** YYYY-MM-DD when someone last said these are right. */
  checked: string | null
}

/** One person's visit/review of a location. Mirrors the `posts` table. */
export interface Post {
  id: string
  location_id: string
  rating: number // 1-5 in half steps
  /** 1-5, see lib/price. Missing until setup.sql has added the column. */
  price?: number | null
  notes: string | null
  photo_urls: string[]
  /** The trip item this review was written for, if any. */
  trip_item_id: string | null
  /** The account that wrote this; null on rows from before this was recorded. */
  user_id: string | null
  author_name: string
  created_at: string
}

/** A comment on either a location or a post. Mirrors the `comments` table. */
export interface Comment {
  id: string
  location_id: string | null
  post_id: string | null
  body: string
  /** The account that wrote this; null on rows from before this was recorded. */
  user_id: string | null
  author_name: string
  created_at: string
}

/** A location with its posts and derived stats, used by the map/list/detail. */
export interface LocationWithStats extends Location {
  posts: Post[]
  avgRating: number // 0 when there are no posts yet
  postCount: number
  /** The average price from reviews, else the looked-up one. */
  price: number | null
  priceCount: number // reviews that gave a price
  photos: string[] // all photos across posts (first is used as the thumbnail)
}

export type NewLocation = Omit<Location, 'id' | 'created_at' | 'user_id'>
export type NewPost = Omit<Post, 'id' | 'created_at' | 'user_id' | 'trip_item_id'> & {
  trip_item_id?: string
}
export type NewComment = Omit<Comment, 'id' | 'created_at' | 'user_id'>

/** A shared itinerary. Private to its members until it is finished. */
export interface Trip {
  id: string
  title: string
  summary: string | null
  /** YYYY-MM-DD, or null while the group is still deciding. */
  start_date: string | null
  status: 'planning' | 'finished'
  cover_photo_url: string | null
  /** The organizer's account. */
  owner_id: string | null
  created_at: string
}

/** Someone on a trip. `user_id` is null until that person joins. */
export interface TripMember {
  id: string
  trip_id: string
  name: string
  user_id: string | null
}

/** One day of a trip. Its date is the trip's start date plus its place in order. */
export interface TripDay {
  id: string
  trip_id: string
  position: number
  title: string | null
}

/**
 * Something on a trip: a place on the blog (`location_id`), a new place
 * (`latitude`/`longitude`), or a plain note (neither). No day means it's an idea.
 */
export interface TripItem {
  id: string
  trip_id: string
  day_id: string | null
  name: string
  note: string | null
  location_id: string | null
  category: CategoryId | null
  /** As in Location. */
  other_types?: CategoryId[] | null
  latitude: number | null
  longitude: number | null
  /** Estimated time as HH:MM:SS, or null for no time. */
  time_of_day: string | null
  done: boolean
  user_id: string | null
  author_name: string
  created_at: string
  /** Accounts that like this. */
  likes: string[]
  /** Accounts that are going, and that dislike it. Only people on the trip get to
   *  see these. Missing until supabase/trip-votes.sql has been run. */
  going?: string[]
  dislikes?: string[]
  /** Its booking, which only people on the trip ever get to see. */
  reservation?: Reservation | null
}

/** Booking details for a trip item. The time is the item's `time_of_day`. */
export interface Reservation {
  item_id: string
  trip_id: string
  /** YYYY-MM-DD as booked, so it can be noticed when the item is on another day. */
  date: string | null
  party_size: number | null
  code: string | null
  url: string | null
}

export type ReservationDetails = Omit<Reservation, 'item_id' | 'trip_id'>

/** A trip with everything on it. Days are in order; items oldest first. */
export interface TripWithDetails extends Trip {
  members: TripMember[]
  days: TripDay[]
  items: TripItem[]
}

export type NewTrip = Pick<Trip, 'title' | 'summary' | 'start_date'>
export type NewTripItem = Pick<TripItem, 'name'> &
  Partial<
    Pick<
      TripItem,
      | 'day_id'
      | 'time_of_day'
      | 'done'
      | 'note'
      | 'location_id'
      | 'category'
      | 'other_types'
      | 'latitude'
      | 'longitude'
    >
  >

/** Where on a trip to put a place that is still being added to the blog. */
export interface TripSpot {
  trip_id: string
  /** No day means it's an idea. */
  day_id: string | null
  time_of_day: string | null
  /** For something that already happened. */
  done: boolean
  reservation?: ReservationDetails
}

export type CategoryId =
  | 'beach'
  | 'restaurant'
  | 'bar'
  | 'hike'
  | 'landmark'
  | 'hotel'
  | 'shop'
  | 'activity'
  | 'other'

/** Something to know before going, as named in data/facts. */
export type FactId =
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'coffee'
  | 'calm'
  | 'waves'
  | 'bathrooms'
  | 'no-bathrooms'
  | 'parking'
  | 'no-parking'
  | 'food'
  | 'no-food'
  | 'early'
  | 'sunset'
  | 'night'
  | 'weekday'

export type SortKey =
  'region' | 'rating_desc' | 'rating_asc'
  | 'price_asc' | 'price_desc' | 'newest' | 'oldest' | 'name'

export type FeedbackType = 'bug' | 'suggestion'
export type FeedbackStatus = 'open' | 'resolved'

/** A bug report or improvement suggestion submitted from the site. */
export interface Feedback {
  id: string
  type: FeedbackType
  message: string
  page: string | null
  author_name: string | null
  status: FeedbackStatus
  created_at: string
}

export type NewFeedback = Pick<Feedback, 'type' | 'message' | 'page' | 'author_name'>
