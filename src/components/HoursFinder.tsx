import { secondaryButton } from './tripStyles'

export type HoursSearch = 'looking' | 'found' | 'none' | 'failed' | null

/** Says where automatic hours came from, and asks for them to be checked. */
export default function HoursFinder({
  search,
  unchecked,
  checked,
  onChecked,
  name,
  address,
  onFind,
}: {
  search: HoursSearch
  /** Whether the hours in the form are the ones that were found. */
  unchecked: boolean
  checked: boolean
  onChecked: (checked: boolean) => void
  name: string
  address: string
  /** Looks for hours; null when there's nothing to look for. */
  onFind: (() => void) | null
}) {
  return (
    <div role="status" className="flex flex-col items-start gap-3 empty:hidden">
      {search === 'looking' && <p>Looking for the hours…</p>}
      {unchecked && (
        <div className="w-full animate-pop rounded-xl bg-sun p-4">
          <p>
            <strong>We found these hours on OpenStreetMap.</strong> They can be out of
            date, so{' '}
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                [name, address || 'Puerto Rico'].join(', ')
              )}`}
              target="_blank"
              rel="noreferrer"
              className="font-bold underline underline-offset-4"
            >
              compare them with Google
            </a>
            .
          </p>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => onChecked(e.target.checked)}
              className="h-5 w-5 accent-ink"
            />
            I checked, and they’re right
          </label>
        </div>
      )}
      {search === 'none' && <p>No hours found for this one. Add them if you know them.</p>}
      {search === 'failed' && <p>The hours lookup didn’t answer. Try again in a minute.</p>}
      {onFind && search !== 'looking' && search !== 'none' && (
        <button type="button" onClick={onFind} className={secondaryButton}>
          Find the hours
        </button>
      )}
    </div>
  )
}
