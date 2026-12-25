import { Link } from 'react-router-dom'
import AddToTrip from './AddToTrip'
import DayStrip from './DayStrip'
import ErrorNote from './ErrorNote'
import Icon from './Icon'
import ItemThumb from './ItemThumb'
import PageHeader from './PageHeader'
import TripMap from './TripMap'
import { Rating } from './TripCard'
import TripCover from './TripCover'
import TripPeople from './TripPeople'
import { card, secondaryButton, sectionTitle, textButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import { updateTrip } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { useTrips } from '../hooks/useTrips'
import {
  bestItems,
  coverPhoto,
  dayDate,
  isMember,
  isOrganizer,
  itemRating,
  itemReviews,
  tripAreas,
  tripDates,
} from '../lib/trips'
import { formatTime } from '../lib/times'
import type { TripItem, TripWithDetails } from '../lib/types'

/** A finished trip: what the group did each day and what they thought of it. */
export default function TripStory({ trip }: { trip: TripWithDetails }) {
  const { locations } = useLocations()
  const { session, viewer } = useAuth()
  const { reload } = useTrips()
  const { busy, error, run } = useAction()

  const areas = tripAreas(trip, locations)
  const best = bestItems(trip, locations, 3)
  const missed = trip.items.filter((i) => !i.done)
  const undated = trip.items.filter((i) => i.done && i.day_id === null)

  function makePrivate() {
    if (
      !confirm(
        'Make this trip private again? It goes back to being a plan that only the people on it can see. Reviews stay on the blog.'
      )
    )
      return
    void run(async () => {
      await updateTrip(trip.id, { status: 'planning' })
      await reload()
    })
  }

  return (
    <>
      {coverPhoto(trip, locations) && (
        <TripCover trip={trip} className="h-56 md:h-96" />
      )}
      <PageHeader
        title={trip.title}
        above={
          <Link to="/trips" className={`${textButton} hover:text-ink!`}>
            <Icon name="back" size={20} />
            All trips
          </Link>
        }
        below={
          <div className="md:text-lg">
            <p className="font-semibold">{tripDates(trip)}</p>
            {areas.length > 0 && <p>{areas.join(', ')}</p>}
          </div>
        }
      >
        {isMember(trip, viewer) && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/trips/${trip.id}/wrap-up`} className={secondaryButton}>
              Rate places
            </Link>
            <Link to={`/trips/${trip.id}/edit`} className={secondaryButton}>
              Edit
            </Link>
            {isOrganizer(trip, viewer) && (
              <button
                type="button"
                disabled={busy}
                onClick={makePrivate}
                className={secondaryButton}
              >
                Make private
              </button>
            )}
          </div>
        )}
      </PageHeader>
      <div className="mx-auto flex w-full max-w-[77.5rem] flex-col gap-5 px-4 pb-10 pt-6 md:px-6 md:pb-16 md:pt-9">
        <ErrorNote message={error} />

        <div className="flex flex-col gap-6 lg:flex-row-reverse lg:items-start">
          <div className="flex flex-col gap-4 lg:w-96 lg:shrink-0">
            <div className={`flex flex-col gap-4 p-4 ${card}`}>
              {trip.summary && <p className="text-lg">{trip.summary}</p>}
              <DayStrip trip={trip} />
              <TripPeople members={trip.members} />
              <div className="flex flex-wrap gap-2 empty:hidden">
                <TripMap trip={trip} />
                {session && (
                  <Link to={`/trips/new?copy=${trip.id}`} className={secondaryButton}>
                    Copy to a new trip
                  </Link>
                )}
              </div>
            </div>
            {best.length > 0 && (
              <section className={`flex flex-col gap-2 p-4 ${card}`}>
                <h2 className={sectionTitle}>Best of the trip</h2>
                <ul className="flex flex-col gap-1.5">
                  {best.map(({ item, rating }) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <ItemName item={item} />
                      <Rating value={rating} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <h2 className={sectionTitle}>Day by day</h2>
            {trip.days.map((day, i) => {
              const items = trip.items.filter((x) => x.done && x.day_id === day.id)
              if (items.length === 0) return null
              return (
                <section key={day.id} className={`p-4 ${card}`}>
                  <h3 className="text-xl font-extrabold leading-tight">
                    Day {i + 1}
                    {day.title && `: ${day.title}`}
                  </h3>
                  <p className="text-soft">{dayDate(trip, i)}</p>
                  <ItemList items={items} />
                </section>
              )
            })}
            {undated.length > 0 && (
              <section className={`p-4 ${card}`}>
                <h3 className="text-xl font-extrabold leading-tight">Also did</h3>
                <ItemList items={undated} />
              </section>
            )}
            {trip.items.every((i) => !i.done) && (
              <p className="text-soft">Nothing is ticked off for this trip yet.</p>
            )}

            {missed.length > 0 && (
              <section className={`p-4 ${card}`}>
                <h2 className={sectionTitle}>Didn’t get to</h2>
                <ul>
                  {missed.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <ItemName item={item} />
                      <AddToTrip
                        item={{
                          name: item.name,
                          note: item.note,
                          location_id: item.location_id,
                          category: item.category,
                          ...(item.other_types && { other_types: item.other_types }),
                          latitude: item.latitude,
                          longitude: item.longitude,
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function ItemName({ item }: { item: TripItem }) {
  return (
    <span className="min-w-0 break-words font-bold">
      {item.location_id ? (
        <Link to={`/location/${item.location_id}`} className="hover:underline">
          {item.name}
        </Link>
      ) : (
        item.name
      )}
    </span>
  )
}

function ItemList({ items }: { items: TripItem[] }) {
  const { locations } = useLocations()
  return (
    <ul>
      {items.map((item) => {
        const rating = itemRating(item, locations)
        return (
          <li key={item.id} className="mt-3 flex gap-3 border-t-2 border-mist pt-3">
            <ItemThumb item={item} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex justify-between gap-2">
                <ItemName item={item} />
                {rating !== null && <Rating value={rating} />}
              </div>
              {item.time_of_day && (
                <p className="font-bold text-lagoon">{formatTime(item.time_of_day)}</p>
              )}
              {item.note && <p className="text-soft">{item.note}</p>}
              {itemReviews(item, locations).map((review) => (
                <div key={review.id}>
                  {review.notes && (
                    <p className="whitespace-pre-wrap">
                      <strong>{review.author_name}:</strong> {review.notes}
                    </p>
                  )}
                  {review.photo_urls.length > 0 && item.location_id && (
                    <Link
                      to={`/location/${item.location_id}`}
                      aria-label={`See ${review.author_name}’s photos of ${item.name}`}
                      className="mt-1 flex flex-wrap gap-2"
                    >
                      {review.photo_urls.slice(0, 4).map((url) => (
                        <img
                          key={url}
                          src={url}
                          alt=""
                          loading="lazy"
                          className="h-20 w-20 rounded-md object-cover"
                        />
                      ))}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
