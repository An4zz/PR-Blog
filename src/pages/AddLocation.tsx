import { useParams, useSearchParams } from 'react-router-dom'
import LocationForm from '../components/LocationForm'
import { usePageTitle } from '../hooks/usePageTitle'
import { useLocations } from '../hooks/useLocations'

/** Handles creating a place (/add, or /add?name=… to start with a name) and editing one (/location/:id/edit). */
export default function AddLocation() {
  const { id } = useParams()
  const startingName = useSearchParams()[0].get('name') ?? ''
  usePageTitle(id ? 'Edit place' : 'Add a place')
  const { locations } = useLocations()
  const existing = id ? locations.find((l) => l.id === id) : undefined

  return (
    // Keyed so that a refreshed edit page fills in once the place has loaded.
    <LocationForm key={existing?.id} existing={existing} startingName={startingName} />
  )
}
