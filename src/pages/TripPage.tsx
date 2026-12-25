import { Link, useParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import TripPlan from '../components/TripPlan'
import TripStory from '../components/TripStory'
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
      <div className="flex flex-col items-center gap-3 p-8 text-center text-slate-600">
        {loading ? (
          <p role="status">Loading…</p>
        ) : error ? (
          <ErrorNote message={error} />
        ) : (
          <>
            <h1 className="text-lg font-bold text-slate-900">
              This trip isn’t available
            </h1>
            <p>
              It may have been deleted, or it’s a private plan that you’re not on.
              {!session && ' If you’re on it, log in to see it.'}
            </p>
            <Link
              to={session ? '/trips' : '/login'}
              state={session ? undefined : { from: `/trips/${id}` }}
              className="text-sky-700 underline"
            >
              {session ? 'Back to trips' : 'Log in'}
            </Link>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      {trip.status === 'finished' ? (
        <TripStory key={trip.id} trip={trip} />
      ) : (
        <TripPlan key={trip.id} trip={trip} />
      )}
    </div>
  )
}
