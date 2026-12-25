/** A physical place. Mirrors the `locations` table. */
export interface Location {
  id: string
  name: string
  category: CategoryId
  latitude: number
  longitude: number
  gmaps_url: string | null
  website_url: string | null
  /** The account that wrote this; null on rows from before this was recorded. */
  user_id: string | null
  author_name: string
  created_at: string
}

/** One person's visit/review of a location. Mirrors the `posts` table. */
export interface Post {
  id: string
  location_id: string
  rating: number // 1-5
  notes: string | null
  photo_urls: string[]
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
  photos: string[] // all photos across posts (first is used as the thumbnail)
}

export type NewLocation = Omit<Location, 'id' | 'created_at' | 'user_id'>
export type NewPost = Omit<Post, 'id' | 'created_at' | 'user_id'>
export type NewComment = Omit<Comment, 'id' | 'created_at' | 'user_id'>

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

export type SortKey = 'rating_desc' | 'rating_asc' | 'newest' | 'oldest' | 'name'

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

export type NewFeedback = Pick<
  Feedback,
  'type' | 'message' | 'page' | 'author_name'
>
