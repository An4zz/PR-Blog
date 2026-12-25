import { Link } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import { PastTripCard, UpcomingTripCard } from '../components/TripCard'
import { primaryButton, secondaryButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTrips } from '../hooks/useTrips'

export default function Trips() {
  usePageTitle('Trips')
  const { trips, loading, error } = useTrips()
  const { session } = useAuth()

  // Soonest first, with undated plans last; the log is newest first.
  const planning = trips
    .filter((t) => t.status === 'planning')
    .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
  const finished = trips
    .filter((t) => t.status === 'finished')
    .sort((a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''))

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 md:py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Trips</h1>
          {session && (
            <div className="flex gap-2">
              <Link to="/trips/new?past=1" className={secondaryButton}>
                Log a past trip
              </Link>
              <Link to="/trips/new" className={primaryButton}>
                New trip
              </Link>
            </div>
          )}
        </div>

        <ErrorNote message={error} />
        {loading && (
          <p role="status" className="text-center text-slate-500">
            Loading…
          </p>
        )}

        {planning.length > 0 && (
          <section aria-labelledby="coming-up" className="flex flex-col gap-3">
            <h2 id="coming-up" className="text-lg font-bold text-slate-900">
              Coming up
            </h2>
            {planning.map((t) => (
              <UpcomingTripCard key={t.id} trip={t} />
            ))}
          </section>
        )}

        {!loading && !error && (
          <section aria-labelledby="been" className="flex flex-col gap-3">
            <h2 id="been" className="text-lg font-bold text-slate-900">
              Where we’ve been
            </h2>
            {finished.length === 0 && (
              <p className="text-slate-600">
                No finished trips yet.{' '}
                {!session && (
                  <>
                    <Link to="/login" state={{ from: '/trips' }} className="text-sky-700 underline">
                      Log in
                    </Link>{' '}
                    to plan one or log a trip you’ve taken.
                  </>
                )}
              </p>
            )}
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {finished.map((t) => (
                <PastTripCard key={t.id} trip={t} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
