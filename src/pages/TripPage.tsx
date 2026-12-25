import { Link, useParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import TileStrip from '../components/TileStrip'
import TripPlan from '../components/TripPlan'
import TripStory from '../components/TripStory'
import { secondaryButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTrips } from '../hooks/useTrips'

/** One trip: the shared plan until it's finished, then the story of it. */
export default function TripPage() {
  const { id } = useParams()
  const { trips, loading, error } = useTrips()
  const { session } = useAuth()
  const trip = trips.find((t) => t.id === id)
  usePageTitle(trip?.title ?? 'Trip')

  if (!trip) {
    return (
      <>
        <TileStrip />
        <div className="flex flex-col items-center gap-4 px-4 py-14 text-center">
          {loading ? (
            <p role="status">Loading…</p>
          ) : error ? (
            <ErrorNote message={error} />
          ) : (
            <>
              <h1 className="text-3xl">This trip isn’t available</h1>
              <p>
                It may have been deleted, or it’s a private plan that you’re not on.
                {!session && ' If you’re on it, log in to see it.'}
              </p>
              <Link
                to={session ? '/trips' : '/login'}
                state={session ? undefined : { from: `/trips/${id}` }}
                className={secondaryButton}
              >
                {session ? 'Back to trips' : 'Log in'}
              </Link>
            </>
          )}
        </div>
      </>
    )
  }

  return trip.status === 'finished' ? (
    <TripStory key={trip.id} trip={trip} />
  ) : (
    <TripPlan key={trip.id} trip={trip} />
  )
}
