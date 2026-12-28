import { Link } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import PageHeader from '../components/PageHeader'
import WantToGoSection from '../components/WantToGoSection'
import { PastTripCard, UpcomingTripCard } from '../components/TripCard'
import { primaryButton, secondaryButton, sectionTitle } from '../components/tripStyles'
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
    <>
      <PageHeader title="Trips">
        {session && (
          <div className="flex flex-wrap gap-2">
            <Link to="/trips/new?past=1" className={secondaryButton}>
              Log a past trip
            </Link>
            <Link to="/trips/new" className={primaryButton}>
              New trip
            </Link>
          </div>
        )}
      </PageHeader>
      <div className="mx-auto flex w-full max-w-[77.5rem] flex-col gap-8 px-4 pb-10 pt-6 md:px-6 md:pb-16 md:pt-9">
        <ErrorNote message={error} />
        {loading && (
          <p role="status" className="text-soft">
            Loading…
          </p>
        )}

        {planning.length > 0 && (
          <section aria-labelledby="coming-up" className="flex flex-col gap-3">
            <h2 id="coming-up" className={sectionTitle}>
              Coming up
            </h2>
            {planning.map((t) => (
              <UpcomingTripCard key={t.id} trip={t} />
            ))}
          </section>
        )}

        <WantToGoSection />

        {!loading && !error && (
          <section aria-labelledby="been" className="flex flex-col gap-3">
            <h2 id="been" className={sectionTitle}>
              Where we’ve been
            </h2>
            {finished.length === 0 && (
              <p className="text-soft">
                No finished trips yet.{' '}
                {!session && (
                  <>
                    <Link
                      to="/login"
                      state={{ from: '/trips' }}
                      className="text-sky-700 underline"
                    >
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
    </>
  )
}
