import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { addPlacePath } from '../hooks/useMissingPlace'
import type { TripSpot } from '../lib/types'

interface Props {
  /** The name to offer, or null to offer nothing. */
  name: string | null
  /** Where on a trip to put the place once it's added. */
  spot?: TripSpot
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
}

/** Goes under a search for places, to add one that isn't on the blog. */
export default function AddMissingPlace({ name, spot, onClick }: Props) {
  return (
    <div role="status">
      {name && (
        <Link
          to={addPlacePath(name)}
          state={spot && { spot }}
          onClick={onClick}
          className="mt-3 flex animate-pop items-center gap-3 rounded-lg border-2 border-ink bg-sun px-4 py-2.5 hover:bg-white"
        >
          <Icon name="plus" />
          <span className="min-w-0 wrap-anywhere">
            “{name}” isn’t on the site yet.{' '}
            <span className="block font-bold underline underline-offset-4">
              Do you want to add it?
            </span>
          </span>
        </Link>
      )}
    </div>
  )
}
