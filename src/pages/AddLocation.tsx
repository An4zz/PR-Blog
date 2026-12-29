import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import LocationForm from '../components/LocationForm'
import { usePageTitle } from '../hooks/usePageTitle'
import { useIslandPlaces } from '../hooks/useIslandPlaces'
import { useLocations } from '../hooks/useLocations'
import { toPlace } from '../data/islandPlaces'
import type { TripSpot } from '../lib/types'

/**
 * Handles creating a place (/add, or /add?name=… to start with a name, or with &at=…
 * for one from the island list) and editing one (/location/:id/edit). Coming from a trip, the new place goes on that trip.
 */
export default function AddLocation() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const startingName = params.get('name') ?? ''
  const at = id ? null : params.get('at')
  const { places, failed } = useIslandPlaces(at !== null)
  const state = useLocation().state as { spot?: TripSpot } | null
  usePageTitle(id ? 'Edit place' : 'Add a place')
  const { locations } = useLocations()
  const existing = id ? locations.find((l) => l.id === id) : undefined

  const listed = at
    ? places?.find(({ row }) => row[0] === startingName && `${row[4]},${row[5]}` === at)
    : undefined

  if (at && !places && !failed)
    return (
      <p role="status" className="p-8 text-center text-soft">
        Loading…
      </p>
    )

  return (
    // Keyed so that a refreshed edit page fills in once the place has loaded.
    <LocationForm
      key={existing?.id}
      existing={existing}
      startingName={startingName}
      startingPlace={listed && toPlace(listed.row)}
      spot={id ? undefined : state?.spot}
    />
  )
}
