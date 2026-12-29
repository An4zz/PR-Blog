import Icon from './Icon'
import { field, secondaryButton } from './tripStyles'
import { dayName, WEEK } from '../lib/hours'
import type { OpenTimes, PlaceHours } from '../lib/types'

const NONE: PlaceHours = { times: [], note: null, checked: null }

/** Opening hours as sets of days that share the same times, plus a phone number. */
export default function HoursPicker({
  hours,
  onHours,
  phone,
  onPhone,
}: {
  hours: PlaceHours | null
  onHours: (hours: PlaceHours) => void
  phone: string
  onPhone: (phone: string) => void
}) {
  const { times, note } = hours ?? NONE
  const change = (next: Partial<PlaceHours>) => onHours({ ...(hours ?? NONE), ...next })
  const changeSet = (index: number, next: Partial<OpenTimes>) =>
    change({ times: times.map((t, i) => (i === index ? { ...t, ...next } : t)) })

  function addSet() {
    // Most likely the days that aren't covered yet, or none for a second sitting.
    const days = WEEK.filter((d) => !times.some((t) => t.days.includes(d)))
    change({ times: [...times, { days, open: '', close: '' }] })
  }

  return (
    <div className="flex flex-col gap-4">
      {times.map((set, i) => (
        <fieldset
          key={i}
          className="flex min-w-0 flex-col gap-3 border-b-2 border-slate-200 pb-4"
        >
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            {times.length > 1 ? `Hours ${i + 1}: open on` : 'Open on'}
          </legend>
          <div className="grid max-w-sm grid-cols-7 gap-1">
            {WEEK.map((day) => (
              <button
                key={day}
                type="button"
                aria-label={dayName(day)}
                aria-pressed={set.days.includes(day)}
                onClick={() =>
                  changeSet(i, {
                    days: WEEK.filter((d) => set.days.includes(d) !== (d === day)),
                  })
                }
                className="min-h-11 rounded-md border-2 border-ink bg-white text-sm font-bold hover:bg-mist aria-pressed:bg-ink aria-pressed:text-white"
              >
                {dayName(day).slice(0, 2)}
              </button>
            ))}
          </div>
          <div className="flex max-w-sm items-end gap-2">
            {(['open', 'close'] as const).map((end) => (
              <label key={end} className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-medium text-slate-700">
                  {end === 'open' ? 'Opens' : 'Closes'}
                </span>
                <input
                  type="time"
                  value={set[end]}
                  onChange={(e) => changeSet(i, { [end]: e.target.value })}
                  // Narrower sides, so that the whole time fits on a phone.
                  className={`px-2! ${field}`}
                />
              </label>
            ))}
            <button
              type="button"
              aria-label={`Remove hours ${i + 1}`}
              onClick={() => change({ times: times.filter((_, n) => n !== i) })}
              className={`min-h-12! shrink-0 px-3! ${secondaryButton}`}
            >
              <Icon name="close" size={20} />
            </button>
          </div>
          {set.open !== '' && set.open === set.close && (
            <p className="text-sm text-slate-700">This means open 24 hours.</p>
          )}
        </fieldset>
      ))}
      <button type="button" onClick={addSet} className={`self-start ${secondaryButton}`}>
        <Icon name="plus" size={19} />
        {times.length === 0 ? 'Add hours' : 'Add other days or times'}
      </button>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-slate-700">Note about the hours</span>
        <input
          value={note ?? ''}
          onChange={(e) => change({ note: e.target.value })}
          maxLength={200}
          placeholder="Optional, e.g. Kitchen closes at 9"
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-slate-700">Phone</span>
        <input
          type="tel"
          value={phone}
          onChange={(e) => onPhone(e.target.value)}
          maxLength={40}
          placeholder="787-555-0100"
          className={field}
        />
      </label>
    </div>
  )
}
