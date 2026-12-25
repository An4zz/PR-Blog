import { useParams } from 'react-router-dom'
import LocationForm from '../components/LocationForm'
import { usePageTitle } from '../hooks/usePageTitle'
import { useLocations } from '../hooks/useLocations'

/** Handles creating a place (/add) and editing one (/location/:id/edit). */
export default function AddLocation() {
  const { id } = useParams()
  usePageTitle(id ? 'Edit place' : 'Add a place')
  const { locations } = useLocations()
  const existing = id ? locations.find((l) => l.id === id) : undefined

  return (
    <div className="h-full overflow-y-auto">
      {/* Keyed so that a refreshed edit page fills in once the place has loaded. */}
      <LocationForm key={existing?.id} existing={existing} />
    </div>
  )
}
