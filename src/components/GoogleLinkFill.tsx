import { useState } from 'react'
import { lookUpGooglePlace, type GooglePlace } from '../data/googlePlace'
import { getCategory } from '../data/categories'
import { findUrl } from '../lib/googleLink'
import { friendlyError } from '../lib/errors'
import { field, primaryButton, textButton } from './tripStyles'

/** Paste a Google link to fill in the rest of the form. Folded away until it's wanted. */
export default function GoogleLinkFill({
  open,
  onToggle,
  knownAs,
  onFill,
}: {
  open: boolean
  onToggle: () => void
  /** The name typed in the form so far. */
  knownAs: string
  onFill: (place: GooglePlace) => void
}) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filled, setFilled] = useState<GooglePlace | null>(null)

  async function fill(text: string) {
    if (busy || !text.trim()) return
    setBusy(true)
    setError(null)
    setFilled(null)
    try {
      const place = await lookUpGooglePlace(text, knownAs)
      onFill(place)
      setFilled(place)
    } catch (err) {
      setError(friendlyError(err))
    }
    setBusy(false)
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={textButton}
      >
        {open ? 'Hide the Google link box' : 'Have a Google link? Paste it here'}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2 rounded-2xl border-2 border-ink bg-white p-4 md:p-5">
          <label htmlFor="google-link" className="text-lg font-extrabold">
            Google link
          </label>
          <p id="google-link-help">
            Open the place in Google Maps or Google search, tap Share and copy the link. Paste it here to
            fill in the details below. If you’ve already typed your own name for it, that’s
            kept too.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="google-link"
              autoFocus
              aria-describedby="google-link-help"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text')
                const url = findUrl(text)
                if (busy || !url) return
                e.preventDefault()
                setLink(url)
                fill(url)
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault() // Don't submit the whole form.
                fill(link)
              }}
              placeholder="Paste the link here"
              inputMode="url"
              autoComplete="off"
              className={field}
            />
            <button
              type="button"
              disabled={busy || !link.trim()}
              onClick={() => fill(link)}
              className={`${primaryButton} shrink-0`}
            >
              {busy ? 'Looking it up…' : 'Fill in details'}
            </button>
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-white p-3 text-red-700">
              {error}
            </p>
          )}
          <div role="status">{filled && <Summary place={filled} />}</div>
        </div>
      )}
    </div>
  )
}

function Summary({ place }: { place: GooglePlace }) {
  const found = [
    place.name && 'name',
    place.category && `type (${getCategory(place.category).label})`,
    place.coords && !place.approximate && 'location',
    place.website && 'website',
    place.hours && 'hours',
    place.phone && 'phone',
  ].filter(Boolean)
  const missing = [
    !place.name && 'name',
    !place.category && 'type',
    !place.coords && 'location',
    !place.website && 'website',
    !place.hours && 'hours',
  ].filter(Boolean)

  return (
    <>
      {found.length > 0 && <p>✓ Filled in: {found.join(', ')}.</p>}
      {place.approximate && (
        <p className="font-bold">The pin is a best guess, so check it on the map.</p>
      )}
      {place.incomplete && (
        <p className="font-bold">
          The place lookup didn’t answer. Try again in a minute to fill in more.
        </p>
      )}
      {missing.length > 0 && <p>Not found, so please check: {missing.join(', ')}.</p>}
    </>
  )
}
