import Icon from './Icon'
import { secondaryButton } from './tripStyles'
import { useAction } from '../hooks/useAction'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import type { Location } from '../lib/types'

/** Puts a place on the viewer's "Want to go" list, or takes it off. */
export default function WantToGoButton({
  place,
  compact = false,
}: {
  place: Pick<Location, 'id' | 'name'>
  /** Only the bookmark, for the corner of a photo. */
  compact?: boolean
}) {
  const { ready, isSaved, setSaved } = useSavedPlaces()
  const { busy, error, run } = useAction()
  if (!ready) return null

  const saved = isSaved(place.id)
  const button = {
    type: 'button' as const,
    'aria-pressed': saved,
    'aria-label': `Want to go: ${place.name}`,
    // Not disabled while saving, which would drop keyboard focus.
    onClick: () => {
      if (!busy) void run(() => setSaved(place.id, !saved))
    },
  }
  // Replays the pop when it's saved.
  const bookmark = (
    <Icon
      key={String(saved)}
      name="bookmark"
      size={20}
      filled={saved}
      className={saved ? 'animate-pop' : ''}
    />
  )

  if (compact) {
    return (
      <>
        <button
          {...button}
          title="Want to go"
          className={`absolute right-1.5 top-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink text-ink ${
            saved ? 'bg-sun' : 'bg-white hover:bg-mist'
          }`}
        >
          {bookmark}
        </button>
        {error && (
          <span
            role="alert"
            className="absolute inset-x-1.5 bottom-1.5 z-10 rounded-md bg-white px-2 py-1 text-center text-sm font-bold text-red-700"
          >
            Not saved. Try again.
          </span>
        )}
      </>
    )
  }
  return (
    <>
      <button {...button} className={`${secondaryButton} ${saved ? 'bg-sun!' : ''}`}>
        {bookmark}
        Want to go
      </button>
      {error && (
        <p role="alert" className="basis-full whitespace-normal! font-semibold">
          {error}
        </p>
      )}
    </>
  )
}
