import { useState } from 'react'
import Icon from './Icon'
import { primaryButton, secondaryButton } from './tripStyles'
import { addDays, shortDate } from '../lib/trips'
import { webLink } from '../lib/reservation'
import type { Reservation } from '../lib/types'

/** The booking for something on a trip, like a ticket stub on its card. */
export default function ReservationStub({
  name,
  reservation: { date, party_size, code, url },
  dayDate,
  onChange,
}: {
  name: string
  reservation: Reservation
  /** The date of the day it's planned on, or null without one. */
  dayDate: string | null
  onChange: () => void
}) {
  const [copied, setCopied] = useState(false)
  const link = url && webLink(url)
  const otherDay = date !== null && date !== dayDate

  return (
    <div className="overflow-hidden rounded-lg border-2 border-ink bg-white">
      <p className="flex items-center gap-2 border-b-2 border-dashed border-ink bg-sun px-3 py-1.5 font-extrabold">
        <Icon name="ticket" size={20} />
        Reservation{party_size !== null && ` for ${party_size}`}
      </p>
      <div className="flex flex-col gap-2 p-3">
        {otherDay && (
          <p className={dayDate ? 'font-bold text-red-700' : 'font-bold'}>
            Booked for {shortDate(addDays(date, 0))}
            {dayDate && ', but planned on another day'}
          </p>
        )}
        {code && (
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0">
              <span className="block text-sm text-soft">Confirmation code</span>
              <span className="block select-all break-all text-lg font-extrabold leading-tight">
                {code}
              </span>
            </p>
            <button
              type="button"
              aria-label={`Copy the confirmation code for ${name}`}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                } catch {
                  // Not allowed to copy; the code can still be selected.
                }
              }}
              className={`shrink-0 ${secondaryButton}`}
            >
              <span role="status">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-1 whitespace-nowrap ${primaryButton}`}
            >
              Open reservation
            </a>
          )}
          <button
            type="button"
            aria-label={`Change the reservation for ${name}`}
            onClick={onChange}
            className={secondaryButton}
          >
            Change
          </button>
        </div>
      </div>
    </div>
  )
}
