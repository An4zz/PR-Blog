import { Link } from 'react-router-dom'
import { PlacePhoto } from './PlaceCard'
import WantToGoButton from './WantToGoButton'
import { primaryButton, secondaryButton, sectionTitle } from './tripStyles'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import { placeKind, withTown } from '../lib/places'

const MAX_SHOWN = 6

/** The "Want to go" list on the Trips page, ready to start a trip from. */
export default function WantToGoSection() {
  const { savedPlaces, ready } = useSavedPlaces()
  if (!ready) return null

  return (
    <section aria-labelledby="want-to-go" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="want-to-go" className={sectionTitle}>
          Want to go
        </h2>
        {savedPlaces.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link to="/?want=1" className={secondaryButton}>
              See all {savedPlaces.length} on the map
            </Link>
            <Link to="/trips/new?want=1" className={primaryButton}>
              Plan a trip with these
            </Link>
          </div>
        )}
      </div>
      {savedPlaces.length === 0 ? (
        <p className="text-soft">
          Tap the bookmark on{' '}
          <Link to="/" className="text-lagoon underline">
            any place
          </Link>{' '}
          to save it here for a future trip. Only you can see your list.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {savedPlaces.slice(0, MAX_SHOWN).map(withTown).map((place) => (
            <li key={place.id} className="group relative flex flex-col gap-2">
              <PlacePhoto place={place} className="aspect-4/3 w-full" />
              <div>
                <Link
                  to={`/location/${place.id}`}
                  className="break-words text-lg font-extrabold leading-tight after:absolute after:inset-0 group-hover:underline"
                >
                  {place.name}
                </Link>
                <p className="text-soft">{placeKind(place)}</p>
              </div>
              <WantToGoButton place={place} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
