import { useState } from 'react'
import ErrorNote from './ErrorNote'
import HoursPicker from './HoursPicker'
import { primaryButton, secondaryButton, sectionTitle, textButton } from './tripStyles'
import { saveHours } from '../data/locations'
import { useAction } from '../hooks/useAction'
import { hoursProblem, islandToday, openStatus, readHours, weekRows } from '../lib/hours'
import type { Location, PlaceHours } from '../lib/types'

/** A place's hours and phone number. Anyone logged in can correct them. */
export default function Hours({
  place,
  canChange,
  onSaved,
}: {
  place: Location
  canChange: boolean
  onSaved: () => Promise<void>
}) {
  const hours = readHours(place.hours)
  const [draft, setDraft] = useState<{ hours: PlaceHours | null; phone: string } | null>(
    null
  )
  const { busy, error, run } = useAction()

  // Without the column there is nowhere to save to yet.
  const editable = canChange && place.hours !== undefined
  const known = hours !== null || Boolean(place.phone)
  if (!known && !editable) return null

  async function save(next: { hours: PlaceHours | null; phone: string }) {
    const saved = await run(async () => {
      const problem = hoursProblem(next.hours?.times ?? [])
      if (problem) throw new Error(problem)
      const tidy = readHours(
        next.hours && { ...next.hours, note: next.hours.note?.trim() || null }
      )
      await saveHours(
        place.id,
        tidy && { ...tidy, checked: islandToday() },
        next.phone.trim() || null
      )
      await onSaved()
    })
    if (saved) setDraft(null)
  }

  const status = hours && openStatus(hours, new Date())

  return (
    <section aria-labelledby="hours" className="pt-5 md:pb-10 md:pt-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="hours" className={sectionTitle}>
          Hours and phone
        </h2>
        {editable && !draft && (
          <button
            type="button"
            onClick={() => setDraft({ hours, phone: place.phone ?? '' })}
            className={textButton}
          >
            {known ? 'Change' : 'Add hours'}
          </button>
        )}
      </div>

      {draft ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-mist p-4 md:p-5">
          <HoursPicker
            hours={draft.hours}
            onHours={(next) => setDraft({ ...draft, hours: next })}
            phone={draft.phone}
            onPhone={(phone) => setDraft({ ...draft, phone })}
          />
          <ErrorNote message={error} />
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => save(draft)}
              className={primaryButton}
            >
              {busy ? 'Saving…' : 'Save hours'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDraft(null)}
              className={secondaryButton}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : known ? (
        <div className="flex flex-col gap-2">
          {status && (
            <p className="text-lg font-extrabold">{status.text}</p>
          )}
          {hours && hours.times.length > 0 && (
            <dl className="grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1">
              {weekRows(hours).map((row) => (
                <div key={row.days} className="contents">
                  <dt className="font-semibold">{row.days}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          )}
          {hours?.note && <p className="break-words">{hours.note}</p>}
          {place.phone && (
            <p>
              Call{' '}
              <a
                href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}
                className="inline-block py-2 font-bold text-lagoon underline underline-offset-4"
              >
                {place.phone}
              </a>
            </p>
          )}
          {hours?.checked && (
            <p className="text-sm text-soft">
              Hours last checked{' '}
              {new Date(`${hours.checked}T12:00`).toLocaleDateString('en-US', {
                dateStyle: 'long',
              })}
              . Holidays may differ.
            </p>
          )}
        </div>
      ) : (
        <p className="text-soft">When is it open?</p>
      )}
    </section>
  )
}
