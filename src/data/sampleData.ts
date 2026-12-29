import type { Location, Post, TripWithDetails } from '../lib/types'

/**
 * Read-only demo data shown when Supabase is not configured, so the app is
 * explorable out of the box. Once the VITE_SUPABASE_* env vars are set, real
 * data is used instead and this is ignored.
 */

export const SAMPLE_LOCATIONS: Location[] = [
  {
    id: 'loc-1',
    name: 'Flamenco Beach',
    category: 'beach',
    facts: ['calm', 'bathrooms', 'food', 'early'],
    latitude: 18.3275,
    longitude: -65.3175,
    price_guide: 1,
    gmaps_url: 'https://www.google.com/maps?q=18.3275,-65.3175',
    website_url: null,
    user_id: null,
    author_name: 'Sample',
    created_at: '2026-01-15T12:00:00Z',
  },
  {
    id: 'loc-2',
    name: 'El Yunque National Forest',
    category: 'hike',
    other_types: ['landmark'],
    facts: ['parking', 'early'],
    latitude: 18.2956,
    longitude: -65.7872,
    price_guide: 1,
    gmaps_url: 'https://www.google.com/maps?q=18.2956,-65.7872',
    website_url: 'https://www.fs.usda.gov/elyunque',
    user_id: null,
    author_name: 'Sample',
    created_at: '2026-02-02T12:00:00Z',
  },
  {
    id: 'loc-3',
    name: 'La Factoría',
    category: 'bar',
    facts: ['dinner', 'no-parking', 'night'],
    hours: {
      times: [{ days: [0, 1, 2, 3, 4, 5, 6], open: '16:00', close: '02:00' }],
      note: null,
      checked: '2026-03-10',
    },
    phone: null,
    latitude: 18.4663,
    longitude: -66.1163,
    price_guide: 3,
    gmaps_url: 'https://www.google.com/maps?q=18.4663,-66.1163',
    website_url: null,
    user_id: null,
    author_name: 'Sample',
    created_at: '2026-03-10T12:00:00Z',
  },
]

export const SAMPLE_POSTS: Post[] = [
  {
    id: 'post-1',
    location_id: 'loc-1',
    rating: 5,
    notes: 'Crystal-clear water and white sand. Get there early to beat the crowds and bring your own shade.',
    photo_urls: [],
    trip_item_id: null,
    user_id: null,
    author_name: 'Mom',
    created_at: '2026-01-15T12:00:00Z',
  },
  {
    id: 'post-2',
    location_id: 'loc-1',
    rating: 4.5,
    notes: 'Loved it but it was packed by noon. The kiosk empanadillas are great.',
    photo_urls: [],
    trip_item_id: 'item-1',
    user_id: null,
    author_name: 'Drew',
    created_at: '2026-01-20T12:00:00Z',
  },
  {
    id: 'post-3',
    location_id: 'loc-2',
    rating: 5,
    notes: 'La Mina trail to the waterfall is a family favorite — reserve a vehicle pass online in advance.',
    photo_urls: [],
    trip_item_id: 'item-2',
    user_id: null,
    author_name: 'Dad',
    created_at: '2026-02-02T12:00:00Z',
  },
  {
    id: 'post-4',
    location_id: 'loc-3',
    rating: 4,
    price: 2,
    notes: 'Maze of rooms, each a different vibe. The Lavender Mule is a must. Busy after 10pm.',
    photo_urls: [],
    trip_item_id: 'item-3',
    user_id: null,
    author_name: 'Drew',
    created_at: '2026-03-10T12:00:00Z',
  },
]

export const SAMPLE_COMMENTS = [
  {
    id: 'cmt-1',
    location_id: 'loc-1',
    post_id: null,
    body: 'Is there parking nearby or should we take a cab?',
    user_id: null,
    author_name: 'Aunt Rosa',
    created_at: '2026-01-16T09:00:00Z',
  },
]

const sampleItem = {
  trip_id: 'trip-1',
  note: null,
  time_of_day: null,
  location_id: null,
  category: null,
  latitude: null,
  longitude: null,
  done: true,
  user_id: null,
  author_name: 'Drew',
  created_at: '2026-01-10T12:00:00Z',
  likes: [],
}

export const SAMPLE_TRIPS: TripWithDetails[] = [
  {
    id: 'trip-1',
    title: 'San Juan and Culebra',
    summary: 'A beach day on Culebra, a rainforest hike and a late night in Old San Juan.',
    start_date: '2026-01-14',
    status: 'finished',
    cover_photo_url: null,
    owner_id: null,
    created_at: '2026-01-10T12:00:00Z',
    members: ['Mom', 'Dad', 'Drew'].map((name) => ({
      id: `member-${name}`,
      trip_id: 'trip-1',
      name,
      user_id: null,
    })),
    days: ['Culebra', 'Rainforest', 'Old San Juan'].map((title, position) => ({
      id: `day-${position}`,
      trip_id: 'trip-1',
      position,
      title,
    })),
    items: [
      { ...sampleItem, id: 'item-1', day_id: 'day-0', name: 'Flamenco Beach', location_id: 'loc-1' },
      { ...sampleItem, id: 'item-2', day_id: 'day-1', name: 'El Yunque National Forest', location_id: 'loc-2' },
      { ...sampleItem, id: 'item-3', day_id: 'day-2', name: 'La Factoría', location_id: 'loc-3' },
      { ...sampleItem, id: 'item-4', day_id: 'day-2', name: 'Walk around the old city' },
      { ...sampleItem, id: 'item-5', day_id: null, name: 'Bio bay kayak', done: false },
    ],
  },
]
